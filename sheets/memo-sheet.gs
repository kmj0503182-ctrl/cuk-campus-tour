// 성심교정 3D 투어 응원 메모 ↔ 구글 시트
// 시트의 확장 프로그램 > Apps Script에 이 파일 내용을 모두 붙여 넣고 저장하세요. (설명: sheets/README.md)
const API = "https://cuk-campus-tour.kmj0503182.workers.dev/api/memo-sheet";
const TAB = "응원 메모";
const HEAD = ["숨김", "번호", "날짜", "닉네임", "내용"];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("응원 메모")
    .addItem("① 비밀값 만들기", "makeSecret")
    .addItem("② 연결 시작", "connect")
    .addSeparator()
    .addItem("지금 가져오기", "syncNow")
    .addToUi();
}

function makeSecret() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("SECRET")) {
    const again = ui.alert("이미 만든 비밀값이 있어요. 새로 만들면 GitHub에도 다시 등록해야 해요. 새로 만들까요?", ui.ButtonSet.YES_NO);
    if (again !== ui.Button.YES) return;
  }
  const secret = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  props.setProperty("SECRET", secret);
  ui.alert("GitHub 저장소의 Secrets에 MEMO_SHEET_SECRET 이름으로 등록하세요.\n다른 곳에는 붙여 넣지 마세요.\n\n" + secret);
}

function connect() {
  const mine = ["sync", "onHide"];
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (mine.includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
  });
  const count = sync();
  ScriptApp.newTrigger("sync").timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger("onHide").forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
  SpreadsheetApp.getUi().alert("연결했어요. 메모 " + count + "개를 가져왔고, 앞으로 5분마다 새 메모가 쌓여요.");
}

function syncNow() {
  SpreadsheetApp.getActive().toast("새 메모 " + sync() + "개를 가져왔어요.");
}

// 숨김 칸을 바꾸면 바로 투어에 반영해요
function onHide(e) {
  const r = e.range;
  if (r.getSheet().getName() !== TAB || r.getColumn() > 1 || r.getLastRow() < 2) return;
  try {
    sync();
    e.source.toast("투어에 반영했어요. 열려 있는 화면에서는 1분쯤 뒤에 바뀌어요.");
  } catch (err) {
    e.source.toast("아직 반영하지 못했어요. 5분 안에 다시 시도해요. (" + err.message + ")");
  }
}

function sync() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const props = PropertiesService.getScriptProperties();
    const sheet = memoSheet_();
    const n = sheet.getLastRow() - 1;
    const rows = n > 0 ? sheet.getRange(2, 1, n, 2).getValues().filter((r) => Number.isInteger(r[1]) && r[1] > 0) : [];
    // 줄을 지워도 같은 메모를 다시 가져오지 않게 마지막 번호를 따로 기억해요
    let after = rows.reduce((m, r) => Math.max(m, r[1]), Number(props.getProperty("LAST_ID")) || 0);
    let hide = rows.filter((r) => r[0] === true).map((r) => r[1]);
    let show = rows.filter((r) => r[0] === false).map((r) => r[1]);
    let count = 0;
    for (;;) {
      const res = call_({ after, hide, show });
      const memos = res.memos;
      if (memos.length) {
        const at = sheet.getLastRow() + 1;
        const lack = at + memos.length - 1 - sheet.getMaxRows();
        if (lack > 0) sheet.insertRowsAfter(sheet.getMaxRows(), lack);
        sheet.getRange(at, 1, memos.length, 1).insertCheckboxes();
        sheet.getRange(at, 3, memos.length, 1).setNumberFormat("yyyy-mm-dd hh:mm");
        sheet.getRange(at, 1, memos.length, HEAD.length).setValues(
          memos.map((m) => [m.hidden === 1, m.id, new Date(m.created_at.replace(" ", "T") + "Z"), text_(m.nickname), text_(m.message)]),
        );
        SpreadsheetApp.flush();
        after = memos[memos.length - 1].id;
        props.setProperty("LAST_ID", String(after));
        count += memos.length;
      }
      if (!res.more) return count;
      hide = [];
      show = [];
    }
  } finally {
    lock.releaseLock();
  }
}

// 방문객이 쓴 글이 시트 수식으로 실행되지 않게 항상 글자로 넣어요
function text_(s) {
  return "'" + s;
}

function call_(body) {
  const secret = PropertiesService.getScriptProperties().getProperty("SECRET");
  if (!secret) throw new Error("먼저 '① 비밀값 만들기'를 눌러 주세요");
  const res = UrlFetchApp.fetch(API, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + secret },
    payload: JSON.stringify(body),
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  if (code === 401) throw new Error("비밀값이 GitHub에 등록한 값과 달라요");
  if (code === 503) throw new Error("GitHub에 비밀값을 등록하고 다시 배포해 주세요");
  if (code !== 200) throw new Error("투어 서버 응답 오류 " + code);
  return JSON.parse(res.getContentText());
}

function memoSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sheet = ss.getSheetByName(TAB);
  if (!sheet) {
    sheet = ss.insertSheet(TAB);
    sheet.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight("bold");
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 60).setColumnWidth(2, 60).setColumnWidth(3, 140).setColumnWidth(5, 420);
  }
  return sheet;
}
