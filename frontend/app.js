// 바톤 프론트엔드
// - ?id= 가 없으면 카드 작성 화면, 있으면 카드 보기 화면, ?view=mine 이면 내 카드 목록
// - 로그인: Amazon Cognito + 구글 (Authorization Code + PKCE, 라이브러리 없음)
(() => {
  const API = (window.LOBSTER_API_URL || "").replace(/\/+$/, "");
  const $ = (id) => document.getElementById(id);
  const MAX_URL_PROMPT = 6000; // 외부 AI로 넘길 때 URL에 담을 최대 글자 수

  // ---------- 공통 ----------
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => (t.hidden = true), 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 구형 브라우저/권한 거부 대비
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function renderMarkdown(el, text) {
    if (window.marked && window.DOMPurify) {
      el.innerHTML = DOMPurify.sanitize(marked.parse(text, { breaks: true }));
    } else {
      el.textContent = text; // CDN이 막혀도 내용은 보이게
      el.classList.add("plain");
    }
  }

  function cardUrl(id) {
    const u = new URL(location.href);
    u.search = "";
    u.hash = "";
    u.searchParams.set("id", id);
    return u.toString();
  }

  // ---------- 로그인 (Cognito 관리형 로그인 → 구글) ----------
  // config.js: window.LOBSTER_AUTH = { domain: "https://….auth.{region}.amazoncognito.com", clientId: "…" }
  //            로컬 시험: window.LOBSTER_AUTH = { dev: true } (이름만 입력하는 가짜 로그인)
  const auth = (() => {
    const cfg = window.LOBSTER_AUTH || null;
    const enabled = !!(cfg && (cfg.dev || (cfg.domain && cfg.clientId && !String(cfg.clientId).includes("YOUR"))));
    const domain = cfg && cfg.domain ? cfg.domain.replace(/\/+$/, "") : "";
    const redirectUri = location.origin + location.pathname; // Cognito "허용된 콜백 URL"과 정확히 같아야 함
    const KEY = "baton-auth";
    const ls = {
      get() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } },
      set(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch { /* 무시 */ } },
    };
    const ss = {
      get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
      set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* 무시 */ } },
      del(k) { try { sessionStorage.removeItem(k); } catch { /* 무시 */ } },
    };
    const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const randomStr = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
    function decode(jwt) {
      try {
        const b = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const json = decodeURIComponent(atob(b).split("").map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join(""));
        return JSON.parse(json);
      } catch { return {}; }
    }
    function save(tokens, prev) {
      const claims = decode(tokens.id_token);
      ls.set({
        idToken: tokens.id_token,
        refreshToken: tokens.refresh_token || (prev && prev.refreshToken) || "",
        exp: (claims.exp || 0) * 1000,
        name: claims.name || claims.email || "나",
        email: claims.email || "",
      });
    }
    async function tokenRequest(params) {
      const res = await fetch(`${domain}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: cfg.clientId, ...params }),
      });
      if (!res.ok) throw new Error("로그인 토큰을 받지 못했어요 (" + res.status + ")");
      return res.json();
    }

    return {
      enabled,
      user() { const s = ls.get(); return s ? { name: s.name, email: s.email } : null; },

      async login() {
        ss.set("baton-return", location.href);
        if (cfg.dev) {
          const name = (prompt("로컬 시험용 로그인입니다. 이름을 입력하세요.", "재엽") || "").trim();
          if (!name) return;
          const sub = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 20) || "u" + Math.abs([...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7));
          const token = `dev.${sub}.${b64url(new TextEncoder().encode(name))}`;
          ls.set({ idToken: token, refreshToken: "", exp: Date.now() + 86400000, name, email: "" });
          return location.reload();
        }
        const verifier = randomStr(48);
        const state = randomStr(16);
        const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
        ss.set("baton-pkce", verifier);
        ss.set("baton-state", state);
        const q = new URLSearchParams({
          response_type: "code",
          client_id: cfg.clientId,
          redirect_uri: redirectUri,
          scope: "openid email profile",
          identity_provider: "Google", // Cognito 로그인 화면을 건너뛰고 바로 구글로
          code_challenge_method: "S256",
          code_challenge: challenge,
          state,
        });
        location.assign(`${domain}/oauth2/authorize?${q}`);
      },

      // 구글 → Cognito → 우리 화면으로 돌아왔을 때 (?code=…&state=…)
      async handleRedirect() {
        const q = new URLSearchParams(location.search);
        if (!enabled || cfg.dev || !(q.has("code") || q.has("error"))) return false;
        const back = ss.get("baton-return") || redirectUri;
        const verifier = ss.get("baton-pkce");
        const okState = q.get("state") && q.get("state") === ss.get("baton-state");
        ss.del("baton-pkce"); ss.del("baton-state"); ss.del("baton-return");
        history.replaceState(null, "", back);
        if (q.has("error")) { toast("로그인을 취소했거나 실패했어요"); return true; }
        if (!okState || !verifier) { toast("로그인 확인에 실패했어요. 다시 시도해 주세요"); return true; }
        try {
          save(await tokenRequest({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: redirectUri, code_verifier: verifier }));
          toast(`${auth.user().name} 님, 로그인했어요`);
        } catch (ex) {
          console.error(ex);
          toast("로그인에 실패했어요. 잠시 후 다시 시도해 주세요");
        }
        return true;
      },

      // API 호출에 붙일 ID 토큰 (만료 1분 전이면 새로 받음)
      async token() {
        const s = ls.get();
        if (!s) return null;
        if (cfg && cfg.dev) return s.idToken;
        if (Date.now() < s.exp - 60000) return s.idToken;
        if (!s.refreshToken) { ls.set(null); return null; }
        try {
          save(await tokenRequest({ grant_type: "refresh_token", refresh_token: s.refreshToken }), s);
          return ls.get().idToken;
        } catch {
          ls.set(null);
          toast("로그인이 만료됐어요. 다시 로그인해 주세요");
          return null;
        }
      },

      logout() {
        ls.set(null);
        if (cfg.dev) return location.assign(redirectUri);
        const q = new URLSearchParams({ client_id: cfg.clientId, logout_uri: redirectUri });
        location.assign(`${domain}/logout?${q}`);
      },
    };
  })();

  function initAuthUi() {
    if (!auth.enabled) return;
    $("auth").hidden = false;
    const u = auth.user();
    $("login-btn").hidden = !!u;
    $("user-box").hidden = !u;
    if (u) {
      $("user-name").textContent = u.name;
      $("user-initial").textContent = (u.name.replace(/[\u200B-\u200D\uFEFF]/g, "").trim()[0] || "나");
    }
    $("login-btn").addEventListener("click", () => auth.login());
    $("logout-btn").addEventListener("click", () => auth.logout());
  }

  async function api(path, options = {}) {
    if (!API || API.includes("YOUR-API-ID")) {
      throw new Error("API 주소가 설정되지 않았습니다. config.js를 확인해 주세요.");
    }
    const token = auth.enabled ? await auth.token() : null;
    let res;
    try {
      res = await fetch(API + path, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {}),
        },
      });
    } catch {
      throw new Error("서버에 연결할 수 없습니다. 인터넷 연결이나 API 주소를 확인해 주세요.");
    }
    let data = {};
    try { data = await res.json(); } catch { /* 빈 응답 */ }
    if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
    return data;
  }

  // ---------- 카드 작성 ----------
  function initCreate() {
    $("create-view").hidden = false;
    const form = $("card-form");
    const err = $("form-error");
    const btn = $("submit-btn");
    const u = auth.enabled && auth.user();
    if (u && !form.elements.author.value) form.elements.author.value = u.name.slice(0, 40);
    if (u) $("submit-btn").title = "로그인 상태라 '내 카드'에도 저장돼요";

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      err.hidden = true;
      const data = Object.fromEntries(new FormData(form).entries());
      if (!data.prompt.trim()) return showError("프롬프트를 입력해 주세요.", "prompt");
      if (!data.answer.trim()) return showError("AI 답변을 입력해 주세요.", "answer");

      btn.disabled = true;
      btn.textContent = "저장 중…";
      try {
        const { id } = await api("/cards", { method: "POST", body: JSON.stringify(data) });
        const url = cardUrl(id);
        $("share-url").value = url;
        $("open-card").href = url;
        form.hidden = true;
        $("created").hidden = false;
        const saved = auth.enabled && auth.user() ? " · 내 카드에도 저장됐어요" : "";
        if (await copyText(url)) toast("공유 링크를 복사했어요" + saved);
        else if (saved) toast(saved.slice(3));
      } catch (ex) {
        showError(ex.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "카드 만들고 공유 링크 받기";
      }
    });

    function showError(msg, field) {
      err.textContent = msg;
      err.hidden = false;
      if (field) form.elements[field].focus();
    }

    $("copy-link").addEventListener("click", async () => {
      toast((await copyText($("share-url").value)) ? "링크를 복사했어요" : "복사에 실패했어요. 직접 선택해 복사해 주세요");
    });
    $("new-card").addEventListener("click", () => {
      form.reset();
      form.hidden = false;
      $("created").hidden = true;
      form.elements.prompt.focus();
    });
  }

  // ---------- 카드 보기 ----------
  function buildAiText(card, followup) {
    const lines = [
      "아래는 우리 팀원이 AI와 나눈 대화를 공유한 내용이야. 맥락을 먼저 이해한 뒤 내 질문에 답해 줘.",
      "",
      `## 제목: ${card.title}`,
      `- 사용한 AI: ${card.aiTool || "미기재"}${card.author ? ` / 공유한 사람: ${card.author}` : ""}`,
    ];
    if (card.memo) lines.push("", "## 공유한 사람의 메모 (왜 물어봤는지)", card.memo);
    lines.push(
      "",
      "## 팀원이 보낸 프롬프트",
      "<<<PROMPT",
      card.prompt,
      "PROMPT>>>",
      "",
      "## AI의 답변",
      "<<<ANSWER",
      card.answer,
      "ANSWER>>>"
    );
    (card.entries || []).forEach((e, i) => {
      lines.push("", `## 이어 달리기 ${i + 1}${e.author ? ` (${e.author})` : ""}`);
      if (e.memo) lines.push(`메모: ${e.memo}`);
      lines.push("<<<PROMPT", e.prompt, "PROMPT>>>", "<<<ANSWER", e.answer, "ANSWER>>>");
    });
    lines.push(
      "",
      "## 내 질문",
      followup.trim() || "위 내용을 이해했으면 핵심을 3줄로 요약하고, 내가 이어서 무엇을 하면 좋을지 알려 줘."
    );
    return lines.join("\n");
  }

  async function initView(id) {
    $("card-view").hidden = false;
    let card;
    try {
      card = await api(`/cards/${encodeURIComponent(id)}`);
    } catch (ex) {
      $("card-loading").hidden = true;
      $("card-error").textContent = ex.message;
      $("card-error").hidden = false;
      return;
    }

    document.title = `${card.title} — 바톤`;
    $("c-title").textContent = card.title;
    $("c-ai").textContent = card.aiTool || "AI";
    $("c-author").textContent = card.author ? `${card.author} 님이 공유` : "";
    $("c-date").textContent = new Date(card.createdAt).toLocaleString("ko-KR");
    if (card.memo) {
      $("c-memo").textContent = card.memo;
      $("c-memo-box").hidden = false;
    }
    renderMarkdown($("c-prompt"), card.prompt);
    renderMarkdown($("c-answer"), card.answer);
    card.entries = card.entries || [];
    card.entries.forEach((e, i) => addEntry(e, i + 1));
    showHandoff(card);
    $("card-loading").hidden = true;
    $("card-layout").hidden = false;
    initChat(card, (e) => {
      // 다른 팀원의 AI가 MCP로 이어 붙인 내용이 실시간으로 도착
      if (card.entries.some((x) => x.id === e.id)) return;
      card.entries.push(e);
      addEntry(e, card.entries.length, true);
      showHandoff(card);
      toast("새 주자가 이어 달렸어요");
    });

    const msg = $("handoff-msg");
    const text = () => buildAiText(card, $("followup").value);

    $("copy-ai").addEventListener("click", async () => {
      const ok = await copyText(text());
      toast(ok ? "AI용으로 복사했어요. 내 AI 채팅창에 붙여넣으세요" : "복사에 실패했어요");
    });

    function openAi(name, base) {
      const t = text();
      if (t.length <= MAX_URL_PROMPT) {
        window.open(base + encodeURIComponent(t), "_blank", "noopener");
        msg.textContent = `${name}가 새 탭에서 열렸어요. 내용이 자동으로 들어가지 않았다면 "AI용으로 복사" 후 붙여넣어 주세요.`;
      } else {
        // 너무 길면 URL에 못 담으므로 복사 후 빈 채팅을 연다
        copyText(t);
        window.open(base.split("?")[0], "_blank", "noopener");
        msg.textContent = `내용이 길어서 클립보드에 복사해 두었어요. 열린 ${name} 채팅창에 붙여넣기(Ctrl+V / ⌘V) 해 주세요.`;
      }
      msg.hidden = false;
    }
    // 외부 AI의 URL 프롬프트 채우기는 공식 기능이 아니라 바뀔 수 있음 → 복사 안내를 함께 표시
    $("open-chatgpt").addEventListener("click", () => openAi("ChatGPT", "https://chatgpt.com/?q="));
    $("open-claude").addEventListener("click", () => openAi("Claude", "https://claude.ai/new?q="));
    $("copy-link2").addEventListener("click", async () => {
      toast((await copyText(cardUrl(card.id))) ? "카드 링크를 복사했어요" : "복사에 실패했어요");
    });
  }

  // "바톤과 함께 넘겨받은 말": 가장 최근 주자의 메모, 없으면 출발 메모
  function showHandoff(card) {
    const entries = card.entries || [];
    let text = "", who = "";
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].memo) { text = entries[i].memo; who = `${entries[i].author || "익명"} · ${i + 1}번 주자`; break; }
    }
    if (!text && card.memo) { text = card.memo; who = `${card.author || "익명"} · 출발`; }
    $("c-handoff").hidden = !text;
    $("c-handoff-text").textContent = text;
    $("c-handoff-who").textContent = who;
  }

  // "이어 달리기" 항목 하나 그리기 (사용자 입력은 textContent, 마크다운은 DOMPurify)
  function addEntry(e, n, fresh) {
    const li = document.createElement("li");
    li.className = "relay-item" + (fresh ? " fresh" : "");
    const dot = document.createElement("span");
    dot.className = "dot";
    dot.setAttribute("aria-hidden", "true");
    dot.textContent = String(n);
    const body = document.createElement("div");
    body.className = "leg-body";
    const meta = document.createElement("div");
    meta.className = "who-line";
    const who = document.createElement("b");
    who.textContent = `${n}번 주자 · ${e.author || "익명"}`;
    const rest = document.createElement("span");
    rest.textContent = [e.aiTool, new Date(e.createdAt).toLocaleString("ko-KR")].filter(Boolean).join(" · ");
    meta.append(who, rest);
    if (fresh) {
      const nw = document.createElement("span");
      nw.className = "new";
      nw.textContent = "새로 도착";
      meta.append(nw);
    }
    body.append(meta);
    if (e.memo) {
      const memo = document.createElement("div");
      memo.className = "memo";
      const l = document.createElement("span");
      l.className = "label";
      l.textContent = "메모";
      const t = document.createElement("span");
      t.className = "plain";
      t.textContent = e.memo;
      memo.append(l, t);
      body.append(memo);
    }
    for (const [cls, label, text] of [["prompt", "질문", e.prompt], ["answer", "AI 답변", e.answer]]) {
      const block = document.createElement("div");
      block.className = "block " + cls;
      const l = document.createElement("div");
      l.className = "label";
      l.textContent = label;
      const md = document.createElement("div");
      md.className = "md";
      renderMarkdown(md, text);
      block.append(l, md);
      body.append(block);
    }
    li.append(dot, body);
    $("relay-list").append(li);
    $("relay").hidden = false;
  }

  // ---------- 실시간 팀 채팅 ----------
  // 브라우저 저장소는 막혀 있을 수 있으므로 항상 try/catch
  const storage = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* 무시 */ } },
  };
  function clientId() {
    try {
      let id = sessionStorage.getItem("lobster-client");
      if (!id) { id = Math.random().toString(36).slice(2, 12); sessionStorage.setItem("lobster-client", id); }
      return id;
    } catch {
      return (clientId._id ||= Math.random().toString(36).slice(2, 12));
    }
  }

  function initChat(card, onEntry) {
    const WS = (window.LOBSTER_WS_URL || "").replace(/\/+$/, "");
    const me = clientId();
    const seen = new Set();
    const list = $("chat-list");
    const input = $("chat-input");
    let ws = null;
    let name = storage.get("lobster-name") || "";
    let retry = 0;
    let pingTimer = null;
    let closedByUser = false;

    function setStatus(kind, text) {
      const el = $("chat-status");
      el.className = "status " + kind;
      el.querySelector("span").textContent = text;
    }

    function fmtTime(iso) {
      return new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
    }

    function addMessage(m) {
      if (seen.has(m.id)) return;
      seen.add(m.id);
      $("chat-empty").hidden = true;
      const li = document.createElement("li");
      li.className = "msg" + (m.clientId === me ? " mine" : "");
      const who = document.createElement("div");
      who.className = "who";
      who.textContent = m.name;
      const bubble = document.createElement("div");
      bubble.className = "bubble";
      bubble.textContent = m.text; // 텍스트로만 넣어서 스크립트 삽입 방지
      const time = document.createElement("div");
      time.className = "time";
      time.textContent = fmtTime(m.createdAt);
      li.append(who, bubble, time);

      const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      list.appendChild(li);
      if (nearBottom || m.clientId === me) list.scrollTop = list.scrollHeight;
    }

    async function loadHistory() {
      try {
        const { messages } = await api(`/cards/${encodeURIComponent(card.id)}/messages`);
        messages.forEach(addMessage);
        list.scrollTop = list.scrollHeight;
      } catch (ex) {
        console.warn("채팅 기록을 불러오지 못했어요", ex);
      }
    }

    function connect() {
      if (!WS || WS.includes("YOUR-WS-API-ID")) {
        setStatus("", "채팅 서버 주소 미설정");
        $("chat-online").textContent = "config.js의 LOBSTER_WS_URL을 설정해 주세요.";
        return;
      }
      setStatus("wait", retry ? "다시 연결 중…" : "연결 중…");
      ws = new WebSocket(`${WS}?cardId=${encodeURIComponent(card.id)}&name=${encodeURIComponent(name)}`);

      ws.onopen = () => {
        const wasRetry = retry > 0;
        retry = 0;
        setStatus("on", "실시간 연결됨");
        ws.send(JSON.stringify({ type: "hello" }));
        if (wasRetry) loadHistory(); // 끊긴 동안 놓친 메시지 채우기
        clearInterval(pingTimer);
        // API Gateway는 10분간 조용하면 연결을 끊으므로 5분마다 신호
        pingTimer = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ type: "ping" })), 5 * 60 * 1000);
      };
      ws.onmessage = (e) => {
        let data;
        try { data = JSON.parse(e.data); } catch { return; }
        if (data.type === "message") addMessage(data.message);
        else if (data.type === "entry") onEntry?.(data.entry);
        else if (data.type === "presence") {
          $("chat-online").textContent = `지금 ${data.online}명 접속 중 · ${data.names.join(", ")}`;
        } else if (data.type === "error") toast(data.error);
      };
      ws.onclose = () => {
        clearInterval(pingTimer);
        if (closedByUser) return;
        retry++;
        const wait = Math.min(30000, 1000 * 2 ** Math.min(retry, 5));
        setStatus("wait", `연결 끊김 · ${Math.round(wait / 1000)}초 후 재시도`);
        setTimeout(connect, wait);
      };
    }

    function join(newName) {
      name = newName.trim().slice(0, 20);
      storage.set("lobster-name", name);
      $("chat-join").hidden = true;
      $("chat-form").hidden = false;
      $("chat-rename").hidden = false;
      if (ws) { closedByUser = true; ws.close(); }
      closedByUser = false;
      retry = 0;
      connect();
      input.focus();
    }

    function sendMessage() {
      const text = input.value.trim();
      if (!text) return;
      if (!ws || ws.readyState !== 1) return toast("아직 연결되지 않았어요. 잠시 후 다시 보내 주세요");
      ws.send(JSON.stringify({ type: "message", text, clientId: me }));
      input.value = "";
    }

    $("chat-join").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("chat-name").value.trim();
      if (!v) return $("chat-name").focus();
      join(v);
    });
    $("chat-form").addEventListener("submit", (e) => { e.preventDefault(); sendMessage(); });
    input.addEventListener("keydown", (e) => {
      // 한글 입력 중(조합 중) Enter는 무시해야 마지막 글자가 두 번 가지 않음
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        sendMessage();
      }
    });
    $("chat-rename").addEventListener("click", () => {
      $("chat-name").value = name;
      $("chat-form").hidden = true;
      $("chat-rename").hidden = true;
      $("chat-join").hidden = false;
      $("chat-name").focus();
    });

    loadHistory();
    if (name) join(name);
    else $("chat-name").focus({ preventScroll: true });
  }

  // ---------- 내 카드 ----------
  async function initMine() {
    $("mine-view").hidden = false;
    document.title = "내 카드 — 바톤";
    const loading = $("mine-loading");
    if (!auth.enabled) {
      loading.hidden = true;
      $("mine-error").textContent = "이 사이트에는 아직 로그인이 설정되지 않았어요.";
      $("mine-error").hidden = false;
      return;
    }
    if (!auth.user()) {
      loading.hidden = true;
      $("mine-login").hidden = false;
      $("mine-login-btn").addEventListener("click", () => auth.login());
      return;
    }
    try {
      const { cards } = await api("/me/cards");
      loading.hidden = true;
      if (!cards.length) { $("mine-empty").hidden = false; return; }
      const list = $("mine-list");
      for (const c of cards) {
        const li = document.createElement("li");
        const info = document.createElement("div");
        info.className = "info";
        const a = document.createElement("a");
        a.className = "title";
        a.href = cardUrl(c.id);
        a.textContent = c.title;
        const meta = document.createElement("div");
        meta.className = "meta-line";
        meta.textContent = `${c.aiTool || "AI"} · ${new Date(c.createdAt).toLocaleString("ko-KR")}` + (c.memo ? ` · ${c.memo.slice(0, 40)}${c.memo.length > 40 ? "…" : ""}` : "");
        info.append(a, meta);
        const actions = document.createElement("div");
        actions.className = "actions";
        const copy = document.createElement("button");
        copy.className = "btn btn-soft btn-sm";
        copy.textContent = "링크 복사";
        copy.addEventListener("click", async () => toast((await copyText(cardUrl(c.id))) ? "링크를 복사했어요" : "복사에 실패했어요"));
        actions.append(copy);
        li.append(info, actions);
        list.append(li);
      }
    } catch (ex) {
      loading.hidden = true;
      $("mine-error").textContent = ex.message;
      $("mine-error").hidden = false;
    }
  }

  // ---------- 내 AI 연결 ----------
  async function initConnect() {
    $("connect-view").hidden = false;
    document.title = "내 AI 연결 — 바톤";
    const loading = $("connect-loading");
    const fail = (msg) => { loading.hidden = true; $("connect-error").textContent = msg; $("connect-error").hidden = false; };
    if (!auth.enabled) return fail("이 사이트에는 아직 로그인이 설정되지 않았어요.");
    if (!auth.user()) {
      loading.hidden = true;
      $("connect-login").hidden = false;
      $("connect-login-btn").addEventListener("click", () => auth.login());
      return;
    }
    const status = $("connect-status");
    const issueBtn = $("connect-issue");
    const showStatus = (issuedAt) => {
      status.textContent = issuedAt
        ? `${new Date(issuedAt).toLocaleString("ko-KR")}에 받은 연결 주소가 있어요. 주소는 보안상 다시 보여 드릴 수 없어요. 잃어버렸거나 바꾸고 싶으면 새로 받으세요.`
        : "아직 연결 주소를 받지 않았어요.";
      issueBtn.textContent = issuedAt ? "새 연결 주소 받기 (이전 주소는 막혀요)" : "연결 주소 받기";
    };
    try {
      const { issuedAt } = await api("/me/mcp-key");
      loading.hidden = true;
      $("connect-box").hidden = false;
      showStatus(issuedAt);
    } catch (ex) {
      return fail(ex.message);
    }
    issueBtn.addEventListener("click", async () => {
      issueBtn.disabled = true;
      try {
        const { key } = await api("/me/mcp-key", { method: "POST" });
        const url = `${API.replace(/\/+$/, "")}/mcp?key=${encodeURIComponent(key)}`;
        $("connect-url").value = url;
        $("connect-result").hidden = false;
        showStatus(new Date().toISOString());
        toast((await copyText(url)) ? "연결 주소를 복사했어요" : "주소를 직접 선택해 복사해 주세요");
      } catch (ex) {
        toast(ex.message);
      } finally {
        issueBtn.disabled = false;
      }
    });
    $("connect-copy").addEventListener("click", async () =>
      toast((await copyText($("connect-url").value)) ? "연결 주소를 복사했어요" : "복사에 실패했어요. 직접 선택해 복사해 주세요"));
  }

  // ---------- 시작 ----------
  (async () => {
    await auth.handleRedirect(); // 구글 로그인에서 돌아온 경우 토큰 받기
    initAuthUi();
    const params = new URLSearchParams(location.search);
    const id = params.get("id");
    const view = params.get("view");
    const current = id ? null : view === "mine" ? "nav-mine" : view === "connect" ? "nav-connect" : "nav-create";
    if (current && $(current)) $(current).setAttribute("aria-current", "page");
    if (id) initView(id);
    else if (params.get("view") === "mine") initMine();
    else if (params.get("view") === "connect") initConnect();
    else initCreate();
  })();

  // 로컬 시험용으로 노출
  window.__lobster = { buildAiText };
})();
