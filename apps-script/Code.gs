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
var WORSHIP_FORM_ID = PropertiesService.getScriptProperties().getProperty('WORSHIP_FORM_ID') || ''; // 예배 중계 (createWorshipForm 실행 시 저장)
var NOTIFY_FORMS = [
  { key: 'corporate', id: FORM_ID },
  { key: 'wedding', id: WEDDING_FORM_ID }
].concat(WORSHIP_FORM_ID ? [{ key: 'worship', id: WORSHIP_FORM_ID }] : []);
var FIREBASE_PROJECT_ID = 'vfc-quote';
var ADMIN_URL = 'https://visionprod-crew.github.io/vfc-quote/admin/';
var ICON_URL = 'https://visionprod-crew.github.io/vfc-quote/admin/icons/icon-192.png';
var TOKENS_KEY = 'FCM_TOKENS';

// ---------- 폼 제출 → 푸시 ----------

function onFormSubmitNotify(e) {
  var formId = (e && e.source && e.source.getId) ? e.source.getId() : FORM_ID;
  var key = formId === WEDDING_FORM_ID ? 'wedding' : (WORSHIP_FORM_ID && formId === WORSHIP_FORM_ID ? 'worship' : 'corporate');
  var response = e && e.response ? e.response : FormApp.openById(formId).getResponses().pop();
  var f = pickFields_(response);
  var title, parts = [];
  if (key === 'wedding') {
    title = '새 웨딩 중계 문의 · ' + (f.name || '이름 없음') + (f.role ? ' (' + String(f.role).split('/')[0].trim() + ')' : '');
    if (f.date) parts.push('예식 ' + f.date);
  } else if (key === 'worship') {
    title = '새 예배 중계 문의 · ' + (f.org || '교회명 없음');
    if (f.date) parts.push('예배 ' + f.date);
    if (f.name) parts.push(f.name);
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
    ['date', /일시|날짜/], ['option', /중계 옵션|희망 서비스|옵션/]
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
      made.push({ wedding: '웨딩', worship: '예배' }[f.key] || '기업 행사');
    }
  });
  return made.length ? '알림 트리거를 만들었습니다: ' + made.join(', ') + '. 이제 새 신청이 들어오면 알림이 발송됩니다.' : '알림 트리거가 이미 모두 설정되어 있습니다.';
}

// ---------- 예배 중계 견적 문의 폼 만들기 (편집기에서 한 번만 실행) ----------

function createWorshipForm() {
  var props = PropertiesService.getScriptProperties();
  var existing = props.getProperty('WORSHIP_FORM_ID');
  if (existing) {
    var old = FormApp.openById(existing);
    Logger.log('이미 만들어져 있습니다: ' + old.getPublishedUrl() + ' / 편집: ' + old.getEditUrl());
    return;
  }
  var form = FormApp.create('예배 · 집회 라이브 중계 견적 문의');
  form.setDescription([
    '비전필름크루 예배 방송 중계 스트림 서비스 견적 문의서입니다.',
    '',
    '예배와 집회의 순간을 온전히 담고, 온라인으로 전합니다.',
    '· 예배 / 집회 현장 중계 시스템 설계 및 유튜브 라이브 방송',
    '· 찬양 실황과 예배 영상 촬영 (중계와 동시 촬영 가능)',
    '· LOG 시네마 워크플로우 + 자체 보정 LUT 실시간 송출',
    '· ProPresenter 연동 듀얼 자막 (현장 스크린 / 온라인 하단 자막)',
    '',
    '서비스 안내: https://visionprod-crew.github.io/vfc-quote/worship/',
    '문의: 김찬혁 대표 010-9479-9291 · calico285@gmail.com',
    '',
    '※ 서울·수도권 외 지역은 별도 출장 비용이 발생할 수 있습니다.'
  ].join('\n'));
  form.setConfirmationMessage('문의가 접수되었습니다. 내용 확인 후 빠르게 연락드리겠습니다. 감사합니다. - 비전필름크루');
  form.setAllowResponseEdits(false);
  form.setProgressBar(false);

  form.addMultipleChoiceItem().setTitle('신청자 구분').setRequired(true)
    .setChoiceValues(['담임목사 / 교역자', '교회 방송 · 미디어팀', '예배팀 / 찬양팀', '기독교 단체 · 선교단체 관계자'])
    .showOtherOption(true);
  form.addTextItem().setTitle('교회 및 단체명').setRequired(true);
  form.addTextItem().setTitle('신청자 성함').setRequired(true);
  form.addTextItem().setTitle('신청자 연락처').setRequired(true).setHelpText('예: 010-0000-0000');
  form.addTextItem().setTitle('신청자 이메일').setRequired(true)
    .setValidation(FormApp.createTextValidation().requireTextIsEmail().build());
  form.addTextItem().setTitle('예배 / 집회 명').setRequired(true).setHelpText('예: 청년부 연합 집회, 주일 3부 예배');
  form.addDateItem().setTitle('예배 / 집회 일시').setRequired(true)
    .setHelpText('정기 예배 중계라면 첫 중계 희망일을 선택해 주세요.');
  form.addTextItem().setTitle('예배 / 집회 시간').setRequired(true).setHelpText('예: 오후 7시 ~ 오후 9시 30분');
  form.addTextItem().setTitle('예배 / 집회 장소 (교회명 및 상세 주소)').setRequired(true)
    .setHelpText('서울·수도권 외 지역은 별도 출장 비용이 발생할 수 있습니다.');
  form.addMultipleChoiceItem().setTitle('중계 횟수').setRequired(true)
    .setChoiceValues(['1회 (단일 예배 / 집회)', '여러 회차 (수련회 · 컨퍼런스 등 연속 일정)', '정기 중계 (매주 / 매월)']);
  form.addMultipleChoiceItem().setTitle('예상 참석 인원').setRequired(true)
    .setChoiceValues(['100명 미만', '100 ~ 300명', '300 ~ 500명', '500명 이상']);
  form.addCheckboxItem().setTitle('희망 서비스').setRequired(true)
    .setChoiceValues(['예배 / 집회 라이브 중계 방송 (유튜브)', '예배 / 집회 실황 촬영 (녹화)', '중계 + 실황 촬영 동시 진행']);
  form.addMultipleChoiceItem().setTitle('카메라 구성').setRequired(true)
    .setChoiceValues(['1 Cam', '2 Cam', '3 Cam 이상', '상담 후 결정']);
  form.addMultipleChoiceItem().setTitle('자막 송출 옵션').setRequired(true)
    .setChoiceValues(['듀얼 자막 (현장 스크린 + 온라인 하단 자막)', '온라인 방송 하단 자막만', '자막 필요 없음', '상담 후 결정']);
  form.addMultipleChoiceItem().setTitle('송출 채널 (유튜브 채널 보유 여부)').setRequired(true)
    .setChoiceValues(['교회 / 단체 유튜브 채널이 있습니다', '유튜브 채널이 없습니다 (개설 도움 필요)', '잘 모르겠습니다']);
  form.addMultipleChoiceItem().setTitle('예배 / 집회 현장 Lan Port (유선 인터넷 랜선 포트) 유무').setRequired(true)
    .setChoiceValues([
      '현장에 유선 인터넷 포트가 준비되어 있습니다.',
      '현장에 유선 인터넷 포트가 준비되어 있지 않습니다. (모바일 데이터 중계 진행)',
      '잘 모르겠습니다. (현장 확인 필요)'
    ]);
  form.addParagraphTextItem().setTitle('예배 / 집회 순서와 요청 사항에 대해 간략한 설명 부탁드립니다').setRequired(true)
    .setHelpText('예: 찬양 곡 수, 설교 · 특송 · 간증 순서, 현장 스크린 자막 프로그램(ProPresenter 등) 사용 여부, 녹화본 · 편집본 필요 여부');
  form.addParagraphTextItem().setTitle('기타 문의 사항').setRequired(false);

  props.setProperty('WORSHIP_FORM_ID', form.getId());
  ScriptApp.newTrigger('onFormSubmitNotify').forForm(form).onFormSubmit().create();
  Logger.log('FORM_ID=' + form.getId());
  Logger.log('PUBLISHED=' + form.getPublishedUrl());
  Logger.log('EDIT=' + form.getEditUrl());
}
