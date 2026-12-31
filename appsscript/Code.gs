/**
 * Finanças Joaninas — ponte entre a app e a tua Google Sheet ("O meu dinheiro").
 *
 * Liga-se à folha **Gastos**: Data | Descrição | Categoria | Valor (€) |
 * Caixa (automático). É só acrescentar linhas — nunca mexe no Resumo
 * nem nas Definições. Guia completo: docs/setup.md
 *
 * O que este script faz de diferente de um append simples:
 *  - Encontra a primeira linha vazia (A:D) entre 2 e 1000. NÃO usa
 *    appendRow(): a coluna E já tem fórmulas até à linha 1000, por isso
 *    appendRow saltaria para a 1001, fora dos intervalos do Resumo.
 *  - Garante a fórmula da coluna E nessa linha (só se estiver vazia),
 *    com o mesmo texto que já lá está nas outras linhas.
 *  - Valida a Categoria contra Definições!A9:A20 (a lista da própria
 *    Sheet): categorias fora da lista levariam Caixa "?" e sairiam
 *    dos totais do Resumo.
 *  - Dedupe por id na coluna F ("_app_id", cabeçalho criado por este
 *    script na primeira utilização — única célula nova no teu esquema;
 *    todas as fórmulas usam A:E e não são afetadas).
 *
 * A "secret" vive nas Script properties (Project settings >
 * Script properties > SECRET) e é a mesma que está guardada só no
 * telemóvel (secção "Ligar à minha Google Sheet" da app).
 */

var GASTOS_SHEET = "Gastos";
var DEFINICOES_SHEET = "Definições";
var FIRST_ROW = 2;
var LAST_ROW = 1000; // igual aos intervalos do Resumo (D2:D1000, etc.)
var ID_COL = 6; // coluna F
var ID_HEADER = "_app_id";
var DATE_FMT = "dd/mm/yyyy";
var VALUE_FMT = '#,##0.00" €";\\-#,##0.00" €";\\-';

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
  return json({ ok: true, service: "financas-joaninas" });
}

function allowedCategories() {
  var defs = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DEFINICOES_SHEET);
  var out = {};
  if (!defs) return out;
  var values = defs.getRange("A9:A20").getValues();
  values.forEach(function (row) {
    var name = String(row[0] || "").trim();
    if (name) out[name] = true;
  });
  return out;
}

/**
 * Recebe um registo da app e acrescenta uma linha a Gastos.
 * Campos: secret, id, date (YYYY-MM-DD), amount (número > 0),
 *         description, category (tem de existir em Definições).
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
  var category = String(body.category || "").trim();
  var parts = String(body.date || "").split("-");
  if (!body.id || parts.length !== 3 || !isFinite(amount) || amount <= 0 || !category) {
    return json({ ok: false, error: "campos em falta ou inválidos" });
  }

  var allowed = allowedCategories();
  if (!allowed[category]) {
    return json({ ok: false, error: "categoria fora de Definições: " + category });
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GASTOS_SHEET);
  if (!sheet) return json({ ok: false, error: "folha Gastos não encontrada" });

  var span = LAST_ROW - FIRST_ROW + 1;

  // Idempotência: retries da app não duplicam linhas.
  if (body.id) {
    var ids = sheet.getRange(FIRST_ROW, ID_COL, span, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || "") === String(body.id)) {
        return json({ ok: true, duplicate: true, row: FIRST_ROW + i });
      }
    }
  }

  // Primeira linha com A:D vazios (a coluna E tem fórmulas pré-preenchidas).
  var data = sheet.getRange(FIRST_ROW, 1, span, 4).getValues();
  var target = -1;
  for (var r = 0; r < data.length; r++) {
    if (!data[r][0] && !data[r][1] && !data[r][2] && !data[r][3]) { target = FIRST_ROW + r; break; }
  }
  if (target === -1) {
    return json({ ok: false, error: "Gastos cheia até à linha " + LAST_ROW + " (limite dos intervalos do Resumo)" });
  }

  var dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  var row = sheet.getRange(target, 1, 1, 4);
  row.setValues([[
    dateObj,
    String(body.description || body.note || ""),
    category,
    amount,
  ]]);
  sheet.getRange(target, 1).setNumberFormat(DATE_FMT);
  sheet.getRange(target, 4).setNumberFormat(VALUE_FMT);
  sheet.getRange(target, 1, 1, 6).setFontFamily("Arial").setFontSize(11);

  // Caixa (automático): só escreve a fórmula se a célula estiver vazia,
  // com o mesmo texto usado nas restantes linhas.
  var eCell = sheet.getRange(target, 5);
  if (!eCell.getValue()) {
    eCell.setFormula(
      '=IF(C' + target + '="","",IFERROR(INDEX(Definições!$B$9:$B$20,MATCH(C' + target + ',Definições!$A$9:$A$20,0)),"?"))'
    );
  }

  var headerCell = sheet.getRange(1, ID_COL);
  if (!headerCell.getValue()) headerCell.setValue(ID_HEADER);
  sheet.getRange(target, ID_COL).setValue(String(body.id));

  return json({ ok: true, row: target });
}
