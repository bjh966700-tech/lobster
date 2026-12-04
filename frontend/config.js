// 배포된 API Gateway 주소 (끝에 / 없이). 리전: 시드니 ap-southeast-2 (무료 플랜 프로젝트 할당 리전)
// HTTP API 호출 URL
window.LOBSTER_API_URL = "https://d53kr4pr9d.execute-api.ap-southeast-2.amazonaws.com";
// WebSocket API URL
window.LOBSTER_WS_URL = "wss://tau0dq4z3l.execute-api.ap-southeast-2.amazonaws.com/production";
// 구글 로그인 (Amazon Cognito, 사용자 풀 ap-southeast-2_gcLeiKUaS). 공개 값이라 커밋해도 됨.
// 이 블록을 지우면 로그인 버튼이 숨겨지고 나머지 기능은 그대로 동작합니다.
window.LOBSTER_AUTH = {
  domain: "https://ap-southeast-2gcleikuas.auth.ap-southeast-2.amazoncognito.com",
  clientId: "22v7nsa4komfpm17echcu4h4ak",
};
