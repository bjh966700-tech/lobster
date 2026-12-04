#!/usr/bin/env bash
# 서버(Lambda lobster-api) 자동 배포 — Amplify 빌드 안에서 실행 (amplify.yml)
# - AWS 액세스 키 없이 Amplify 앱의 "서비스 역할" 권한으로 실행됩니다. 설정: docs/CICD.md
# - backend/index.mjs가 배포본과 같으면 건너뜁니다(화면만 바뀐 push).
# - 서비스 역할이 아직 없으면 경고만 남기고 건너뜁니다(화면 배포는 계속).
set -euo pipefail

FN="${LAMBDA_FUNCTION_NAME:-lobster-api}"
REGION="${LAMBDA_REGION:-ap-southeast-2}"
API_URL="${LOBSTER_API_URL:-https://d53kr4pr9d.execute-api.ap-southeast-2.amazonaws.com}"
SRC="backend/index.mjs"
ZIP="$(mktemp -d)/lambda.zip"

log() { echo "[서버 배포] $*"; }

if ! command -v aws >/dev/null 2>&1; then
  log "⚠️ AWS CLI가 없어 Lambda 배포를 건너뜁니다."
  exit 0
fi
if ! aws lambda get-function-configuration --function-name "$FN" --region "$REGION" >/dev/null 2>&1; then
  log "⚠️ Lambda 권한이 없어 배포를 건너뜁니다. Amplify 서비스 역할을 확인해 주세요 (docs/CICD.md)."
  exit 0
fi

# 같은 내용이면 같은 zip이 나오도록 날짜·권한을 고정 (배포본과 비교하기 위해)
if command -v python3 >/dev/null 2>&1; then
  python3 - "$SRC" "$ZIP" <<'PY'
import sys, zipfile
src, out = sys.argv[1], sys.argv[2]
info = zipfile.ZipInfo("index.mjs", date_time=(1980, 1, 1, 0, 0, 0))
info.external_attr = 0o644 << 16
info.compress_type = zipfile.ZIP_DEFLATED
with open(src, "rb") as f, zipfile.ZipFile(out, "w") as z:
    z.writestr(info, f.read())
PY
else
  tmp="$(mktemp -d)"; cp "$SRC" "$tmp/index.mjs"; touch -d "1980-01-01 00:00:00" "$tmp/index.mjs"; chmod 644 "$tmp/index.mjs"
  (cd "$tmp" && zip -X -q "$ZIP" index.mjs)
fi

# Lambda CodeSha256 = zip의 SHA-256을 base64로 (빌드 이미지에 openssl이 없어 python/node로 계산)
if command -v python3 >/dev/null 2>&1; then
  local_sha="$(python3 -c 'import sys,hashlib,base64;print(base64.b64encode(hashlib.sha256(open(sys.argv[1],"rb").read()).digest()).decode())' "$ZIP")"
else
  local_sha="$(node -e 'const c=require("crypto"),f=require("fs");console.log(c.createHash("sha256").update(f.readFileSync(process.argv[1])).digest("base64"))' "$ZIP")"
fi
remote_sha="$(aws lambda get-function-configuration --function-name "$FN" --region "$REGION" --query CodeSha256 --output text)"
if [ "$local_sha" = "$remote_sha" ]; then
  log "✅ 서버 코드 변경 없음 — 배포 건너뜀"
  exit 0
fi

log "서버 코드가 바뀌어 Lambda를 갱신합니다 ($FN, $REGION)"
aws lambda update-function-code --function-name "$FN" --region "$REGION" \
  --zip-file "fileb://$ZIP" --query '{size:CodeSize,modified:LastModified}' --output table
aws lambda wait function-updated-v2 --function-name "$FN" --region "$REGION"

expected="$(sed -n 's/^const SERVER_VERSION = "\(.*\)";$/\1/p' "$SRC")"
got=""
for i in 1 2 3 4 5 6; do
  got="$(curl -s -X POST "$API_URL/mcp" -H 'Content-Type: application/json' \
    -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"amplify-build","version":"1"}}}' \
    | sed -n 's/.*"serverInfo":{[^}]*"version":"\([^"]*\)".*/\1/p')"
  log "확인 $i: 배포본 버전 '$got' (기대 '$expected')"
  [ "$got" = "$expected" ] && break
  sleep 5
done
[ "$got" = "$expected" ] || { log "❌ 배포본 MCP 버전($got)이 기대($expected)와 다릅니다."; exit 1; }
code="$(curl -s -o /dev/null -w '%{http_code}' "$API_URL/cards/nope")"
[ "$code" = "404" ] || { log "❌ GET /cards/nope 가 404가 아니라 $code 입니다."; exit 1; }
log "✅ 서버 배포 완료: MCP $got, 카드 API 정상"
