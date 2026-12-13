# AGENTS.md — 🦞 랍스터 개발 가이드 (AI 에이전트·팀원 공용)

> 이 문서 하나만 읽으면 프로젝트를 이어서 개발할 수 있게 작성했습니다.
> Claude Code, Kiro, Codex 등 어떤 에이전트든 **작업 전에 이 문서를 먼저 읽고**, 작업 후 바뀐 내용을 이 문서에 반영하세요.
> 최종 갱신: 2026-12-05 (Sprint 2 진행 중 — v0.7 내 바톤 목록(개인 연결 주소 + `!바톤이어받기`) 배포 완료, 사람 확인 대기)

---

## 1. 프로젝트 한눈에 보기

**한 줄 소개**: AI와 나눈 대화를 **프롬프트째로** 팀원과 공유하고, 받은 사람이 그 맥락 그대로 **이어서 AI에게 묻거나 팀원과 실시간으로 이야기**할 수 있는 팀플 협업 플랫폼.

**해결하려는 문제**: 팀플에서 다들 AI 답변을 카톡에 복붙 → 받은 사람이 다시 자기 AI에 붙여넣어 이해. 어떤 질문으로 나온 답인지 맥락이 사라지고 복붙만 반복된다.

**대상 사용자**: AI를 활용해 팀 프로젝트를 하는 대학생.

**서비스 이름**: **바톤** (2026-11-25 확정, 슬로건 "AI 대화, 맥락째로 이어 달리기"). 팀명은 "랍스터" 그대로. AWS 리소스·리포 이름(`lobster-*`)은 바꾸지 않음.

**15주차 목표(최종)**: 팀 공간에서 AI 대화 카드를 공유하고, 플랫폼 안에서 **AI API(Amazon Bedrock)** 로 이어서 질문하거나, **MCP 서버**로 각자의 AI(Claude, Kiro 등)가 팀 카드를 직접 읽어 가는 구조.

### 팀
| 이름 | 학번 | 역할 |
|---|---|---|
| 변재엽 | 20262079 | (Sprint Planning에서 정함) |
| 김가윤 | 20262068 | (Sprint Planning에서 정함) |

팀 등록 문구(슬랙 `#1-수업중소통`에 **본인이 직접** 올림): `랍스터 : 20262079 변재엽 + 20262068 김가윤`

---

## 2. 수업(유레카프로젝트 2026-2) 맥락과 규칙 — 반드시 지킬 것

출처: 슬랙 `eureka2026` 워크스페이스 `#0-공지` → [11월 23일 실습: 2인 팀 프로젝트 시작과 첫 Sprint Planning (Notion)](https://harsh-draw-fdf.notion.site/11-23-2-Sprint-Planning-42151d34910480aaac60d8d07d5533f4)

### 기술 제약
- 팀 서비스는 **AWS 중심**으로 호스팅·백엔드·DB·파일 저장을 구성한다.
- **Supabase 사용 금지.** (개인 홈페이지 과제와 다름. 개인 홈페이지는 제한 없음)
- GCP·Azure는 **무료 티어 안에서 보완적으로만** 사용 가능. 쓰면 역할·이유·무료 조건을 팀 Notion에 기록.
- Kiro(개발 도구), GitHub(소스·협업), Notion(기록)은 "도구"이고, 서비스가 실제로 돌아가는 기반은 AWS여야 한다.
- AWS Free plan: 가입 시 $100 + 활동으로 최대 $100 추가, 최대 6개월 또는 크레딧 소진까지. **무료가 안 되면 교수님께 알리고 임의로 유료 전환 금지.** 비밀번호·키는 팀원과도 공유 금지.
- Amazon Bedrock은 계정·리전·모델별 사용 가능 여부와 비용을 먼저 확인. 첫 작동 버전의 필수 조건으로 AI를 넣지 않는다.
- 기능·AWS 서비스 개수를 늘리는 것만으로 평가가 오르지 않는다. **사용자에게 필요한 기능이 실제로 작동하는 것**이 중요.

### 주간 운영 (Scrum 변형)
1. **월요일 수업**: Sprint Planning (이번 주에 어떤 사용자가 무엇을 할 수 있게 할지)
2. **주중**: 구현·시험. **두 사람 모두 구현과 확인에 참여**하고 기여가 드러나야 함
3. **일요일 밤(정확히는 월요일 00:00)까지**: Increment 제출 — **다른 사람이 실제로 사용할 수 있는 배포된 버전**. 설계 문서·가입 화면만으로는 안 됨
4. **다음 월요일**: 다른 학생들이 실제로 써 보고 피드백 → Sprint Review → Sprint Retrospective → 다음 Planning
- 첫 주에 화면만, 다음 주 서버만 하는 식 금지. **첫 주부터 화면 → 처리 → 저장 → 다시 조회**의 전체 흐름을 연결하고, 이후 기능이 누적되며 기존 기능은 계속 작동해야 함.
- 제출 채널·형식은 교수님 최종 안내를 따름 (슬랙 `#5-과제제출` 확인).

### 일정
| Sprint | 기간 | Increment 마감 | 다음 월요일 |
|---|---|---|---|
| Sprint 1 | 12→13주차 | **2026-11-30(월) 00:00** | 11-30 피드백·Review·Retro |
| Sprint 2 | 13→14주차 | 2026-12-07(월) 00:00 (예상) | 12-07 |
| Sprint 3 | 14→15주차 | 2026-12-14(월) 00:00 (예상) | 15주차 **팀 프로젝트 발표** |

(Sprint 2·3 날짜는 주간 운영 규칙으로 추정한 값. 공지로 확인할 것)

### 매주 팀 Notion에 남길 것
프로젝트 목표와 전체 기능 목록 / 이번 주 Sprint Planning / 실제 배포 주소와 사용 방법 / 완료·미완료 기능·확인 결과 / 월요일 사용자 피드백과 Sprint Review / Sprint Retrospective와 다음 계획.
Sprint Planning 양식 항목: 팀과 시간(각자 작업 가능 시간) → 목표(Sprint Goal 한 문장) → 이번 주 범위(우선순위·완료 확인 행동·필수/여유) → 역할과 작업 계획(담당·예상 시간·확인자·선행 작업·완료 예정·상태) → AWS 사용 계획(플랜 지원·크레딧) → 완료 기준 → 일요일 결과 기록 → 월요일 피드백·Review → Retrospective.

---

## 3. 링크와 위치

| 무엇 | 위치 |
|---|---|
| GitHub | https://github.com/bjh966700-tech/lobster (공개, 기본 브랜치 `main`) |
| 팀 Notion 기록 (정본) | 노션 워크스페이스 **"랍스터"** → 개인 페이지 → "랍스터 팀 프로젝트 기록 — AI 대화 공유 플랫폼" https://app.notion.com/p/AI-a4451b15b35c83d4ac37818473a73714 |
| 팀 Notion (구버전 사본) | "jeyeop님의 워크스페이스"에 같은 페이지가 남아 있음 (https://app.notion.com/p/4233309ea28c812f9691fe2804ea90df) — 정본 아님, 정리 대상 |
| 수업 안내 | 슬랙 `eureka2026` → `#0-공지`, `#1-수업중소통`, `#5-과제제출` |
| API 명세 | [`docs/API.md`](docs/API.md) |
| 배포 가이드 | [`docs/DEPLOY.md`](docs/DEPLOY.md) |
| 개선안 (Sprint 2) | [`docs/IMPROVEMENTS.md`](docs/IMPROVEMENTS.md) |
| 구글 로그인 설정 | [`docs/LOGIN.md`](docs/LOGIN.md) |
| 시연 발표 대본 (10분) | [`docs/DEMO.md`](docs/DEMO.md) |
| 서버 자동 배포 설정 | [`docs/CICD.md`](docs/CICD.md) · `amplify.yml` → `scripts/deploy-lambda.sh` |

---

## 4. 현재 상태 (2026-12-05 기준)

### ✅ 완료
- 카드 작성(제목·사용한 AI·작성자·프롬프트·AI 답변·메모) → DynamoDB 저장 → 공유 링크(`?id=`) 생성·자동 복사
- 카드 보기: 메모/프롬프트/답변 구분 표시, 마크다운 렌더링(marked + DOMPurify, `frontend/vendor/`에 포함 — CDN 의존 없음)
- "AI용으로 복사"(맥락 + 내 추가 질문을 AI가 이해하기 좋은 형식으로), "ChatGPT로 열기", "Claude로 열기", "카드 링크 복사"
- **실시간 팀 채팅** (API Gateway WebSocket): 카드마다 채팅방, 이름 입력 후 입장, 접속자 수·이름 표시, 기록 100개 불러오기, 끊기면 자동 재연결 + 놓친 메시지 채우기, 5분 ping, 한글 IME Enter 처리, XSS 방지(textContent)
- 입력 검증·오류 안내, 없는 링크 404 안내, 모바일 레이아웃
- 로컬 개발 서버(`npm run dev`)와 자동 시험(`npm test`, 4개 통과), Playwright로 두 브라우저 실시간 대화 확인
- SAM 템플릿(`template.yaml`, cfn-lint 통과), 콘솔 배포 가이드, API 명세서
- GitHub 공개 리포 생성, 김가윤 collaborator 초대 (11-25)
- 노션 "랍스터" 워크스페이스에 김가윤 초대 (11-25)
- 다른 기기에서 공유 링크 열기 확인: 카드·마크다운 표·채팅 기록 표시, 채팅 "실시간 연결됨" (11-25, 스크린샷 있음)

- **AWS 배포 완료 (11-25, 콘솔 B 방식, 시드니 `ap-southeast-2`)** — 배포 주소 **https://main.d2byt69swcwe5a.amplifyapp.com** (Amplify가 GitHub `main`에 연결돼 push마다 자동 배포). 리소스 목록은 `docs/DEPLOY.md` 맨 위 표
- `frontend/config.js`에 실제 HTTP/WS 주소 입력·커밋
- 서비스 이름 **바톤** 확정·화면/문서 반영 (11-25)
- API 명세서 v0.3 (`docs/API.md`): 실제 배포 주소, 한눈에 보기 표, curl/wscat 호출 예, 배포본에서 확인한 응답 반영 (11-25)
- 팀 Notion 기록 갱신 (11-25): 서비스 이름, GitHub·배포 주소, AWS 플랜/크레딧/리전, 완료 기준 체크, 일요일 결과 기록, 팀원별 기여
  - 김가윤: 서비스 아이디어 구상(채팅 형식, 벤치마킹, 유사 서비스 탐색)·구체화, 풀스택 프로그래밍(AI 활용), 프로토타입 시연
  - 변재엽: 서비스 아이디어 구상(AI 내용 공유 플랫폼)·구체화, 풀스택 프로그래밍(AI 활용), AWS 서버 배포
- **Sprint 2 (12-02)**: 개선안 문서 `docs/IMPROVEMENTS.md` 작성
- **MCP 서버 첫 버전 (12-02, 코드)**: `POST /mcp` — 도구 `get_card`, `get_messages`, `post_message`(WebSocket 실시간 전달), `create_card`. SDK 없이 JSON-RPC 직접 구현, 상태 없음 + JSON 응답. 자동 시험 추가, 공식 MCP SDK 클라이언트로 로컬 연결 확인. `docs/API.md` 7장, `template.yaml`(`ANY /mcp`, `APP_URL`, `WS_ENDPOINT`) 갱신
- **버그 수정 (12-02, 코드)**: 오류 문구 조사("프롬프트를", "메모는" — `josa()`), 형식이 틀린 링크도 "카드를 찾을 수 없습니다" 안내. 자동 시험 8개 통과
- **Sprint 2 Lambda 재배포 (12-02, 콘솔·시드니)**: `DEPLOY.md` ⚡ 1~4번 — `lobster-api` 코드를 main의 `backend/index.mjs`로 교체(zip 업로드 → 즉시 배포), 환경 변수 `APP_URL`·`WS_ENDPOINT`(https://) 추가, `lobster-http`에 `ANY /mcp` 경로 + 기존 `lobster-api` 통합(`ro1ivm9`) 연결. 최소 권한 역할 교체는 하지 않음(미룬 일 그대로)
- **배포본 확인 (12-02)**: `POST /cards` `{"answer":"a"}` → 400 "프롬프트를 입력해 주세요.", `/cards/nope` → 404 "카드를 찾을 수 없습니다. …", MCP `initialize` 200(서버 `baton` 0.4.0), `tools/list` 도구 4개(`get_card`·`get_messages`·`post_message`·`create_card`), 기존 카드 `GET`·MCP `get_card` 정상
- **MCP 배포본 시험 (12-02)**: Claude 커스텀 커넥터 "바톤"(인증 없음) 추가 후 Claude가 직접 `create_card`(시험 카드 `2UvQdc5pDz`) → `get_card`(링크로 읽기) → `post_message` → `get_messages` 모두 성공. WebSocket으로 접속해 둔 시험 클라이언트에 `post_message`가 실시간 도착(`WS_ENDPOINT` 동작 확인)
- **MCP 502 대응 (12-02, 코드)**: Claude 앱에서 `create_card` 첫 호출이 502 Bad Gateway → 카드 생성 여부 확인 불가(목록 기능 없음). 원인 추정: 콘솔 기본 Lambda 제한 시간 3초 + 콜드 스타트(첫 호출 4.1초 측정). `create_card` ID를 내용 기반으로 바꿔 재시도해도 중복이 안 생기게 함(v0.4.1, 시험 9개 통과). 해당 카드는 이 세션에서 다시 만듦: 「디자인의 이해 팀플: A안 vs B안」 `ZnDhubHYYy`
- **Lambda v0.4.1 재배포 (12-02, 콘솔·시드니)**: `lobster-api` 일반 구성 제한 시간 3초 → **10초**, 메모리 128 → **256MB**, 코드를 main의 `backend/index.mjs`(v0.4.1, `create_card` 중복 방지)로 교체. 배포본 확인: MCP `initialize` 서버 버전 0.4.1, `tools/list` 도구 4개, 기존 카드 조회 200, 없는 링크 404 안내
- **구글 로그인 + 내 카드 (12-02, 코드)**: Cognito 관리형 로그인 → Google, Authorization Code + PKCE(라이브러리 없음), Lambda에서 RS256 ID 토큰 직접 검증(`makeCognitoVerifier`), 카드에 `ownerId` 저장(공개 응답 제외), `GET /me/cards`, 화면 "📂 내 카드"·로그인/로그아웃. 로컬은 이름만 입력하는 시험용 로그인. 자동 시험 12개 + Playwright로 로컬 로그인·내 카드·Cognito 왕복(가짜 서버) 확인. `config.js`에 값이 없으면 로그인 버튼이 숨겨져 기존 기능 영향 없음
- **구글 로그인 콘솔 설정 (12-03~05, `docs/LOGIN.md` 1~6)**: Cognito 사용자 풀 `ap-southeast-2_gcLeiKUaS`(이름은 콘솔 자동 "User pool - acsdkj"), 앱 클라이언트 `baton-web` `22v7nsa4komfpm17echcu4h4ak`, 도메인 `https://ap-southeast-2gcleikuas.auth.ap-southeast-2.amazoncognito.com` / GCP 프로젝트 `baton`(`baton-516513`) — OAuth 동의 화면(외부·**테스트 중**, 테스트 사용자는 변재엽 계정만), 웹 클라이언트 `baton-cognito` / Cognito에 Google 공급자(범위 openid email profile, 매핑 email·email_verified·name), 앱 클라이언트 콜백·로그아웃 URL(배포 주소·localhost:3000), 인증 코드 부여 / DynamoDB `lobster-cards`에 GSI `byOwner`(ownerId, createdAt) / Lambda v0.5.0 + `COGNITO_ISSUER`·`COGNITO_CLIENT_ID` / `lobster-http`에 `GET /me/cards`(통합 `ro1ivm9`), CORS 헤더에 `authorization`. 구글 클라이언트 보안 비밀번호는 사람이 직접 Cognito에만 입력(어디에도 기록 안 함)
- **배포본 확인 (12-05)**: 서버 v0.5.0, `GET /me/cards` 토큰 없음·잘못된 토큰 → 401 "로그인이 필요해요…", 기존 카드 조회 200(응답에 `ownerId` 없음), 없는 링크 404, Cognito 로그인 페이지에 "Sign in with Google" 표시(콜백 URL 허용 확인)
- `frontend/config.js`에 `LOBSTER_AUTH`(Cognito 도메인·앱 클라이언트 ID) 입력 → 화면에 구글 로그인 버튼 활성화
- **서버 자동 배포 워크플로 (12-04, 코드)**: `.github/workflows/deploy-lambda.yml` — main에 `backend/**` push(또는 수동 실행) → `npm test` → OIDC로 역할 빌리기(액세스 키 없음, 역할 ARN은 저장소 변수) → `backend/index.mjs` zip → `update-function-code` → 배포본 MCP `SERVER_VERSION`·`/cards/nope` 404 확인. 콘솔 설정 절차 `docs/CICD.md`. → **12-05 Amplify 빌드 방식으로 대체됨** (무료 플랜이 IAM OIDC 공급자를 막음)
- **서버 자동 배포 = Amplify 빌드 (12-05, 코드+콘솔)**: `amplify.yml`(npm test → `scripts/deploy-lambda.sh` → frontend 배포). 스크립트는 `backend/index.mjs`를 날짜 고정 zip으로 만들어 배포본 `CodeSha256`과 비교 → 다르면 `update-function-code` → MCP 버전·404 확인, 같으면 건너뜀. IAM 역할 `amplify-lobster-deploy`(신뢰: Amplify, 기본 `AdministratorAccess-Amplify`는 분리, 인라인 `lobster-api-code-deploy` = lobster-api의 UpdateFunctionCode·GetFunction·GetFunctionConfiguration만) → Amplify 앱 서비스 역할로 연결. 액세스 키 없음. GitHub Actions 워크플로는 시험 전용으로 바꿈. 절차 `docs/CICD.md`
- **자동 배포 첫 성공 = v0.6.0 배포 (12-05)**: Amplify 배포 21 성공(배포 19·20은 빌드 이미지에 `openssl` 없음, `--query` 한글 키 오류로 실패 → 스크립트 수정). 배포본 확인: MCP `initialize` 0.6.0, `instructions`에 `!바톤카드만들기`·`!바톤카드추가` 규칙, `tools/list` 5개(`add_entry` 포함), `/cards/nope` 404, 기존 카드 200, `/me/cards` 토큰 없음 401
- **바톤 이어받기 v0.6.1 (12-05, 코드)**: 사용자 요청 "바톤을 이어받을 때 AI 의견 말고 앞사람이 어떻게 진행했는지 보이게" → MCP `instructions`에 `!바톤받기 {링크}`(요약만, 저장 안 함) 추가, `!바톤카드추가`는 먼저 **바톤 이어받기 요약**(원래 카드·각 주자의 누가·AI·질문·결과·메모 순서대로, AI 의견·추천 없음, 마지막 메모는 "📌 바톤과 함께 넘겨받은 말") → 사용자가 실제로 한 작업만 미리보기·저장, 작업이 없으면 묻기만. 지어낸 질문 금지. 시험 14개 통과, push로 Amplify 자동 배포
- **v0.7 내 바톤 목록 (12-05, 코드+콘솔)**: 사용자 요청 "`!바톤카드추가 {링크}`가 귀찮다 → `!바톤이어받기`로 내 바톤 목록을 보고 고르게". 로그인 없는 커넥터로는 목록을 열 수 없어(모든 카드 노출) **개인 연결 주소** 방식 채택(사용자 선택)
  - 서버: `GET·POST /me/mcp-key`(구글 로그인 필요, 키 `bk_…` 원문은 한 번만 보여 주고 SHA-256 해시만 저장, 재발급 시 이전 키 바로 막힘), `/mcp?key=…`로 사용자 식별, 새 도구 `list_my_batons`(만든·이어 붙인·받아 본 카드, 최근 활동 순, 내 역할·출발한 사람·주자 수), 개인 주소로 `create_card`·`add_entry` 시 작성자 자동·MCP로 만든 카드도 📂 내 카드에, 로그인 상태 웹 카드 작성도 기록. 키가 틀려도 다른 도구는 익명으로 동작. `MEMBERS_TABLE` 없으면 그 기능만 꺼짐
  - MCP 규칙: `!바톤이어받기`(목록 → 고르기 → 요약 → 무엇을 할지), `!바톤카드추가`는 링크 생략 가능(이 대화에서 이어받은 카드)
  - 화면: 머리말 "🔗 내 AI 연결" → `?view=connect` (발급 여부, 주소 받기·복사, Claude에 넣는 법, 비밀번호처럼 다루라는 안내)
  - 콘솔(시드니): DynamoDB `lobster-members`(pk·sk 문자열, 온디맨드), Lambda 환경 변수 `MEMBERS_TABLE`, `lobster-http`에 `ANY /me/mcp-key`(통합 `ro1ivm9`)
  - 시험 17개 통과, Playwright로 로컬 발급·복사·MCP 목록 확인. 배포본: 서버 0.7.0, 도구 6개, 키 없음/틀린 키 안내, `/me/mcp-key` 비로그인 401, 로그인 상태 연결 화면 "아직 연결 주소를 받지 않았어요" 표시(DynamoDB 읽기 정상). 실제 키 발급은 사람이 직접(비밀값)
- **v0.7.1 (12-05, 코드)**: 사용자 요청 — 바톤 목록 번호가 헷갈림 → 번호 빼고 제목으로 고르기, 오른쪽에 **참여 인원**(출발한 사람 + 이어 달리기 주자, 이름 기준 `participants()`), `!바톤카드만들기`는 대화에서 처음이면 **카드에 표시할 이름부터 묻기**(이후 add_entry도 같은 이름). 구글 이름에 섞인 폭 없는 문자 제거(`visibleName`). 시험 18개 통과
- **MCP 이어 달리기 v0.6.0 (12-04, 코드)**: 새 도구 `add_entry`(카드에 `entries` 배열 `list_append`, `entryIds` 문자열 집합 조건으로 동시 재시도 중복 방지, 카드당 30개·약 350KB 제한, WebSocket `entry` 브로드캐스트), `get_card`·"AI용 복사"에 이어 달리기 포함, 화면 "🏃 이어 달리기"(N번 주자, 실시간 추가). MCP `instructions`에 `!바톤카드만들기`(미리보기 → 확인 → create_card)·`!바톤카드추가 {링크}`(get_card → 미리보기 → 확인 → add_entry) 규칙. 자동 시험 14개 통과, Playwright로 실시간 표시·XSS 정리 확인. **새 경로·테이블·환경 변수 없음** → Lambda 코드만 바꾸면 됨(현재 실행 역할 PowerUserAccess라 `UpdateItem` 권한 있음)
- **개인정보처리방침 페이지 (12-13)**: `frontend/privacy.html`(처리 정보·공개 범위·보관·위탁·권리·문의) + 화면 아래 링크. 구글 동의 화면 앱 게시에 홈페이지·개인정보처리방침 URL이 필수라서 추가. 브랜딩: 홈페이지 `https://main.d2byt69swcwe5a.amplifyapp.com/`, 방침 `…/privacy.html`, 승인된 도메인 `d2byt69swcwe5a.amplifyapp.com`(amplifyapp.com은 공용 도메인이라 거절됨)
- **구글 동의 화면 앱 게시 완료 (12-13, 사람)**: 브랜딩(앱 이름·지원 이메일·홈페이지·개인정보처리방침·승인된 도메인·개발자 연락처) 채운 뒤 "테스트 중" → 프로덕션. 이제 테스트 사용자 등록 없이 누구나 구글 로그인 가능("확인하지 않은 앱" 경고가 뜨면 고급 → 바톤(으)로 이동)
- **배포본 재확인 (12-13)**: main(`6e562a9`)의 `SERVER_VERSION` 0.7.1 = 배포본 MCP `initialize` 0.7.1, `tools/list` 6개(`list_my_batons`·`get_card`·`get_messages`·`post_message`·`create_card`·`add_entry`), `/cards/nope` 404, 기존 카드 200, `/me/cards` 토큰 없음 401. GitHub Actions "자동 시험" 최근 실행 모두 성공. 화면(Amplify 주소)은 에이전트 네트워크에서 막혀 사람이 확인
- **팀 Notion 기록 (12-05)**: 정본 페이지 맨 아래에 "Sprint 2 변경사항 기록 (12-02 ~ 12-05)" 추가 — 한 줄 요약, 새 기능 표(v0.4~v0.7.1·자동 배포·버그 수정), Claude 명령어, 처음 쓰는 방법, 시험 결과, 추가한 AWS 구성, **GCP 사용 기록**(OAuth 클라이언트만·이유·무료 조건), 남은 일·한계
- **15주차 최종 제출 (12-14)**: 팀 Notion 정본 페이지 맨 위에 "최종 평가용 요약 → 평가 기준별 근거" 추가(핵심 기능·시험 결과·AWS 구성·Sprint별 Increment·피드백 반영·팀원 기여·문서화, 알려진 오류·미완료, 10분 발표 순서). 자동 시험 18개 재실행 통과. 슬랙 제출(팀 #5-과제제출·개인 #5-개인과제)은 사람이 직접 — **12-13 제출 완료**, 노션 웹 게시도 사람이 직접
- 배포 주소 체크리스트 D: 실시간 채팅(두 탭)·새로고침 유지·안내 문구·CloudWatch·Billing 확인, AI용 복사 → Claude 붙여넣기로 맥락 전달 확인

### ⏳ 남은 일 — Sprint 2 (마감 12/7 00:00 예상)
- [ ] **사람이 확인 (v0.7)**: 바톤 웹 → 🔗 내 AI 연결 → 연결 주소 받기 → Claude 커넥터 "바톤" 주소를 그 주소로 바꾸기(삭제 후 다시 추가) → 새 대화에서 `!바톤받기 {링크}`로 기존 카드를 한 번 받아 두기(예전 카드는 목록에 없음) → `!바톤이어받기` → 번호로 고르기 → 작업 → `!바톤카드추가`(링크 없이). 김가윤도 본인 계정으로 같은 과정 (구글 OAuth 테스트 사용자 등록 또는 앱 게시 필요)
- [ ] **사람이 Claude에서 확인 (v0.6 배포 후)**: 바톤 커넥터 켠 대화에서 `!바톤카드만들기` → 미리보기 → "응" → 링크 / 다른 대화에서 `!바톤받기 {링크}`로 앞사람 진행 요약이 AI 의견 없이 나오는지 / 그 링크를 브라우저에 열어 둔 채 다른 대화에서 `!바톤카드추가 {링크}` → 화면에 "🏃 이어 달리기 1번 주자"가 새로고침 없이 뜨는지. (커넥터가 도구 목록을 캐시하면 커넥터를 껐다 켜기)
- [ ] **사람이 확인**: `docs/LOGIN.md` 8 확인 목록 — 구글로 로그인 → 이름 표시, 로그인 상태로 카드 만들기 → 📂 내 카드, 다른 기기 같은 목록, 로그아웃, 비로그인 기능 그대로
- [ ] 사람이 브라우저로 확인: 시험 카드 https://main.d2byt69swcwe5a.amplifyapp.com/?id=2UvQdc5pDz 를 열어 🤖 Claude 메시지가 보이는지, 그리고 카드를 열어 둔 채 Claude 앱에서 "채팅방에 남겨줘" → 새로고침 없이 뜨는지
- [ ] `docs/IMPROVEMENTS.md` 2장에 11/30 사용자 피드백 채우기, 팀 Notion에 Sprint 2 Planning 작성
- [ ] (여유 시) 개선안 5번: 채팅에서 MCP(AI) 메시지 🤖 구분 표시
- [x] **토스 느낌 리디자인 → 실제 사이트 적용 (12-05)**: 디자인 캔버스 "바톤 프론트엔드 리디자인" https://claude.ai/artifact/1E1c4gqbY2ySYnKskjz6ap (휴대폰 4 + 데스크톱 3화면) 중 데스크톱 기준을 `frontend/`에 적용. Gothic A1(Google Fonts), 회색 바탕 #F2F4F6 + 흰 둥근 패널, 바톤 주황 #D9480F 하나, 이모지 제거, 위 메뉴(만들기·내 카드·AI 연결, 현재 화면 표시), 카드 보기 = 왼쪽 "바톤과 함께 넘겨받은 말"(최근 주자 메모, 없으면 출발 메모) + "지금까지 달린 기록" 타임라인(출발·N번 주자·다음 주자), 오른쪽 이어서 달리기 버튼·팀 채팅. 기존 요소 ID·기능 그대로(JS는 `showHandoff`, 이어 달리기 그리기, 메뉴 표시만 수정). 시험 18개 통과, Playwright로 데스크톱·390px 휴대폰 화면, 카드 만들기 → 이어 달리기 → 채팅 확인. 캔버스의 3단계 만들기·입력 미리보기·알림·안 읽은 개수는 아직 미구현
- [ ] **UI 디자인 시안 고르기 (12-05)**: Claude 디자인 캔버스 "바톤 UI 디자인 시안 2종" https://claude.ai/artifact/SznR2CRGK83T93LzFJhwq1 — A 트랙(어둡고 힘찬 육상 트랙, 주자 타임라인)·B 노트(밝고 차분한 문서형, 왼쪽 흐름 목차). 각각 카드 보기·내 바톤 화면. → 사용자 피드백으로 **C 트랙 노트**(B의 밝은 스터디 노트 + A의 육상 트랙 요소, AI 느낌 덜어냄: 파랑·알약 버튼·이모지·둥근 카드·색 칠한 강조 상자 제거, 종이색·먹색·트랙 붉은색 #B8432B, 명조 제목·IBM Plex Sans KR 본문·Plex Mono 기록 숫자, 구간 번호·바톤 교대·레인 기록지 표) 추가. 확정되면 `frontend/`에 적용·배포 (시안의 김가윤 1번 주자 내용은 [예시])

### ⏳ 15주차 발표 준비 (슬라이드 없이 — 시연 5분·기여·성찰 3분·질문 1분·평가 1분, 대본 `docs/DEMO.md`·팀 Notion "발표 순서"에 반영 12-13)
- [ ] 팀 Notion "발표 순서"에 단톡방 사례 캡처(이름 가린 것) 직접 붙여넣기 — 에이전트 환경에서 Notion 파일 업로드 주소가 막혀 못 올림 (사례는 공개 리포에 올리지 않음)
- [ ] `docs/DEMO.md` 대본으로 두 사람이 서로 다른 기기로 리허설 2번 (시간 재기), 성공 장면 화면 녹화 백업
- [ ] 둘 다 Claude 커넥터를 개인 연결 주소로 연결해 `!바톤이어받기` 확인 (가윤 계정 로그인 포함)
- [ ] 이어 달리기가 2~3개 붙은 백업 카드 준비

### ⏳ Sprint 1에서 넘어온 일 (상태 확인 필요)
- [ ] D 체크리스트 사람 확인: **두 사람이 서로 다른 기기로 동시에 접속해 실시간 채팅** ("지금 2명 접속 중" 화면 스크린샷 남기기)
- [ ] 팀 Notion: 각자 작업 가능 시간, 3. 역할과 작업 계획 표의 담당자 채우기
- [ ] 슬랙 `#1-수업중소통` 팀 등록 — 사람이 직접 (에이전트가 대신 올리지 말 것)
- [ ] 제출 채널·형식 공지 확인 (`#5-과제제출`)
- [ ] 노션: 구버전 사본 정리 여부 결정
- [ ] 리전 확인: 수업 안내는 서울이었으나 시드니로 배포함 → 문제 되는지 교수님께 확인
- [ ] (선택) 점검용 테스트 카드 2개 정리 여부 결정

### ⏭️ 미룬 일
- **MCP 쓰기 권한 개선 (다음에)**: 1단계 편집 키(create_card가 키 발급, 해시만 저장, add_entry는 키 필요) + 항목 삭제 + API Gateway 스로틀링 → 2단계 MCP OAuth(Cognito, 기존 `makeCognitoVerifier` 재사용, Claude 커스텀 커넥터 OAuth 방식 먼저 시험) → 3단계 팀 공간·권한
- Lambda 실행 역할을 자동 생성된 `PowerUserRole`(PowerUserAccess)에서 DynamoDB·ManageConnections만 허용하는 최소 권한 역할로 교체 (정책 초안 `docs/DEPLOY.md` B-2 — v0.6부터 `UpdateItem`·`byOwner` 인덱스 포함, 리전 시드니로 수정함) — 콘솔 IAM JSON 편집기가 자동 입력을 받지 않아 인라인 정책을 못 넣었음 (사용자가 다음에 하기로 함)
- (선택) Lambda 환경 변수 `ALLOW_ORIGIN`을 배포 주소로 좁히기

---

## 5. 구조

```
브라우저 (frontend/ — 빌드 없는 HTML/CSS/JS, Amplify Hosting)
  ├─ HTTPS ─▶ API Gateway HTTP API ─┐   (AI 앱 → POST /mcp 도 여기로)
  └─ WSS  ─▶ API Gateway WebSocket ─┴─▶ Lambda `backend/index.mjs` (1개) ─▶ DynamoDB
                                                                         ├ cards       (pk id)
                                                                         ├ messages    (pk cardId, sk "타임스탬프#난수")
                                                                         ├ connections (pk connectionId, GSI byCard, TTL ttl)
                                                                         └ members     (pk u#{사용자}/k#{키해시}, sk c#{카드}/key) — 내 바톤 목록·연결 키
```

| 경로 | 설명 |
|---|---|
| `frontend/index.html` | 화면 2개: `?id` 없으면 카드 작성, 있으면 카드 보기 + 채팅 |
| `frontend/app.js` | 모든 프론트 로직 (IIFE 하나). 작성/보기/AI 핸드오프/채팅 |
| `frontend/style.css` | 스타일 (CSS 변수 기반, 900px 이하에서 채팅이 카드 아래로) |
| `frontend/config.js` | `LOBSTER_API_URL`, `LOBSTER_WS_URL` — 배포 주소 입력 |
| `frontend/vendor/` | marked@12, DOMPurify@3 (수정 금지, 업데이트 시 교체) |
| `backend/index.mjs` | Lambda 단일 파일. `makeApp({store, send})`로 HTTP·WS 로직, 아래쪽에 DynamoDB/ApiGatewayManagementApi 연결 |
| `local/server.mjs` | AWS 없이 화면+HTTP+WebSocket 재현 (메모리 저장). `makeApp`에 메모리 store 주입 |
| `tests/smoke.test.mjs` | node:test — 로컬 서버를 띄워 API·채팅 검증 |
| `template.yaml` | AWS SAM: 테이블 3, HTTP API, WebSocket API, Lambda, 권한 |
| `docs/API.md` | API 명세 (요청/응답/오류/WS 메시지/데이터 모델/환경 변수) |
| `docs/DEPLOY.md` | 배포 절차(SAM·콘솔·Amplify)와 제출 전 체크리스트, 맨 위에 Sprint 2 업데이트 절차 |
| `amplify.yml` | Amplify 빌드 설정: 시험 → 서버(Lambda) 배포 → 화면 배포 |
| `scripts/deploy-lambda.sh` | Amplify 빌드 안에서 Lambda 코드 교체(바뀐 경우만) + 배포본 확인 |
| `.github/workflows/deploy-lambda.yml` | GitHub Actions 자동 시험 (배포는 안 함) |
| `docs/CICD.md` | 서버 자동 배포 구조·서비스 역할 설정 기록·자주 막히는 곳 |
| `docs/LOGIN.md` | 구글 로그인(Cognito + Google) 콘솔 설정 절차·확인 목록·자주 막히는 곳 |
| `docs/IMPROVEMENTS.md` | Sprint 2 개선안 (문제 → 개선 → 우선순위·상태, 완료 기준, 발표용 전후 비교) |

---

## 6. 개발 명령

```bash
npm install        # 로컬 서버용 ws 설치 (Node.js 20 이상, Lambda는 24.x)
npm run dev        # http://localhost:3000 — 화면 + API + 실시간 채팅 (메모리 저장)
npm test           # 자동 시험 (포트 3999 사용)
sam build && sam deploy   # 백엔드 배포 (docs/DEPLOY.md)
# 평소 배포: main에 push하면 Amplify 빌드가 화면과 Lambda 코드를 함께 교체 (docs/CICD.md)
#   → backend/index.mjs를 고치면 SERVER_VERSION도 올릴 것 (배포 확인 단계가 이 값으로 새 코드 반영을 확인)
```

로컬에서 실시간 채팅 확인: 브라우저 창 두 개(하나는 시크릿)로 같은 카드 링크를 열고 각각 다른 이름으로 입장.

---

## 7. 코드 규칙 (지켜 온 결정들)

- **사용자에게 보이는 문구는 모두 한국어**, 친근한 존댓말("~해 주세요", "~했어요"). 오류는 `{ error: "문장" }`으로 서버가 만들고 프론트는 그대로 보여 준다.
- **백엔드는 `backend/index.mjs` 한 파일 유지** — 콘솔에서 Lambda 코드 편집기에 그대로 붙여넣어 배포할 수 있게 하려는 의도. 외부 npm 패키지 의존 금지(AWS SDK v3는 Lambda 런타임 내장). 파일이 너무 커지면 그때 SAM 배포 전제로 나눌 것.
- 로직은 `makeApp({ store, send })`에 두고 저장소·전송은 주입 → 로컬 서버와 테스트가 같은 코드를 탄다. **새 저장 기능을 넣으면 `getAwsApp()`의 DynamoDB store와 `local/server.mjs`의 메모리 store를 둘 다 구현**할 것.
- **프론트는 빌드 도구 없음**(바닐라 JS). 프레임워크를 도입하려면 Amplify 빌드 설정·DEPLOY.md를 함께 바꿀 것.
- 사용자 입력은 **`textContent`로만** 넣는다. 마크다운은 반드시 `DOMPurify.sanitize(marked.parse(...))`.
- `localStorage`/`sessionStorage`는 막혀 있을 수 있으니 항상 try/catch (`storage` 헬퍼 사용).
- 한글 입력 중 Enter는 `isComposing`/`keyCode 229` 확인 후 처리.
- API를 바꾸면 **같은 커밋에서 `docs/API.md`와 `tests/smoke.test.mjs`도 갱신**. 화면 흐름을 바꾸면 Playwright 등으로 두 브라우저 시나리오를 직접 확인.
- 비밀값(AWS 키, 토큰, 비밀번호)은 코드·Git·Notion·채팅 어디에도 쓰지 않는다. `config.js`의 API 주소는 공개 값이라 커밋해도 됨.
- 커밋 메시지는 한국어 OK. 작은 단위로 커밋하고 `main`에 push(2인 팀). 큰 변경은 브랜치 + PR 권장.

## 8. 에이전트 행동 규칙

- 슬랙·카톡·이메일 등 **사람 이름으로 메시지를 보내는 일은 하지 않는다** (팀 등록도 본인이 직접 하기로 함).
- AWS에서 **비용이 생길 수 있는 리소스 생성, 유료 전환, 결제 설정**은 사람 확인 후에만.
- AWS 로그인·MFA·결제 정보 입력은 사람이 한다.
- 노션·문서·커밋·코드에는 **프로젝트에 관한 내용만** 적는다. 팀원의 사적인 정보나 개인적인 이야기는 대화에 나오더라도 기록하지 않는다 (사용자 요청, 11-25).
- 작업이 끝나면 이 문서의 "4. 현재 상태"와 "10. 백로그"를 갱신한다. **할 일이 새로 생기거나, 끝나거나, 미뤄질 때마다** "4. 현재 상태"의 완료·남은 일·미룬 일 목록에 바로 반영하고 커밋한다 (사용자 요청, 11-25).
- 노션 커넥터(MCP)는 한 번에 한 워크스페이스만 연결된다. 팀 기록은 **"랍스터" 워크스페이스**에 있으니 그쪽으로 연결해서 쓸 것.

---

## 9. 알려진 한계 / 기술 부채
| 항목 | 영향 | 해결 방향 |
|---|---|---|
| 로그인은 선택 — 링크 아는 사람은 여전히 카드·채팅 열람/작성 가능 | 민감 정보 노출 위험 | 팀 공간(초대 코드) + 로그인 사용자만 열람 옵션 |
| 로그인 전에 만든 카드·MCP로 만든 카드는 "내 카드"에 안 나옴 | 예전 카드 찾기 어려움 | (선택) 카드 주인 연결 기능 |
| 채팅 이름·`clientId`는 클라이언트가 정함 (사칭 가능) | 장난 가능 | 로그인 도입 시 서버가 사용자 식별 |
| 요청 횟수 제한 없음 | 스팸·비용 | API Gateway 스로틀링 설정, 메시지 속도 제한 |
| 채팅 기록 최근 100개만, 페이지 넘김 없음 | 오래된 대화 안 보임 | `?before=sk` 페이지네이션 |
| 카드 수정·삭제 없음 (이어 달리기 항목 삭제도 없음) | 오타 수정 불가 | 작성자 토큰 기반 수정/삭제 |
| "ChatGPT/Claude로 열기"의 `?q=` 자동 입력은 공식 기능 아님 | 내용이 안 채워질 수 있음 | 복사 버튼 + 안내 문구로 대응 중. 6,000자 초과 시 자동 복사 후 빈 채팅 열기 |
| `presence.online`은 연결(탭) 수 | 한 사람이 2로 보일 수 있음 | 사용자 단위 집계 |
| `config.js` 수동 수정 | 배포 실수 | Amplify 환경 변수 → 빌드 시 주입 |
| 개인 연결 주소가 URL에 키를 담음 | 주소가 새면 그 사람 이름으로 카드 작성 가능 | 재발급으로 즉시 막기. Sprint 3에 MCP OAuth로 교체 검토 |
| 내 바톤 목록은 v0.7 이후 활동만 기록 | 예전 카드는 목록에 없음 | `!바톤받기 {링크}`로 한 번 받으면 추가됨 |
| 카드 목록이 없어 오류 후 "만들어졌는지" 확인 불가 | 중복 카드 | MCP `create_card`는 내용 기반 ID로 중복 방지(v0.4.1). 웹 화면의 작성 버튼은 아직 재시도 시 중복 가능 |

---

## 10. 백로그 (우선순위 순) — Sprint Planning 때 여기서 고르기

### Sprint 1 (지금) — 남은 일은 4번 참고

### Sprint 2 (13→14주차) — 확정 범위: **MCP 첫 버전 + 버그 수정** (12-02 사용자 결정). 상세는 `docs/IMPROVEMENTS.md`
아래는 원래 후보 목록 (팀 공간 등은 Sprint 3로)
1. **팀 공간**: 팀(방) 만들기 → 초대 링크/코드 → 팀 카드 목록·검색. 테이블 `teams`, 카드에 `teamId`
2. **플랫폼 안에서 AI에게 이어서 질문 (Amazon Bedrock)**: `POST /cards/{id}/ask` → 카드 맥락(프롬프트·답변·메모·최근 채팅) + 질문을 Bedrock(예: Claude 계열)에 전달 → 답을 채팅방에 `type: "ai"` 메시지로 브로드캐스트. 먼저 계정·리전·모델 이용 가능 여부와 비용 확인, 실패 시 "AI용 복사"로 대체
3. 채팅에서 카드 내용 인용/답글(스레드)
4. 카드 수정·삭제(작성자 전용 편집 토큰)
5. 사용자 피드백(11/30) 반영 항목

### Sprint 3 후보 (14→15주차): "각자의 AI가 팀 맥락을 직접 읽기"
1. **MCP 확장**: 첫 버전(`get_card`, `get_messages`, `post_message`, `create_card`)과 `add_entry`(이어 달리기, v0.6)는 Sprint 2에 완료. 팀 공간이 생기면 `list_cards(teamId)`, `search_cards(query)` 추가, Claude/Kiro 연결 시연
2. 팀 권한 (구글 로그인은 Sprint 2에 코드 완료, 12-02)
3. 발표 준비: 처음 온 사용자가 핵심 과정을 끝까지 완료하는지 사용자 시험, 변경 전후 비교, 남은 한계 정리
4. 그 외: AI 답변 요약(Bedrock), 프롬프트 템플릿 저장소, 파일 첨부(S3), 반응(이모지), 알림

---

## 11. 결정 기록
| 날짜 | 결정 | 이유 |
|---|---|---|
| 11-25 | 주제: AI 대화 공유 플랫폼 | 팀플에서 AI 답변 복붙 문제를 직접 겪음 |
| 11-25 | 1주차는 버튼 방식(AI용 복사/외부 AI 열기), 최종은 MCP 또는 AI API | 4일 안에 작동 버전 + 장기 목표는 높게 |
| 11-25 | 로그인은 Sprint 1에서 제외, 링크 공유 방식 | 일정 |
| 11-25 | 실시간 팀 채팅을 Sprint 1에 포함 (API Gateway WebSocket) | 팀원끼리 맥락 위에서 바로 이야기하는 경험이 핵심 |
| 11-25 | Lambda 1개·단일 파일, 프론트 빌드 없음 | 콘솔 배포 쉬움, 2인 4일 일정 |
| 11-25 | 런타임 Node.js 24.x | Lambda Node 20 지원 종료(2026-04) |
| 11-25 | GitHub 리포 `lobster` 공개 | 사용자 선택 |
| 11-25 | 리전을 서울 → **시드니 `ap-southeast-2`** 로 변경 | AWS 무료 플랜 프로젝트가 시드니에 할당되고 다른 리전은 플랜 업그레이드가 필요. 유료 전환 금지 규칙 때문에 시드니 사용 |
| 11-25 | 배포는 콘솔(B) + Amplify GitHub 연결 | 사용자 지시 |
| 11-25 | 서비스 이름 **바톤** (팀명은 랍스터 유지) | "AI 대화를 바톤처럼 넘겨 이어 달리기" 비유. AWS 리소스·리포 이름은 그대로 |
| 12-02 | Sprint 2 범위: MCP 첫 버전 + 버그 수정 (팀 공간은 미룸) | 팀 공간은 화면·DB·콘솔 작업이 커서 5일에 빠듯. MCP는 기존 Lambda에 경로 하나 추가로 가능 |
| 12-02 | MCP는 SDK 없이 JSON-RPC 직접 구현, 상태 없음 + JSON 응답 | Lambda 외부 패키지 금지 규칙, 세션 저장 불필요 |
| 12-02 | MCP에 카드 목록·검색 도구는 넣지 않음 | 로그인이 없어 목록을 열면 모든 카드가 노출됨 → 팀 공간 이후 |
| 12-02 | 구글 로그인을 Sprint 2에 앞당겨 도입 (Cognito + Google, 로그인은 선택) | 사용자 요청: 내가 만든 카드를 다시 보기. 로그인 없이 쓰던 흐름·MCP는 유지 |
| 12-02 | 로그인 라이브러리 없이 PKCE·JWT 검증 직접 구현 | 프론트 빌드 없음·Lambda 외부 패키지 금지 규칙 유지 |
| 12-04 | 서버 자동 배포: GitHub Actions + OIDC (액세스 키 없음), 역할은 `lobster-api` 코드 교체만·main 브랜치만 | 콘솔 zip 업로드 수작업 제거, 키 유출 위험 없음. 환경 변수·경로·테이블 변경은 계속 콘솔 |
| 12-05 | 서버 자동 배포를 **Amplify 빌드 + 서비스 역할**로 변경 (GitHub Actions는 시험만) | 무료 플랜이 IAM OIDC 공급자를 막음(플랜 업그레이드 필요). 액세스 키 방식은 유출 위험이라 제외. 역할 권한은 lobster-api 코드 교체·조회만 |
| 12-05 | 내 바톤 목록은 **개인 연결 주소**(`/mcp?key=…`, 웹에서 구글 로그인 후 발급)로 사용자 식별, 테이블 `lobster-members` | 커넥터에 로그인이 없어 목록을 열면 모든 카드가 노출됨. MCP OAuth는 하루 이상 걸려 Sprint 3로. 키는 해시만 저장·재발급으로 막기 |
| 12-04 | MCP 이어 달리기는 별도 테이블 없이 카드 항목 안 `entries` 배열로 저장, "!" 명령어는 서버 파싱이 아니라 MCP instructions 규칙으로 | 콘솔 작업 없이 Lambda 코드 교체만으로 배포 가능. 카드 하나 = 한 번 읽기로 전체 맥락. 400KB 제한은 30개·350KB 상한으로 대응 |
