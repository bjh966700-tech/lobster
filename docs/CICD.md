# 서버 자동 배포 (Amplify 빌드 + 서비스 역할)

> 목표: `main`에 push하면 **화면(Amplify)과 서버(Lambda `lobster-api`)가 함께** 새 코드로 바뀌게 하기.
> 빌드 설정: [`amplify.yml`](../amplify.yml) · 배포 스크립트: [`scripts/deploy-lambda.sh`](../scripts/deploy-lambda.sh)
> **설정 완료 (12-05)** — 아래 1~3은 기록용입니다. 다시 할 필요 없어요.

## 왜 GitHub Actions가 아니라 Amplify 빌드인가

처음에는 GitHub Actions + OIDC로 하려 했지만, **AWS 무료 플랜은 IAM "자격 증명 공급자(OIDC)"를 막아 둡니다**
("고급 기능 활성화" = 플랜 업그레이드가 필요 → 유료 전환 금지 규칙상 하지 않음).
액세스 키를 GitHub에 넣는 방법도 있지만 키 유출 위험 때문에 쓰지 않습니다.

그래서 이미 push마다 돌고 있는 **Amplify 빌드 안에서 Lambda 코드를 교체**합니다.
Amplify 빌드는 앱에 연결된 **서비스 역할**의 권한으로 AWS를 호출하므로 키가 필요 없습니다.

## 어떻게 동작하나

```
main에 push
  → Amplify 빌드 시작 (amplify.yml)
     1. npm ci → npm test          (실패하면 빌드 실패 → 화면·서버 모두 배포 안 됨)
     2. scripts/deploy-lambda.sh
        - backend/index.mjs를 zip (내용이 같으면 zip도 똑같이 나오게 날짜 고정)
        - 배포본 Lambda의 CodeSha256과 같으면 → "변경 없음" 건너뜀 (화면만 바뀐 push)
        - 다르면 → lambda update-function-code → 갱신 완료 대기
        - 배포본 확인: MCP 서버 버전 == 코드의 SERVER_VERSION, GET /cards/nope == 404
          (다르면 빌드 실패로 표시)
     3. frontend/ 배포
```

- **AWS 액세스 키를 만들지 않습니다.** GitHub·Amplify 어디에도 비밀값이 없습니다.
- 서비스 역할이 할 수 있는 일은 **`lobster-api` 함수 코드 교체·조회뿐**입니다.
- GitHub Actions(`.github/workflows/deploy-lambda.yml`)는 **시험만** 돌립니다 (push·PR에 ✅/❌ 표시).
- 비용: IAM 무료, Amplify 빌드 시간은 무료 플랜 크레딧 안(빌드 1회 1~2분).
- 자동 배포는 **코드만** 바꿉니다. 환경 변수·제한 시간·새 API 경로·새 테이블/인덱스는 지금처럼 콘솔에서 바꿔야 합니다.
- **`backend/index.mjs`를 고치면 `SERVER_VERSION`도 올리세요.** 배포 확인 단계가 이 값으로 새 코드가 반영됐는지 봅니다.

---

## 설정 기록 (12-05, 콘솔에서 완료)

### 1. 서비스 역할 만들기

IAM → 역할 → **역할 생성**
- 신뢰할 수 있는 엔터티: **AWS 서비스 → Amplify** (사용 사례 "Amplify - Backend Deployment")
- 권한: 마법사가 `AdministratorAccess-Amplify`를 강제로 붙이므로 일단 만든 뒤 **분리**함 (너무 넓음)
- 이름: **`amplify-lobster-deploy`**
- ARN: `arn:aws:iam::859807492469:role/amplify-lobster-deploy`

### 2. 최소 권한 인라인 정책 `lobster-api-code-deploy`

권한 추가 → 인라인 정책 생성 → **시각적** 편집기 (JSON 편집기는 자동 입력이 안 됨)
- 서비스: Lambda
- 작업: `UpdateFunctionCode`, `GetFunction`, `GetFunctionConfiguration`
- 리소스: 특정 → `arn:aws:lambda:ap-southeast-2:859807492469:function:lobster-api`

결과 정책:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["lambda:UpdateFunctionCode", "lambda:GetFunction", "lambda:GetFunctionConfiguration"],
    "Resource": "arn:aws:lambda:ap-southeast-2:859807492469:function:lobster-api"
  }]
}
```

역할에 남은 정책은 이 인라인 정책 **하나뿐**입니다.

### 3. Amplify 앱에 연결

Amplify(시드니) → 앱 `lobster` → 앱 설정 → **IAM 역할** → 서비스 역할 **편집** → `amplify-lobster-deploy` → 저장

---

## 확인하는 법

- Amplify 콘솔 → `lobster` → `main` → 최신 배포 → **빌드 로그**에서 `[서버 배포]` 줄 확인
  - `✅ 서버 코드 변경 없음 — 배포 건너뜀` : 화면만 바뀐 push
  - `✅ 서버 배포 완료: MCP 0.x.x, 카드 API 정상` : 서버도 갱신됨
  - `⚠️ Lambda 권한이 없어 배포를 건너뜁니다` : 서비스 역할이 빠졌거나 정책이 바뀜 → 위 1~3 확인
- 직접 확인:
  ```bash
  curl -s -X POST https://d53kr4pr9d.execute-api.ap-southeast-2.amazonaws.com/mcp \
    -H 'Content-Type: application/json' \
    -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
  ```

## 자주 막히는 곳

| 증상 | 원인 / 해결 |
|---|---|
| 빌드가 `npm test`에서 실패 | 시험이 깨진 코드 → 로컬에서 `npm test`로 고친 뒤 다시 push. 화면도 이전 버전 그대로 유지됨 |
| `⚠️ Lambda 권한이 없어…` | Amplify 앱의 서비스 역할이 비었거나 인라인 정책 리소스 ARN이 틀림 |
| `❌ 배포본 MCP 버전(…)이 기대(…)와 다릅니다` | 코드는 바꿨는데 `SERVER_VERSION`을 안 올렸다면 버전은 같게 나와 통과함 — 이 오류는 30초 안에 새 코드가 응답하지 않은 경우(콜드 스타트·API Gateway 문제) → Amplify에서 **이 버전 다시 배포** |
| 급하게 손으로 배포해야 할 때 | 예전처럼 Lambda 콘솔 → 코드 → 업로드 → .zip (`docs/DEPLOY.md` ⚡) |
| 나중에 유료 플랜이 되면 | GitHub Actions + OIDC로 옮길 수 있음 (git 기록의 이전 `docs/CICD.md` 참고) |
