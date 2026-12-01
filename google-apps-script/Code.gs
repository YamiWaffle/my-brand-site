/**
 * @OnlyCurrentDoc
 *
 * 聯絡表單 → Google 試算表
 * ------------------------------------------------------------
 * @OnlyCurrentDoc：只要求「目前這份試算表」的權限（spreadsheets.currentonly），
 * 不能讀寫你 Drive 裡的其他檔案。因此本程式只使用 getActiveSpreadsheet()，
 * 不使用 openById() / openByUrl()（那兩個需要完整的試算表權限）。
 *
 * 安裝步驟：
 * 1. 在要存放資料的 Google 試算表中：擴充功能 → Apps Script，貼上本檔內容。
 * 2. 執行一次 setup() 並完成授權（會建立「表單回應」工作表與標題列）。
 * 3. 部署 → 新增部署作業 → 類型「網頁應用程式」
 *    執行身分：我；誰可以存取：所有人。
 * 4. 用瀏覽器打開部署網址（結尾 /exec），看到 "ok": true 代表可以寫入試算表。
 * 5. 把部署網址貼到網站 script.js 的 SHEET_ENDPOINT。
 *
 * 修改本檔後，必須「管理部署作業 → 編輯 → 版本：新版本」才會生效，網址不變。
 */

/** 資料寫入的工作表名稱 */
const SHEET_NAME = '表單回應';

/**
 * 欄位對應表：key = 網站送來的欄位名稱，header = 試算表標題列的文字。
 * 寫入時「依標題文字對應欄位」，不是依欄位順序。
 * 所以你可以在試算表中自由調整欄位順序、在右側新增自己的欄位（例如「處理狀態」），都不會錯位。
 * 若要改標題文字，請同時修改這裡的 header。
 */
const FIELDS = [
  { key: 'timestamp', header: '時間' },
  { key: 'name',      header: '姓名',     required: true, max: 80 },
  { key: 'email',     header: 'Email',    required: true, max: 120 },
  { key: 'subject',   header: '主旨',     max: 120 },
  { key: 'message',   header: '訊息',     required: true, max: 3000 },
  { key: 'page',      header: '來源頁面', max: 300 }
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * 接收網站表單（POST）。
 * 網站以 Content-Type: text/plain 送出 JSON，屬於「簡單請求」，瀏覽器不會先發 OPTIONS 預檢，
 * 因此不會遇到 CORS 錯誤（Apps Script 無法回應 OPTIONS 預檢）。
 */
function doPost(e) {
  try {
    const data = parseBody_(e);

    // 防機器人隱藏欄位被填寫：回傳成功但不寫入
    if (data._honey) return json_({ ok: true });

    const invalid = validate_(data);
    if (invalid.length) return json_({ ok: false, error: 'invalid', fields: invalid });

    // 鎖定，避免多人同時送出時寫到同一列
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      appendRow_(data);
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true });
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return json_({ ok: false, error: 'server' });
  }
}

/**
 * 健康檢查（GET）：部署後直接用瀏覽器開啟 /exec 網址。
 * 回傳 "ok": true 代表網頁應用程式能存取這份試算表。
 */
function doGet() {
  try {
    getSheet_();
    return json_({ ok: true, message: '可以寫入試算表' });
  } catch (err) {
    return json_({ ok: false, message: String(err && err.message ? err.message : err) });
  }
}

/** 第一次安裝時在編輯器手動執行：完成授權、建立工作表與標題列 */
function setup() {
  const sheet = getSheet_();
  ensureHeaders_(sheet);
  console.log('完成：工作表「' + SHEET_NAME + '」已就緒。');
}

/* ---------------- 內部函式（名稱以 _ 結尾，不會被外部或選單執行） ---------------- */

function parseBody_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      const obj = JSON.parse(e.postData.contents);
      if (obj && typeof obj === 'object') return obj;
    } catch (ignore) { /* 不是 JSON 就改用表單參數 */ }
  }
  return (e && e.parameter) || {};
}

function validate_(data) {
  const bad = [];
  FIELDS.forEach(function (f) {
    if (f.required && !String(data[f.key] || '').trim()) bad.push(f.key);
  });
  if (data.email && !EMAIL_RE.test(String(data.email).trim()) && bad.indexOf('email') === -1) bad.push('email');
  return bad;
}

function getSheet_() {
  // 搭配 @OnlyCurrentDoc，只能用 getActiveSpreadsheet() 取得「綁定的這份」試算表
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('取不到綁定的試算表。請先確認此程式是從試算表的「擴充功能 → Apps Script」建立的；' +
      '若確實如此，代表在網頁應用程式中無法使用 getActiveSpreadsheet()，' +
      '需改用 openById()，但這會移除 @OnlyCurrentDoc、改成較大的試算表權限。');
  }
  return ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
}

/** 確保標題列包含所有欄位；缺少的標題補在最右側，回傳目前的標題陣列 */
function ensureHeaders_(sheet) {
  const lastCol = sheet.getLastColumn();
  const headers = lastCol
    ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); })
    : [];

  const missing = FIELDS
    .map(function (f) { return f.header; })
    .filter(function (h) { return headers.indexOf(h) === -1; });

  if (missing.length) {
    sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
    headers.push.apply(headers, missing);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return headers;
}

function appendRow_(data) {
  const sheet = getSheet_();
  const headers = ensureHeaders_(sheet);
  const now = new Date();

  // 依標題文字逐欄對應；不認得的標題（你自己加的欄位）留空
  const row = headers.map(function (h) {
    const field = FIELDS.find(function (f) { return f.header === h; });
    if (!field) return '';
    if (field.key === 'timestamp') return now;
    return clean_(data[field.key], field.max);
  });

  const rowIndex = sheet.getLastRow() + 1;
  sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);

  const tsCol = headers.indexOf('時間') + 1;
  if (tsCol > 0) sheet.getRange(rowIndex, tsCol).setNumberFormat('yyyy-mm-dd hh:mm:ss');
}

/**
 * 清理輸入：轉字串、去頭尾空白、限制長度。
 * 開頭是 = + - @ 的內容前面加 '，避免被試算表當成公式執行（公式注入）。
 */
function clean_(value, max) {
  let s = String(value == null ? '' : value).trim();
  if (max) s = s.slice(0, max);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
