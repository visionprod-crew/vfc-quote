/* 비전필름크루 견적 관리 앱 - 푸시 알림 수신용 서비스 워커 */
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBYbjxg89jJN7KM3LrwZ-qiVptkM3tjGMg",
  authDomain: "vfc-quote.firebaseapp.com",
  projectId: "vfc-quote",
  storageBucket: "vfc-quote.firebasestorage.app",
  messagingSenderId: "606603773110",
  appId: "1:606603773110:web:a07ad784dd0ff117fb9217"
});

// notification 이 담긴 메시지는 Firebase가 자동으로 알림을 띄우고,
// 알림을 누르면 fcm_options.link (해당 문의) 로 이동합니다.
firebase.messaging();

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
