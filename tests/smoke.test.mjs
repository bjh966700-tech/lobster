// 로컬 서버를 띄워 HTTP API와 실시간 채팅(WebSocket)을 자동으로 확인합니다.
// 실행: npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const PORT = 3999;
const BASE = `http://localhost:${PORT}/api`;
const WS = `ws://localhost:${PORT}/ws`;
let server;

before(async () => {
  server = spawn(process.execPath, [fileURLToPath(new URL("../local/server.mjs", import.meta.url))], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((ok) => server.stdout.once("data", ok));
});
after(() => server?.kill());

const post = (path, body) =>
  fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function connect(cardId, name) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS}?cardId=${cardId}&name=${encodeURIComponent(name)}`);
    ws.inbox = [];
    ws.on("message", (d) => ws.inbox.push(JSON.parse(d)));
    ws.on("open", () => resolve(ws));
    ws.on("unexpected-response", (_req, res) => reject(new Error(String(res.statusCode))));
    ws.on("error", reject);
  });
}

test("카드 생성과 조회", async () => {
  const r = await post("/cards", { prompt: "질문", answer: "답변", memo: "메모", aiTool: "Claude" });
  assert.equal(r.status, 201);
  const { id } = await r.json();
  const card = await (await fetch(`${BASE}/cards/${id}`)).json();
  assert.equal(card.prompt, "질문");
  assert.equal(card.title, "질문"); // 제목이 없으면 프롬프트 첫 줄
});

test("입력 검증", async () => {
  assert.equal((await post("/cards", { prompt: "질문만" })).status, 400);
  assert.equal((await post("/cards", { prompt: "p", answer: "a", memo: "x".repeat(2001) })).status, 400);
  const bad = await fetch(BASE + "/cards", { method: "POST", body: "not json" });
  assert.equal(bad.status, 400);
  assert.equal((await fetch(`${BASE}/cards/abcdefghij`)).status, 404);
});

test("오류 문구: 조사, 형식이 틀린 링크", async () => {
  assert.equal((await (await post("/cards", { answer: "a" })).json()).error, "프롬프트를 입력해 주세요.");
  assert.equal((await (await post("/cards", { prompt: "p" })).json()).error, "AI 답변을 입력해 주세요.");
  assert.equal((await (await post("/cards", { prompt: "p", answer: "a", memo: "x".repeat(2001) })).json()).error, "메모는 2,000자 이하로 입력해 주세요.");
  for (const path of ["/cards/nope", "/cards/nope/messages"]) {
    const r = await fetch(BASE + path);
    assert.equal(r.status, 404);
    assert.match((await r.json()).error, /카드를 찾을 수 없습니다/);
  }
});

const rpc = async (method, params, id = 1) => {
  const r = await post("/mcp", { jsonrpc: "2.0", id, method, params });
  return { status: r.status, body: r.status === 202 ? null : await r.json() };
};
const callTool = async (name, args) => (await rpc("tools/call", { name, arguments: args })).body.result;

test("MCP: 초기화와 도구 목록", async () => {
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  assert.equal(init.body.result.protocolVersion, "2025-06-18");
  assert.equal(init.body.result.serverInfo.name, "baton");
  assert.ok(init.body.result.capabilities.tools);
  const note = await post("/mcp", { jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(note.status, 202);
  const { tools } = (await rpc("tools/list")).body.result;
  assert.deepEqual(tools.map((t) => t.name), ["list_my_batons", "get_card", "get_messages", "post_message", "create_card", "add_entry"]);
  assert.equal((await rpc("nope/method")).body.error.code, -32601);
  assert.equal((await fetch(BASE + "/mcp")).status, 405);
});

test("MCP: 「!바톤카드만들기」·「!바톤카드추가」 규칙을 AI에게 알려 줌", async () => {
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  assert.match(init.body.result.instructions, /!바톤카드만들기/);
  assert.match(init.body.result.instructions, /!바톤카드추가/);
  assert.match(init.body.result.instructions, /미리보기/);
  assert.match(init.body.result.instructions, /!바톤받기/);
  assert.match(init.body.result.instructions, /바톤 이어받기 요약/);
  assert.match(init.body.result.instructions, /!바톤이어받기/);
  assert.match(init.body.result.instructions, /참여 인원/);
  assert.match(init.body.result.instructions, /카드에 표시할 이름을 알려 주세요/);
});

test("MCP: 카드에 이어 붙이기 → 화면 실시간 전달·조회·중복 방지", async () => {
  const created = await callTool("create_card", { title: "이어 달리기 시험", prompt: "첫 질문", answer: "첫 답" });
  const id = created.content[0].text.match(/카드 ID: (\S+)/)[1];
  const a = await connect(id, "가윤");

  const args = { card: `https://x/?id=${id}`, prompt: "이어진 질문", answer: "**이어진** 답", memo: "범위를 좁혔어요", aiTool: "Claude", author: "재엽" };
  const added = await callTool("add_entry", args);
  assert.ok(!added.isError, added.content[0].text);
  assert.match(added.content[0].text, /이어 달리기 1번/);
  await sleep(150);
  const live = a.inbox.find((m) => m.type === "entry");
  assert.equal(live.entry.prompt, "이어진 질문");
  assert.equal(live.entry.author, "재엽");
  a.close();

  // 같은 내용으로 다시 호출해도 한 번만 붙음
  const again = await callTool("add_entry", args);
  assert.ok(!again.isError);
  assert.match(again.content[0].text, /이미/);
  await callTool("add_entry", { ...args, prompt: "두 번째 질문" });

  const card = await (await fetch(`${BASE}/cards/${id}`)).json();
  assert.deepEqual(card.entries.map((e) => e.prompt), ["이어진 질문", "두 번째 질문"]);
  assert.equal(card.entryIds, undefined);
  const text = (await callTool("get_card", { card: id })).content[0].text;
  assert.match(text, /🏃 이어 달리기 2 — 재엽 · Claude/);
  assert.match(text, /범위를 좁혔어요/);

  const bad = await callTool("add_entry", { card: id, answer: "a" });
  assert.equal(bad.isError, true);
  assert.equal(bad.content[0].text, "질문을 입력해 주세요.");
  const missing = await callTool("add_entry", { card: "zzzzzzzzzz", prompt: "p", answer: "a" });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /찾을 수 없습니다/);
});

test("MCP: 카드 만들기 → 링크로 읽기 → 채팅 남기기가 실시간으로 전달", async () => {
  const created = await callTool("create_card", { prompt: "MCP 질문", answer: "MCP 답변", memo: "메모", aiTool: "Claude" });
  assert.ok(!created.isError);
  const link = created.content[0].text.match(/공유 링크: (\S+)/)[1];
  const id = new URL(link).searchParams.get("id");

  const a = await connect(id, "재엽");
  const posted = await callTool("post_message", { card: link, text: "AI가 남긴 의견", name: "Claude" });
  assert.ok(!posted.isError);
  await sleep(150);
  const live = a.inbox.find((m) => m.type === "message");
  assert.equal(live.message.text, "AI가 남긴 의견");
  assert.equal(live.message.name, "Claude");
  a.close();

  const card = (await callTool("get_card", { card: link })).content[0].text;
  assert.match(card, /MCP 질문/);
  assert.match(card, /MCP 답변/);
  assert.match(card, /Claude: AI가 남긴 의견/);
  const msgs = (await callTool("get_messages", { card: id, limit: 5 })).content[0].text;
  assert.match(msgs, /AI가 남긴 의견/);
});

test("MCP: 같은 내용으로 다시 만들면 중복 카드가 생기지 않음", async () => {
  const args = { title: "재시도 시험", prompt: "같은 질문", answer: "같은 답", memo: "m" };
  const first = (await callTool("create_card", args)).content[0].text;
  const again = (await callTool("create_card", args)).content[0].text;
  const idOf = (t) => t.match(/카드 ID: (\S+)/)[1];
  assert.equal(idOf(first), idOf(again));
  assert.match(again, /이미 있어서/);
  const other = (await callTool("create_card", { ...args, memo: "다른 메모" })).content[0].text;
  assert.notEqual(idOf(other), idOf(first));
});

test("MCP: 잘못된 입력은 isError로 안내", async () => {
  const missing = await callTool("get_card", { card: "https://x/?id=zzzzzzzzzz" });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /찾을 수 없습니다/);
  const bad = await callTool("create_card", { prompt: "p" });
  assert.equal(bad.isError, true);
  assert.equal(bad.content[0].text, "AI 답변을 입력해 주세요.");
  assert.equal((await rpc("tools/call", { name: "nope", arguments: {} })).body.error.code, -32602);
});

test("실시간 채팅: 메시지 전달, 접속자, 기록", async () => {
  const { id } = await (await post("/cards", { prompt: "p", answer: "a" })).json();
  const a = await connect(id, "재엽");
  const b = await connect(id, "가윤");
  a.send(JSON.stringify({ type: "hello" }));
  await sleep(150);
  const presence = b.inbox.find((m) => m.type === "presence");
  assert.equal(presence.online, 2);

  a.send(JSON.stringify({ type: "message", text: "안녕", clientId: "A" }));
  await sleep(150);
  const got = b.inbox.find((m) => m.type === "message");
  assert.equal(got.message.text, "안녕");
  assert.equal(got.message.name, "재엽");

  const { messages } = await (await fetch(`${BASE}/cards/${id}/messages`)).json();
  assert.deepEqual(messages.map((m) => m.text), ["안녕"]);

  b.close();
  await sleep(150);
  assert.equal(a.inbox.at(-1).online, 1);
  a.close();
});

test("없는 카드의 채팅방은 연결 거부", async () => {
  await assert.rejects(connect("zzzzzzzzzz", "x"), /404/);
});

// ---------- 로그인 / 내 카드 ----------
const devToken = (sub, name) => `dev.${sub}.${Buffer.from(name).toString("base64url")}`;
const authed = (token) => ({ Authorization: `Bearer ${token}` });

test("로그인: 내 카드 목록, 다른 사람 카드는 안 보임, 소유자 정보는 공개 안 됨", async () => {
  const jy = devToken("jaeyeop", "재엽");
  const gy = devToken("gayun", "가윤");
  const mk = (token, title) =>
    fetch(BASE + "/cards", { method: "POST", headers: { "Content-Type": "application/json", ...authed(token) }, body: JSON.stringify({ title, prompt: "p", answer: "a" }) }).then((r) => r.json());
  const a1 = await mk(jy, "재엽 카드 1");
  await sleep(5);
  const a2 = await mk(jy, "재엽 카드 2");
  await mk(gy, "가윤 카드");
  await post("/cards", { title: "익명 카드", prompt: "p", answer: "a" });

  const r = await fetch(BASE + "/me/cards", { headers: authed(jy) });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.user.name, "재엽");
  assert.deepEqual(body.cards.map((c) => c.id), [a2.id, a1.id]); // 최신순, 내 것만

  const pub = await (await fetch(`${BASE}/cards/${a1.id}`)).json();
  assert.equal(pub.ownerId, undefined);
  assert.equal(pub.ownerName, undefined);
});

test("로그인: 토큰 없음·잘못된 토큰은 401", async () => {
  const none = await fetch(BASE + "/me/cards");
  assert.equal(none.status, 401);
  assert.match((await none.json()).error, /로그인이 필요해요/);
  const bad = await fetch(BASE + "/cards", { method: "POST", headers: { "Content-Type": "application/json", ...authed("garbage") }, body: JSON.stringify({ prompt: "p", answer: "a" }) });
  assert.equal(bad.status, 401);
  assert.match((await bad.json()).error, /만료/);
});

test("Cognito ID 토큰 검증 (서명·발급자·대상·만료)", async () => {
  const { generateKeyPairSync, sign } = await import("node:crypto");
  const { makeCognitoVerifier } = await import("../backend/index.mjs");
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
  const issuer = "https://cognito-idp.ap-southeast-2.amazonaws.com/ap-southeast-2_TEST";
  const clientId = "client123";
  const now = Date.now();
  const make = (claims, key = privateKey, kid = "k1") => {
    const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const data = `${enc({ alg: "RS256", kid })}.${enc(claims)}`;
    return `${data}.${sign("RSA-SHA256", Buffer.from(data), key).toString("base64url")}`;
  };
  const good = { iss: issuer, aud: clientId, token_use: "id", sub: "abc", name: "재엽", email: "a@b.c", exp: Math.floor(now / 1000) + 3600 };
  const verify = makeCognitoVerifier({ issuer, clientId, fetchJwks: async () => ({ keys: [jwk] }), now: () => now });

  assert.deepEqual(await verify(make(good)), { sub: "abc", name: "재엽", email: "a@b.c" });
  assert.equal(await verify(make({ ...good, aud: "other" })), null);
  assert.equal(await verify(make({ ...good, iss: issuer + "x" })), null);
  assert.equal(await verify(make({ ...good, token_use: "access" })), null);
  assert.equal(await verify(make({ ...good, exp: Math.floor(now / 1000) - 1 })), null);
  assert.equal(await verify(make(good, generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey)), null); // 다른 키로 서명
  assert.equal(await verify(make(good, privateKey, "nope")), null);
  assert.equal(await verify("a.b"), null);
});

// ---------- 개인 연결 주소 / 내 바톤 목록 ----------
const keyedRpc = async (key, name, args) => {
  const r = await fetch(`${BASE}/mcp?key=${encodeURIComponent(key)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  return (await r.json()).result;
};
const issueKey = async (token) => {
  const r = await fetch(BASE + "/me/mcp-key", { method: "POST", headers: authed(token) });
  assert.equal(r.status, 201);
  return (await r.json()).key;
};

test("개인 연결 주소: 발급·재발급(이전 키 막힘)·로그인 필요", async () => {
  assert.equal((await fetch(BASE + "/me/mcp-key", { method: "POST" })).status, 401);
  const tk = devToken("keyuser", "키주인");
  assert.equal((await (await fetch(BASE + "/me/mcp-key", { headers: authed(tk) })).json()).issuedAt, null);
  const k1 = await issueKey(tk);
  assert.match(k1, /^bk_[A-Za-z0-9_-]{20,}$/);
  assert.ok((await (await fetch(BASE + "/me/mcp-key", { headers: authed(tk) })).json()).issuedAt);
  assert.match((await keyedRpc(k1, "list_my_batons", {})).content[0].text, /키주인 님의 바톤이 아직 없어요/);
  const k2 = await issueKey(tk);
  assert.notEqual(k1, k2);
  const old = await keyedRpc(k1, "list_my_batons", {});
  assert.equal(old.isError, true);
  assert.match(old.content[0].text, /만료됐거나 잘못됐어요/);
  assert.ok(!(await keyedRpc(k2, "list_my_batons", {})).isError);
});

test("내 바톤 목록: 만들기·이어 붙이기·받기가 기록되고 남의 목록에는 안 보임", async () => {
  const jy = devToken("listjy", "재엽");
  const gy = devToken("listgy", "가윤");
  const kj = await issueKey(jy);
  const kg = await issueKey(gy);

  // 키 없이 부르면 연결 주소 안내
  const anon = await callTool("list_my_batons", {});
  assert.equal(anon.isError, true);
  assert.match(anon.content[0].text, /개인 연결 주소/);

  // 가윤: MCP로 카드 만들기 (작성자는 자동으로 가윤, 내 카드에도 나옴)
  const made = await keyedRpc(kg, "create_card", { title: "가윤 출발 카드", prompt: "p1", answer: "a1" });
  const id = made.content[0].text.match(/카드 ID: (\S+)/)[1];
  const card = await (await fetch(`${BASE}/cards/${id}`)).json();
  assert.equal(card.author, "가윤");
  const mine = await (await fetch(BASE + "/me/cards", { headers: authed(gy) })).json();
  assert.ok(mine.cards.some((c) => c.id === id));

  // 재엽: 링크로 받기 → 목록에 "받아 봄"
  await keyedRpc(kj, "get_card", { card: id });
  let list = (await keyedRpc(kj, "list_my_batons", {})).content[0].text;
  assert.match(list, /## 「가윤 출발 카드」/);
  assert.doesNotMatch(list, /^\d+\. /m); // 번호 없음
  assert.match(list, /받아 봄/);

  // 재엽: 이어 붙이기 → 역할·주자 수 갱신, 작성자 자동
  const added = await keyedRpc(kj, "add_entry", { card: id, prompt: "이어진 질문", answer: "이어진 답" });
  assert.ok(!added.isError, added.content[0].text);
  list = (await keyedRpc(kj, "list_my_batons", {})).content[0].text;
  assert.match(list, /이어 달리기 1번 붙임/);
  assert.match(list, /주자 1명 · 마지막 주자: 재엽/);
  assert.match(list, /출발: 가윤/);
  assert.match(list, /참여 인원: 2명 \(가윤, 재엽\)/);

  // 가윤 목록: 출발(내가 만듦), 재엽만 받아 본 카드는 가윤 목록에 없음
  const other = await post("/cards", { title: "익명 카드", prompt: "q", answer: "w" });
  await keyedRpc(kj, "get_card", { card: (await other.json()).id });
  const gl = (await keyedRpc(kg, "list_my_batons", {})).content[0].text;
  assert.match(gl, /출발\(내가 만듦\)/);
  assert.doesNotMatch(gl, /익명 카드/);
  const order = (await keyedRpc(kj, "list_my_batons", {})).content[0].text;
  assert.ok(order.indexOf("「익명 카드」") < order.indexOf("「가윤 출발 카드」")); // 최근 활동 순
  assert.match(order, /참여 인원: 1명 \(익명\)/);
});

test("이름에 섞인 보이지 않는 문자는 지움", async () => {
  const { visibleName, participants } = await import("../backend/index.mjs");
  assert.equal(visibleName("\u200d변재엽(학부생)"), "변재엽(학부생)");
  assert.deepEqual(participants({ author: "", entries: [{ author: "가윤" }, { author: "가윤" }, {}] }), ["익명", "가윤"]);
});

test("내 바톤 목록: 웹에서 로그인해 만든 카드도 기록", async () => {
  const tk = devToken("webuser", "웹사용자");
  const key = await issueKey(tk);
  const r = await fetch(BASE + "/cards", { method: "POST", headers: { "Content-Type": "application/json", ...authed(tk) }, body: JSON.stringify({ title: "웹에서 만든 카드", prompt: "p", answer: "a" }) });
  assert.equal(r.status, 201);
  const list = (await keyedRpc(key, "list_my_batons", {})).content[0].text;
  assert.match(list, /「웹에서 만든 카드」/);
  assert.match(list, /출발\(내가 만듦\)/);
});
