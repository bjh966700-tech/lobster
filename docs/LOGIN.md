# 구글 로그인 설정 가이드 (Amazon Cognito + Google)

> 목표: "구글로 로그인" → 로그인한 상태에서 만든 카드를 **📂 내 카드**에서 어느 기기에서든 다시 보기
> 코드는 이미 들어가 있습니다(v0.5). 아래 콘솔 설정이 끝나고 `frontend/config.js`에 값 2개를 넣으면 켜집니다.
> 설정 전에는 로그인 버튼이 숨겨져 있고 기존 기능은 그대로 동작합니다.

- 리전: **시드니 `ap-southeast-2`** (다른 AWS 리소스와 같게)
- 비용: Cognito는 월 활성 사용자 1만 명까지 무료, Google OAuth는 무료 → 0원 예상. 시작 전 Billing에서 Free plan 확인
- GCP(Google Cloud)는 **구글 로그인 허가증(OAuth 클라이언트) 발급에만** 사용 — 수업 규칙상 보완적 사용이므로 팀 Notion에 역할·이유·무료 조건 기록
- **구글 "클라이언트 보안 비밀번호(secret)"는 Cognito 화면에만 붙여넣고, 채팅·Git·Notion 어디에도 적지 마세요.** (Cognito 도메인과 앱 클라이언트 ID는 공개 값이라 괜찮음)

```
[구글로 로그인] → Cognito 관리형 로그인 → Google 로그인 → Cognito → 바톤 화면(?code=…)
→ 브라우저가 코드로 ID 토큰 받기(PKCE) → API 호출 시 Authorization: Bearer {ID 토큰}
→ Lambda가 토큰 서명 검증 → 카드에 ownerId 저장 / GET /me/cards
```

---

## 1. Cognito 사용자 풀 만들기 (먼저 — 도메인 주소가 구글 설정에 필요)

1. AWS 콘솔(시드니) → **Cognito** → **사용자 풀 생성**
2. 애플리케이션 유형: **단일 페이지 애플리케이션(SPA)**, 이름: `baton-web`
3. 로그인 식별자: **이메일**
4. 반환 URL: `https://main.d2byt69swcwe5a.amplifyapp.com/` (끝의 `/`까지 정확히)
5. 생성 후 메모 (모두 공개 값):
   - **사용자 풀 ID**: `ap-southeast-2_XXXXXXXXX`
   - **앱 클라이언트 ID**: 영문·숫자 26자 정도
   - **도메인**: 사용자 풀 → 브랜딩(또는 앱 통합) → 도메인 → `https://ap-southeast-2xxxx.auth.ap-southeast-2.amazoncognito.com` 같은 주소

## 2. Google Cloud에서 OAuth 클라이언트 만들기

1. https://console.cloud.google.com → 상단 프로젝트 선택 → **새 프로젝트** `baton`
2. **API 및 서비스 → OAuth 동의 화면**(또는 "Google 인증 플랫폼") → 시작하기
   - 앱 이름 `바톤`, 사용자 지원 이메일: 본인 Gmail
   - 대상: **외부**
   - 연락처 이메일: 본인 Gmail → 동의 → 만들기
3. **대상(Audience)** → 테스트 사용자에 본인·김가윤 Gmail 추가
   - 테스트 상태에서는 **등록한 사람만** 로그인 가능. 월요일 사용자 시험처럼 아무나 써야 할 때는 **"앱 게시"** (openid·email·profile만 쓰므로 별도 심사 없음)
4. **클라이언트(사용자 인증 정보) → OAuth 클라이언트 ID 만들기**
   - 유형: **웹 애플리케이션**, 이름 `baton-cognito`
   - 승인된 JavaScript 원본: 1-5의 Cognito 도메인 (예 `https://ap-southeast-2xxxx.auth.ap-southeast-2.amazoncognito.com`)
   - 승인된 리디렉션 URI: **Cognito 도메인 + `/oauth2/idpresponse`**
5. 나오는 **클라이언트 ID**와 **클라이언트 보안 비밀번호**를 다음 단계에 바로 붙여넣기 (비밀번호는 어디에도 저장·공유하지 않기)

## 3. Cognito에 Google 연결

1. 사용자 풀 → **소셜 및 외부 공급자 → 자격 증명 공급자 추가 → Google**
   - 클라이언트 ID / 클라이언트 보안 비밀번호: 2-5 값
   - 권한 부여 범위: `openid email profile`
   - 속성 매핑: Google `email` → `email`, `name` → `name`, `email_verified` → `email_verified`
2. 사용자 풀 → **앱 클라이언트 → `baton-web` → 로그인 페이지(관리형 로그인) 편집**
   - ID 공급자: **Google** 체크 (Cognito 사용자 풀은 체크 해제해도 됨)
   - 허용된 콜백 URL: `https://main.d2byt69swcwe5a.amplifyapp.com/`, `http://localhost:3000/`
   - 허용된 로그아웃 URL: 위와 같은 두 개
   - OAuth 2.0 권한 부여 유형: **인증 코드 부여**
   - OpenID Connect 범위: **openid, email, profile**
3. 관리형 로그인 스타일이 없다고 나오면 **브랜딩 → 관리형 로그인 → 스타일 생성**(기본값)으로 하나 만들기

## 4. DynamoDB: "내 카드" 인덱스

DynamoDB → `lobster-cards` → **인덱스** 탭 → **글로벌 보조 인덱스 생성**
- 파티션 키 `ownerId` (문자열), 정렬 키 `createdAt` (문자열)
- 인덱스 이름 **`byOwner`**, 프로젝션 **전체**
- 생성 완료(활성)까지 몇 분 걸림

## 5. Lambda

Lambda → `lobster-api`
1. 코드 탭: GitHub `main`의 `backend/index.mjs`로 교체 → **Deploy**
2. 구성 → 환경 변수에 추가
   - `COGNITO_ISSUER` = `https://cognito-idp.ap-southeast-2.amazonaws.com/{사용자 풀 ID}`
   - `COGNITO_CLIENT_ID` = `{앱 클라이언트 ID}`
3. 구성 → 일반 구성: 제한 시간 **10초**, 메모리 **256MB** (아직 안 했다면)

## 6. API Gateway (`lobster-http`)

1. Routes → Create → `GET` `/me/cards` → 기존 `lobster-api` 통합 연결
2. **CORS** → Access-Control-Allow-Headers에 **`authorization`** 추가 (기존 `content-type` 유지) → 저장

## 7. 화면 설정 (`frontend/config.js`)

```js
window.LOBSTER_AUTH = {
  domain: "https://ap-southeast-2xxxx.auth.ap-southeast-2.amazoncognito.com",
  clientId: "앱 클라이언트 ID",
};
```
커밋·push하면 Amplify가 자동 배포 → 화면 오른쪽 위에 **구글로 로그인** 버튼이 생김. (에이전트에게 도메인과 클라이언트 ID만 알려주면 대신 넣어 줌)

## 8. 확인

- [ ] 구글로 로그인 → 오른쪽 위에 이름 표시
- [ ] 로그인 상태로 카드 만들기 → "내 카드에도 저장됐어요"
- [ ] 📂 내 카드에 방금 카드가 최신순으로 보임
- [ ] **다른 기기**에서 같은 구글 계정으로 로그인 → 같은 목록
- [ ] 로그아웃 → 로그인 버튼으로 돌아옴, 내 카드 페이지는 로그인 안내
- [ ] 로그인 안 한 상태에서도 카드 만들기·보기·채팅·MCP가 그대로 동작

### 자주 막히는 곳
| 증상 | 원인 / 해결 |
|---|---|
| 구글 화면에 `redirect_uri_mismatch` | 2-4의 리디렉션 URI가 `{Cognito 도메인}/oauth2/idpresponse`와 정확히 같은지 |
| Cognito 화면에 `redirect_mismatch` | 3-2의 콜백 URL이 `https://main.d2byt69swcwe5a.amplifyapp.com/`(끝 `/` 포함)와 같은지 |
| 구글에서 "액세스 차단됨" | 동의 화면이 테스트 상태인데 테스트 사용자에 없는 계정 → 추가하거나 앱 게시 |
| 로그인은 되는데 카드 만들 때 "로그인이 만료됐어요" | Lambda 환경 변수 `COGNITO_ISSUER`(풀 ID 포함)·`COGNITO_CLIENT_ID` 오타 |
| 브라우저 콘솔에 CORS 오류 (`authorization`) | 6-2의 CORS 헤더 추가 |
| 내 카드가 비어 있음 | 로그인 **전에** 만든 카드는 안 나옴 / `byOwner` 인덱스 이름·키 확인 |
