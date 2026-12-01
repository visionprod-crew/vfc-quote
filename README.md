# 비전필름크루 견적 문의 (vfc-quote)

구글 폼 「기업 포럼 및 발표회 중계 견적 문의」로 신청을 받고, 들어온 신청을 관리자 페이지에서 확인합니다.

| 용도 | 주소 |
|---|---|
| 신청 링크 (서비스 선택 화면) | https://visionprod-crew.github.io/vfc-quote/ |
| 기업 방송 스트림 상세페이지 | https://visionprod-crew.github.io/vfc-quote/corporate/ |
| 시네마틱 웨딩 중계 상세페이지 | https://visionprod-crew.github.io/vfc-quote/wedding/ |
| 관리자 페이지 | https://visionprod-crew.github.io/vfc-quote/admin/ |
| 관리자 화면 미리보기 (예시 데이터) | https://visionprod-crew.github.io/vfc-quote/admin/?demo |

- 신청 링크에서 서비스를 고르면 상세페이지가 열리고, 상단·하단의 **견적 문의하기** 버튼이 각 구글 폼으로 연결됩니다.
- 관리자 페이지는 기업 / 웨딩 탭으로 나뉘어 각 폼의 응답을 보여 줍니다. (폼 목록: `config.js`의 `FORMS`)
- 웨딩 상세페이지의 사진은 AI로 생성한 연출 이미지입니다. 실제 촬영본이 생기면 `assets/wedding/`의 파일을 교체하세요.
- 관리자 페이지는 **폼을 관리하는 구글 계정으로 로그인해야만** 응답을 불러옵니다. 저장소와 페이지에는 신청 내용이 전혀 저장되지 않으므로 저장소가 공개여도 안전합니다.
- 상태(새 문의/연락함/견적 발송/진행 확정/보류)와 메모는 사용하는 브라우저에만 저장됩니다.

## 처음 한 번만 하는 설정

### 1. GitHub Pages 켜기
저장소 **Settings → Pages → Build and deployment**
- Source: `Deploy from a branch`
- Branch: `main` / `/ (root)` → Save

### 2. 구글 로그인용 클라이언트 ID 만들기 (약 5분)
1. https://console.cloud.google.com 에 calico285@gmail.com 으로 접속
2. 상단 프로젝트 선택 → **새 프로젝트** → 이름 `vfc-quote` → 만들기
3. **API 및 서비스 → 라이브러리** → `Google Forms API` 검색 → **사용**
4. **Google 인증 플랫폼(OAuth 동의 화면)** → 시작하기
   - 앱 이름: `비전필름크루 견적 관리`, 사용자 지원 이메일: calico285@gmail.com
   - 대상: **외부** → 연락처 이메일 입력 → 완료
   - **대상(Audience) → 테스트 사용자 → 사용자 추가**: calico285@gmail.com (관리자 페이지를 볼 계정 모두)
5. **클라이언트 → 클라이언트 만들기**
   - 애플리케이션 유형: **웹 애플리케이션**
   - 승인된 JavaScript 원본: `https://visionprod-crew.github.io`
   - 만들기 → 나오는 **클라이언트 ID** 복사 (`...apps.googleusercontent.com`)
6. 이 저장소의 `config.js`에서 `GOOGLE_CLIENT_ID` 값을 복사한 ID로 바꾸고 저장(커밋)

### 3. 로그인 확인
관리자 페이지에서 **Google 계정으로 로그인** → 계정 선택 →
"Google에서 확인하지 않은 앱" 화면이 나오면 **계속** → 폼 읽기 권한 허용.
(본인만 쓰는 테스트 모드 앱이라 나오는 정상 안내입니다.)

## 휴대폰 앱으로 설치하고 알림 받기
1. 아이폰: **사파리**로 관리자 페이지 열기 → 공유 버튼 → **홈 화면에 추가** (iOS 16.4 이상)
   안드로이드: 크롬 메뉴 → **앱 설치(홈 화면에 추가)**
2. 홈 화면의 **VFC 견적** 앱을 열고 로그인 → 오른쪽 위 **알림 켜기** → 알림 허용
3. 알림 켜짐 버튼 → **테스트 알림 보내기**로 확인

새 신청이 들어오면 `apps-script/Code.gs` (구글 Apps Script 「비전필름크루 견적 알림」)가 Firebase 푸시로 등록된 기기에 알림을 보냅니다.
알림을 누르면 앱이 열리고 해당 문의가 바로 선택됩니다.

## 자주 생기는 문제
- **권한이 없다는 안내**: 폼을 만든 계정(또는 폼 공동 편집자)으로 로그인했는지, 2단계에서 Google Forms API를 켰는지 확인하세요.
- **로그인 창이 안 열림**: 브라우저 팝업 차단을 해제하세요.
- **`redirect_uri_mismatch` 오류**: OAuth 클라이언트의 승인된 리디렉션 URI에 `https://visionprod-crew.github.io/vfc-quote/admin/` 이 있는지 확인하세요.
- 폼 질문 문구를 바꿔도 관리자 페이지는 자동으로 따라갑니다. 다른 폼으로 바꾸려면 `config.js`의 `FORM_ID`만 바꾸면 됩니다.
