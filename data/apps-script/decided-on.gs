/**
 * CSE-Degree-Checking-Rules, ExternalCourses tab: `decided_on` is filled in
 * automatically with the date and time anything in its row was last written
 * (DGS 2026-12-05: "make 'decided_on' updated automatically by the last time
 * anything was written to that row"; shown as date and time, "12/5/2026
 * 13:32:40", the same day). The time is the spreadsheet's (Eastern).
 *
 * INSTALL (once, by an editor of the sheet): open the sheet, choose
 * Extensions > Apps Script, replace everything in the editor with this file,
 * and click Save (the disk icon). That is all: onEdit is a "simple trigger",
 * so Google runs it on every edit without asking for any permission. To check
 * it, change a cell of any ruling row and watch its decided_on become now.
 * To remove it, delete the function in Extensions > Apps Script and save.
 *
 * WHAT IT DOES, on an edit a person makes in ExternalCourses (typing,
 * pasting, a dropdown, deleting):
 *  - each row the edit touched gets the date and time now in decided_on, if
 *    the row is a ruling (its university and course_id are both filled);
 *  - a row the edit left empty loses its date too, so no stray date stays
 *    behind (the app would read a row holding only a date as a broken row);
 *  - a row with a university and no course_id (a note line) is left alone;
 *  - an edit to decided_on by itself is your own date, and it stays;
 *  - the stamped cells are shown as date and time (M/d/yyyy H:mm:ss);
 *  - edits to the header row, or to the explanation right of the table (past
 *    its last named column), change nothing.
 * It finds its columns by their header names, so the columns may be moved.
 *
 * WHAT IT CANNOT SEE (Google's rule for simple triggers): changes made
 * through the Sheets API or by another script, and rows inserted or deleted
 * whole. The degree self-check app only READS this sheet and never uses
 * decided_on (data/README.md).
 */
function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== 'ExternalCourses') return;
  var width = sheet.getLastColumn();
  if (width < 1) return;
  var header = sheet.getRange(1, 1, 1, width).getValues()[0].map(function (h) {
    return String(h).trim();
  });
  var stampCol = header.indexOf('decided_on') + 1;
  var universityCol = header.indexOf('university') + 1;
  var idCol = header.indexOf('course_id') + 1;
  if (stampCol === 0 || universityCol === 0 || idCol === 0) return;
  // The table ends at its last named column; the explanation beyond it is not the table.
  var tableCols = 0;
  for (var c = 0; c < header.length; c++) if (header[c] !== '') tableCols = c + 1;

  var top = Math.max(e.range.getRow(), 2);
  var bottom = e.range.getLastRow();
  var left = e.range.getColumn();
  var right = e.range.getLastColumn();
  if (bottom < top || left > tableCols) return;
  if (left === stampCol && right === stampCol) return;

  var rows = sheet.getRange(top, 1, bottom - top + 1, tableCols).getValues();
  var now = new Date();
  var stamps = rows.map(function (row) {
    var filled = function (col) {
      return String(row[col - 1]).trim() !== '';
    };
    var anythingElse = row.some(function (value, i) {
      return i + 1 !== stampCol && String(value).trim() !== '';
    });
    if (!anythingElse) return [''];
    if (!filled(universityCol) || !filled(idCol)) return [row[stampCol - 1]];
    return [now];
  });
  var target = sheet.getRange(top, stampCol, stamps.length, 1);
  target.setValues(stamps);
  target.setNumberFormat('M/d/yyyy H:mm:ss');
}
