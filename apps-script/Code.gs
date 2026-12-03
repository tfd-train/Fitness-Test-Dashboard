/**
 * 體能測驗儀表板 — 資料閘道（Google Apps Script）
 *
 * 用途：成績試算表改為「不公開」後，儀表板改由這支指令碼讀取資料。
 *       指令碼先核對通關密碼，正確才回傳成績；密碼錯誤一律拒絕。
 *
 * 放置位置：綁定在「體能測驗儀表板-通關設定」試算表（擴充功能 → Apps Script）。
 * 通關密碼：該試算表「通關設定」分頁的 B1 儲存格。修改 B1 即可更換密碼，不需重新部署。
 * 部署方式：部署 → 新增部署作業 → 類型「網頁應用程式」，執行身分「我」，存取權「所有人」。
 *
 * 部署帳號必須能開啟下列成績檔（擁有者或具檢視權限）。
 */

// 允許讀取的成績檔 ID（只會讀這些檔案，避免被拿去讀取其他文件）
const ALLOWED_IDS = [
  '1ucakvTbpyRp0Ve8CwN6bVwm_UaDpCBVs', // 114年上半年常訓-新式體能測驗成績表.xlsx（含 114上、114下分頁）
  '1RotBgFjVbuofJxGGOUTmAynNJOU6cix7', // 115年上半年常訓-新式體能測驗成績表.xlsx
];
const CONFIG_SHEET = '通關設定';
const MAX_FAIL = 10;   // 5 分鐘內密碼錯誤達此次數即暫停受理
const LOCK_SEC = 300;

function doGet() {
  return out_({ ok: true, service: 'fitness-dashboard-gateway' });
}

function doPost(e) {
  let req = {};
  try { req = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  try { return out_(handle_(req)); }
  catch (err) { return out_({ ok: false, error: 'server', msg: String(err.message || err) }); }
}

function handle_(req) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('fails') || 0);
  if (fails >= MAX_FAIL) return { ok: false, error: 'locked', msg: '密碼錯誤次數過多，請 5 分鐘後再試。' };

  const pw = getPassword_();
  if (!pw) return { ok: false, error: 'nopw', msg: '尚未設定通關密碼（請在「通關設定」分頁 B1 輸入）。' };
  if (String(req.pw || '') !== pw) {
    cache.put('fails', String(fails + 1), LOCK_SEC);
    Utilities.sleep(1000);
    return { ok: false, error: 'badpw', msg: '通關密碼錯誤。' };
  }

  if (req.action === 'login') return { ok: true };

  const token = ScriptApp.getOAuthToken();
  const sources = Array.isArray(req.sources) ? req.sources.slice(0, 20) : [];
  const sheets = sources.map(function (s) {
    try { return { values: readSheet_(s, token) }; }
    catch (err) { return { error: String(err.message || err) }; }
  });
  return { ok: true, sheets: sheets };
}

// 以部署者身分讀取成績檔（支援上傳的 .xlsx 與原生 Google 試算表）
function readSheet_(s, token) {
  const id = String((s && s.id) || '');
  if (ALLOWED_IDS.indexOf(id) < 0) throw new Error('此試算表不在允許清單中');
  const q = { tqx: 'out:csv', headers: '1' };
  if (s.sheet) q.sheet = String(s.sheet); else if (s.gid) q.gid = String(s.gid);
  const qs = Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
  const r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?' + qs, {
    headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw new Error('讀取失敗（HTTP ' + r.getResponseCode() + '）');
  const text = r.getContentText('UTF-8');
  if (/^\s*</.test(text)) throw new Error('讀取失敗：部署帳號沒有此檔案的權限');
  return Utilities.parseCsv(text);
}

function getPassword_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG_SHEET);
  return sh ? String(sh.getRange('B1').getDisplayValue()).trim() : '';
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 部署前測試：在編輯器上方選「testRead」→ 按「執行」，完成授權後於「執行記錄」確認讀得到成績。
function testRead() {
  Logger.log('通關密碼已設定：' + (getPassword_() ? '是' : '否（請在「通關設定」B1 輸入）'));
  const token = ScriptApp.getOAuthToken();
  ALLOWED_IDS.forEach(function (id) {
    try { Logger.log(id + '：讀到 ' + readSheet_({ id: id }, token).length + ' 列'); }
    catch (err) { Logger.log(id + '：' + err.message); }
  });
}
