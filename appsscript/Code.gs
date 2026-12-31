/**
 * Finanças Joaninas — ponte entre a app do telemóvel e a Google Sheet.
 *
 * Cola este código num projeto Apps Script ligado à tua Sheet
 * (Extensions > Apps Script) e faz Deploy > New deployment > Web app.
 * Guia completo: docs/setup.md
 *
 * A "secret" vive nas Script properties (ícone de engrenagem >
 * Project settings > Script properties > SECRET) e tem de ser igual
 * à que está em config.js na app. Nunca a escrevas aqui no código.
 */

var SHEET_NAME = "Transactions";
var HEADERS = ["date", "amount", "type", "category", "note", "id", "created_at"];

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSecret() {
  return PropertiesService.getScriptProperties().getProperty("SECRET") || "";
}

/** Teste rápido: abre o URL do web app no browser. */
function doGet() {
  return json({ ok: true, service: "joaninas-finances" });
}

/**
 * Recebe um registo JSON da app e acrescenta uma linha à Sheet.
 * Campos: secret, id, date (YYYY-MM-DD), amount (número > 0),
 *         type ("expense"|"income"), category, note (opcional).
 */
function doPost(e) {
  var secret = getSecret();
  if (!secret) return json({ ok: false, error: "SECRET não configurado no Apps Script" });

  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: "corpo JSON inválido" });
  }

  if (String(body.secret || "") !== secret) {
    return json({ ok: false, error: "secret errado" });
  }

  var amount = Number(body.amount);
  var validTypes = { expense: true, income: true };
  if (!body.id || !body.date || !isFinite(amount) || amount <= 0 ||
      !validTypes[String(body.type || "")] || !body.category) {
    return json({ ok: false, error: "campos em falta ou inválidos" });
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  }

  // Idempotência: se a app reenviar o mesmo registo (ex.: retry após
  // uma falha de rede), não duplicamos a linha.
  var idCol = HEADERS.indexOf("id") + 1;
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    var ids = sheet.getRange(2, idCol, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(body.id)) {
        return json({ ok: true, duplicate: true });
      }
    }
  }

  sheet.appendRow([
    String(body.date),
    amount,
    String(body.type),
    String(body.category),
    String(body.note || ""),
    String(body.id),
    new Date().toISOString(),
  ]);

  return json({ ok: true });
}
