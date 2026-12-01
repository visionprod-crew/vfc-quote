// 비전필름크루 견적 신청 설정
// 아래 값들은 모두 공개되어도 되는 식별자입니다. (비밀번호·비밀키 아님)
window.VFC_CONFIG = {
  // 구글 폼 ID: 폼 편집 주소 docs.google.com/forms/d/<여기>/edit 의 <여기> 부분
  FORM_ID: "1zRnjpBkyADB8t80ky8BpuN-qeMaihB9PJYXJ4O6X-Tk",

  // 관리자 페이지에서 섹션별로 보여 줄 신청서 (id = 폼 편집 주소의 ID)
  FORMS: [
    { key: "corporate", label: "기업 방송 스트림", id: "1zRnjpBkyADB8t80ky8BpuN-qeMaihB9PJYXJ4O6X-Tk", eventWord: "행사" },
    { key: "wedding", label: "웨딩 중계 스트림", id: "1E9fmEaJftd36rpm9CcT2XLcu876nFqzyfEC3gj5C70Y", eventWord: "예식" },
    { key: "worship", label: "예배 중계 스트림", id: "1zx324MDB2OpZ5vCafkJplJxVyf_rQhS4MJGuuBUADAE", eventWord: "예배" }
  ],

  // 구글 로그인 (구글 클라우드 vfc-quote 프로젝트의 OAuth 웹 클라이언트)
  GOOGLE_CLIENT_ID: "606603773110-r7ivk3dclmaejdfrmj1lqbb7bb794di7.apps.googleusercontent.com",

  // 푸시 알림 (Firebase vfc-quote 프로젝트)
  FIREBASE: {
    apiKey: "AIzaSyBYbjxg89jJN7KM3LrwZ-qiVptkM3tjGMg",
    authDomain: "vfc-quote.firebaseapp.com",
    projectId: "vfc-quote",
    storageBucket: "vfc-quote.firebasestorage.app",
    messagingSenderId: "606603773110",
    appId: "1:606603773110:web:a07ad784dd0ff117fb9217"
  },
  VAPID_KEY: "BL3RxvDl_2PnhTGIeVbHyWXy4bghQBFZvgJnXLd-aH40tUU-mHW-8U_JeJb4kCjGChLI26s77Wy-Efz_-hPTih4",

  // 알림 기기 등록 서버 (Apps Script 웹앱 「비전필름크루 견적 알림」)
  NOTIFY_ENDPOINT: "https://script.google.com/macros/s/AKfycbxIlP6VU6oQkLgjCnxfEt5OKnLVkRe0cFLi0N0hJJcNV47GR2eyhh7Fzf_H101SEjsBng/exec"
};
