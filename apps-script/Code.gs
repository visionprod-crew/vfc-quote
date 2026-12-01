/**
 * 비전필름크루 견적 문의 알림 스크립트
 * 구글 폼 「기업 포럼 및 발표회 중계 견적 문의」에 연결된 Apps Script 입니다.
 *
 * - 폼이 제출되면 등록된 기기(관리자 앱)로 푸시 알림을 보냅니다. (Firebase Cloud Messaging)
 * - 관리자 앱이 기기를 등록할 때 쓰는 웹앱(doPost)을 제공합니다.
 *   등록 요청은 "이 폼을 볼 권한이 있는 구글 계정"의 로그인 토큰이 있어야만 받아들입니다.
 *
 * 처음 설정: 웹앱으로 배포한 뒤 배포 주소에 ?setup=1 을 붙여 한 번 열면 제출 트리거가 만들어집니다.
 */

var FORM_ID = '1zRnjpBkyADB8t80ky8BpuN-qeMaihB9PJYXJ4O6X-Tk'; // 기업 행사 (기기 등록 권한 확인에도 사용)
var WEDDING_FORM_ID = '1E9fmEaJftd36rpm9CcT2XLcu876nFqzyfEC3gj5C70Y'; // 시네마틱 웨딩
var NOTIFY_FORMS = [
  { key: 'corporate', id: FORM_ID },
  { key: 'wedding', id: WEDDING_FORM_ID }
];
var FIREBASE_PROJECT_ID = 'vfc-quote';
var ADMIN_URL = 'https://visionprod-crew.github.io/vfc-quote/admin/';
var ICON_URL = 'https://visionprod-crew.github.io/vfc-quote/admin/icons/icon-192.png';
var TOKENS_KEY = 'FCM_TOKENS';

// ---------- 폼 제출 → 푸시 ----------

function onFormSubmitNotify(e) {
  var formId = (e && e.source && e.source.getId) ? e.source.getId() : FORM_ID;
  var key = formId === WEDDING_FORM_ID ? 'wedding' : 'corporate';
  var response = e && e.response ? e.response : FormApp.openById(formId).getResponses().pop();
  var f = pickFields_(response);
  var title, parts = [];
  if (key === 'wedding') {
    title = '새 웨딩 중계 문의 · ' + (f.name || '이름 없음') + (f.role ? ' (' + String(f.role).split('/')[0].trim() + ')' : '');
    if (f.date) parts.push('예식 ' + f.date);
  } else {
    title = '새 기업 중계 문의 · ' + (f.org || '기업명 없음');
    if (f.date) parts.push('행사 ' + f.date);
    if (f.name) parts.push(f.name);
  }
  if (f.option) parts.push(shortOption_(f.option));
  if (f.phone) parts.push(f.phone);
  var body = parts.join(' · ') || '관리자 앱에서 내용을 확인하세요.';
  sendToAll_(title, body, response.getId(), key);
}

function pickFields_(response) {
  var rules = [
    ['role', /구분/], ['org', /기업|단체/], ['name', /성함|이름/], ['phone', /연락처|전화/],
    ['date', /일시|날짜/], ['option', /옵션/]
  ];
  var out = {};
  response.getItemResponses().forEach(function (ir) {
    var t = ir.getItem().getTitle();
    var v = ir.getResponse();
    if (Array.isArray(v)) v = v.join(', ');
    for (var i = 0; i < rules.length; i++) {
      if (!out[rules[i][0]] && rules[i][1].test(t)) { out[rules[i][0]] = String(v); break; }
    }
  });
  return out;
}

function shortOption_(s) {
  return String(s).replace(/중계 스트림/g, '').replace(/\s+/g, ' ').trim();
}

// ---------- FCM 발송 ----------

function sendToAll_(title, body, responseId, formKey) {
  var tokens = getTokens_();
  if (!tokens.length) return { sent: 0, total: 0 };
  var link = ADMIN_URL + (responseId ? '#f=' + (formKey || 'corporate') + '&r=' + encodeURIComponent(responseId) : '');
  var keep = [], sent = 0;
  tokens.forEach(function (t) {
    var res = UrlFetchApp.fetch('https://fcm.googleapis.com/v1/projects/' + FIREBASE_PROJECT_ID + '/messages:send', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
      payload: JSON.stringify({
        message: {
          token: t.token,
          notification: { title: title, body: body },
          data: { link: link, responseId: responseId || '' },
          webpush: {
            headers: { Urgency: 'high' },
            notification: { icon: ICON_URL, badge: ICON_URL, tag: responseId || 'vfc-quote' },
            fcm_options: { link: link }
          }
        }
      })
    });
    var code = res.getResponseCode();
    if (code === 200) { sent++; keep.push(t); }
    else if (code === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(res.getContentText())) {
      // 앱이 삭제되었거나 알림이 꺼진 기기 → 목록에서 제거
    } else {
      keep.push(t);
      console.warn('FCM 발송 실패 ' + code + ': ' + res.getContentText());
    }
  });
  saveTokens_(keep);
  return { sent: sent, total: tokens.length };
}

// ---------- 토큰 저장 ----------

function getTokens_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(TOKENS_KEY) || '[]'); }
  catch (e) { return []; }
}
function saveTokens_(list) {
  PropertiesService.getScriptProperties().setProperty(TOKENS_KEY, JSON.stringify(list.slice(-50)));
}

// ---------- 웹앱: 기기 등록 / 해제 / 테스트 ----------

function doPost(e) {
  try { return handlePost_(e); }
  catch (err) { return json_({ ok: false, error: String((err && err.message) || err) }); }
}

function handlePost_(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'bad_request' }); }
  if (!canReadForm_(req.accessToken)) return json_({ ok: false, error: 'unauthorized' });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var tokens = getTokens_();
    if (req.action === 'register' && req.fcmToken) {
      tokens = tokens.filter(function (t) { return t.token !== req.fcmToken; });
      tokens.push({ token: req.fcmToken, device: String(req.device || '').slice(0, 80), at: new Date().toISOString() });
      saveTokens_(tokens);
      return json_({ ok: true, devices: tokens.length });
    }
    if (req.action === 'unregister' && req.fcmToken) {
      saveTokens_(tokens.filter(function (t) { return t.token !== req.fcmToken; }));
      return json_({ ok: true });
    }
    if (req.action === 'test') {
      var r = sendToAll_('알림 테스트', '견적 문의 알림이 정상적으로 연결되었습니다.', '');
      return json_({ ok: true, sent: r.sent, total: r.total });
    }
    if (req.action === 'status') {
      return json_({ ok: true, devices: tokens.length });
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: false, error: 'unknown_action' });
}

// 관리자 앱이 보낸 구글 로그인 토큰으로 이 폼을 읽을 수 있는지 확인 (= 폼 관리자인지 확인)
function canReadForm_(accessToken) {
  if (!accessToken) return false;
  var res = UrlFetchApp.fetch('https://forms.googleapis.com/v1/forms/' + FORM_ID + '?fields=formId', {
    headers: { Authorization: 'Bearer ' + accessToken },
    muteHttpExceptions: true
  });
  return res.getResponseCode() === 200;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 처음 한 번: 배포 주소?setup=1 로 열면 폼 제출 트리거를 만듭니다. (이미 있으면 그대로 둠)
function doGet(e) {
  if (e && e.parameter && e.parameter.setup) {
    return HtmlService.createHtmlOutput('<meta charset="utf-8"><p style="font:16px sans-serif">' + setup() + '</p>');
  }
  return HtmlService.createHtmlOutput('<meta charset="utf-8"><p style="font:16px sans-serif">비전필름크루 견적 알림 서버가 동작 중입니다.</p>');
}

function setup() {
  var triggers = ScriptApp.getProjectTriggers();
  var made = [];
  NOTIFY_FORMS.forEach(function (f) {
    var exists = triggers.some(function (t) {
      return t.getHandlerFunction() === 'onFormSubmitNotify' && t.getTriggerSourceId() === f.id;
    });
    if (!exists) {
      ScriptApp.newTrigger('onFormSubmitNotify').forForm(FormApp.openById(f.id)).onFormSubmit().create();
      made.push(f.key === 'wedding' ? '웨딩' : '기업 행사');
    }
  });
  return made.length ? '알림 트리거를 만들었습니다: ' + made.join(', ') + '. 이제 새 신청이 들어오면 알림이 발송됩니다.' : '알림 트리거가 이미 모두 설정되어 있습니다.';
}
