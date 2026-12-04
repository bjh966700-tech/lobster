# 서버 자동 배포 설정 (GitHub Actions + OIDC)

> 목표: `main`에 `backend/` 변경이 push되면 **Lambda `lobster-api`도 자동으로** 새 코드로 바뀌게 하기
> (화면은 이미 Amplify가 자동 배포 중)
> 워크플로: [`.github/workflows/deploy-lambda.yml`](../.github/workflows/deploy-lambda.yml)

## 어떻게 동작하나

```
main에 push (backend/ 변경)
  → GitHub Actions: npm test (실패하면 여기서 멈춤, 배포 안 함)
  → GitHub가 "이 실행은 bjh966700-tech/lobster의 main 브랜치"라는 OIDC 토큰 발급
  → AWS가 토큰을 확인하고 배포 전용 IAM 역할을 15분~1시간 빌려 줌 (액세스 키 없음)
  → backend/index.mjs를 zip → lambda update-function-code
  → 배포본 확인: MCP 서버 버전이 코드의 SERVER_VERSION과 같은지, GET /cards/nope 가 404인지
```

- **AWS 액세스 키를 만들지 않습니다.** GitHub에 저장되는 비밀값도 없습니다.
- 배포 역할이 할 수 있는 일은 **`lobster-api` 함수 코드 교체·조회뿐**입니다. 테이블·API·다른 함수는 못 건드립니다.
- `main` 브랜치에서 돈 실행만 역할을 빌릴 수 있습니다. 포크나 다른 브랜치, PR에서는 안 됩니다.
- 비용: IAM·OIDC는 무료, 공개 리포의 GitHub Actions는 무료.
- 자동 배포는 **코드만** 바꿉니다. 환경 변수, 제한 시간, 새 API 경로, 새 테이블·인덱스는 지금처럼 콘솔에서 바꿔야 합니다 (그런 변경이 있으면 문서에 따로 적어 둠).

---

## 사람이 할 일 (AWS 콘솔 10분 + GitHub 1분)

AWS 콘솔에 로그인한 뒤 진행하세요. IAM은 리전 구분이 없는 서비스예요.

### 1. GitHub를 "신뢰하는 로그인 공급자"로 등록 (계정당 한 번)

IAM → 왼쪽 **자격 증명 공급자(Identity providers)** → **공급자 추가**
- 공급자 유형: **OpenID Connect**
- 공급자 URL: `https://token.actions.githubusercontent.com`
- 대상(Audience): `sts.amazonaws.com`
- **공급자 추가**

목록에 `token.actions.githubusercontent.com`이 이미 있으면 이 단계는 건너뛰세요.

### 2. 배포 전용 역할 만들기

IAM → **역할** → **역할 생성**
1. 신뢰할 수 있는 엔터티 유형: **웹 자격 증명(Web identity)**
   - 자격 증명 공급자: `token.actions.githubusercontent.com`
   - Audience: `sts.amazonaws.com`
   - GitHub 조직: `bjh966700-tech` / GitHub 리포지토리: `lobster` / GitHub 브랜치: `main`
   - 다음
2. 권한 정책: **아무것도 체크하지 않고** 다음 (3번에서 좁은 권한만 붙임)
3. 역할 이름: `github-actions-lobster-deploy` → **역할 생성**

### 3. 역할에 "lobster-api 코드 교체" 권한만 붙이기

방금 만든 `github-actions-lobster-deploy` 역할 → **권한 추가 → 인라인 정책 생성** → **JSON** 탭에 아래를 붙여넣기. `{계정ID}`는 오른쪽 위 계정 메뉴의 12자리 숫자로 바꾸세요.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DeployLobsterApiCodeOnly",
      "Effect": "Allow",
      "Action": [
        "lambda:UpdateFunctionCode",
        "lambda:GetFunction",
        "lambda:GetFunctionConfiguration"
      ],
      "Resource": "arn:aws:lambda:ap-southeast-2:{계정ID}:function:lobster-api"
    }
  ]
}
```

정책 이름은 `deploy-lobster-api`로 하고 생성하세요.

### 4. 신뢰 정책 확인

역할 → **신뢰 관계** 탭이 아래와 같은지 확인하세요. 특히 `sub` 줄이 `main` 브랜치로 묶여 있어야 해요. 다르면 **신뢰 정책 편집**으로 맞추세요.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Federated": "arn:aws:iam::{계정ID}:oidc-provider/token.actions.githubusercontent.com" },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:bjh966700-tech/lobster:ref:refs/heads/main"
        }
      }
    }
  ]
}
```

### 5. GitHub에 역할 주소(ARN) 알려 주기

1. 역할 요약 화면의 **ARN**을 복사하세요. 예: `arn:aws:iam::{계정ID}:role/github-actions-lobster-deploy`
2. GitHub `bjh966700-tech/lobster` → **Settings → Secrets and variables → Actions → Variables 탭 → New repository variable**
   - Name: `AWS_DEPLOY_ROLE_ARN`
   - Value: 복사한 ARN
3. **Variables**에 넣으세요. ARN은 비밀번호가 아니라서 Secrets가 아니어도 돼요. 공개 리포 코드에 계정 ID가 드러나지 않게 하려고 변수로 둔 거예요.

### 6. 첫 실행으로 확인

GitHub → **Actions** 탭 → **서버 자동 배포 (Lambda)** → **Run workflow** (branch `main`)

- 모든 단계가 ✅면 끝이에요. 마지막 단계 로그에 `✅ 배포 확인 완료: MCP 0.x.x, 카드 API 정상`이 찍혀요.
- 이후로는 `backend/`가 바뀐 커밋을 `main`에 push하면 저절로 실행돼요.

---

## 자주 막히는 곳

| 로그에 나오는 오류 | 원인 / 해결 |
|---|---|
| `저장소 변수 AWS_DEPLOY_ROLE_ARN이 없습니다` | 5단계. Secrets가 아니라 **Variables** 탭에 넣었는지 확인 |
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` | 4단계 신뢰 정책의 `sub`(리포·브랜치 철자)와 `aud`, 1단계 공급자 등록 여부 |
| `Could not load credentials` / `id-token` 관련 | 워크플로의 `permissions: id-token: write`가 지워지지 않았는지 |
| `AccessDeniedException ... lambda:UpdateFunctionCode` | 3단계 정책의 계정 ID·리전(`ap-southeast-2`)·함수 이름 |
| `배포본 MCP 버전(…)이 기대(…)와 다릅니다` | 코드는 올라갔지만 응답이 예전 버전. `SERVER_VERSION`을 올렸는지, Lambda 콘솔에 최신 코드가 보이는지 확인 |
| 자동 시험 단계 실패 | 배포하지 않고 멈춘 것이 정상 동작. 로컬에서 `npm test`로 고친 뒤 다시 push |

## 되돌리기

- 잘못 배포됐으면 문제 커밋을 `git revert`하고 push하면 이전 코드로 다시 배포돼요.
- 자동 배포를 멈추려면 GitHub Actions 탭에서 워크플로를 **Disable**하거나, IAM 역할을 삭제하세요. 삭제하면 그 뒤로는 배포 단계가 실패해요.
