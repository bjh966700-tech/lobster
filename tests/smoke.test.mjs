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
  assert.deepEqual(tools.map((t) => t.name), ["get_card", "get_messages", "post_message", "create_card"]);
  assert.equal((await rpc("nope/method")).body.error.code, -32601);
  assert.equal((await fetch(BASE + "/mcp")).status, 405);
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
