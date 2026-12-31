/**
 * @OnlyCurrentDoc
 * Finanças Joaninas — ponte entre a app e a tua Google Sheet ("O meu dinheiro").
 *
 * Folhas usadas:
 *  - **Gastos** (já existe): Data | Descrição | Categoria | Valor (€) |
 *    Caixa (automático). A app preenche A:D; a fórmula da coluna E,
 *    quando falta numa linha, é escrita com o mesmo texto das outras.
 *  - **Ganhos** (criada por este script, só se não existir): Data |
 *    Descrição | Valor (€). Os ganhos da app entram aqui; a função
 *    ligarResumoAosGanhos() liga-os ao Resumo (células B5:M5) —
 *    ver docs/setup.md. Se a folha Ganhos já existir, nunca é alterada.
 *  - **Definições**: categorias A9:A20 para validar, ano B6 para a app.
 *
 * Regras em todas as folhas de registo:
 *  - Escreve sempre nas linhas 2–1000 (os intervalos do Resumo).
 *    NUNCA usa appendRow(): saltaria para fora desses intervalos.
 *  - Dedupe pelo id da app guardado na coluna _app_id (F nos Gastos,
 *    D nos Ganhos) — reenvios após falha de rede não duplicam linhas,
 *    e apagar só toca na linha com esse _app_id (as escritas à mão,
 *    sem _app_id, nunca são tocadas).
 *
 * Respostas: JSON legível com {ok, id, ...} ou {ok:false, error:"<código>"}.
 * A app só marca um registo como sincronizado com ok explícito para o
 * seu id. Publica o web app para "Anyone" e envia sempre como
 * text/plain (pedido simples, sem preflight) — é isso que torna a
 * resposta legível no browser.
 *
 * A "secret" vive nas Script properties (Project settings >
 * Script properties > SECRET) e é a mesma guardada só no telemóvel.
 */

var GASTOS_SHEET = "Gastos";
var GANHOS_SHEET = "Ganhos";
var RESUMO_SHEET = "Resumo";
var DEFINICOES_SHEET = "Definições";
var FIRST_ROW = 2;
var LAST_ROW = 1000; // igual aos intervalos do Resumo (2:1000)
var GASTOS_ID_COL = 6; // coluna F
var GANHOS_ID_COL = 4; // coluna D
var ID_HEADER = "_app_id";
var DATE_FMT = "dd/mm/yyyy";
var VALUE_FMT = '#,##0.00" €";\\-#,##0.00" €";\\-';
var HEADER_FILL = "#1F4E46";

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function fail(code, id) {
  var out = { ok: false, error: code };
  if (id) out.id = String(id);
  return json(out);
}

function getSecret() {
  return PropertiesService.getScriptProperties().getProperty("SECRET") || "";
}

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/** Ano da Definições (B6) ou null se não for um número utilizável. */
function readSheetYear(ss) {
  var defs = ss.getSheetByName(DEFINICOES_SHEET);
  if (!defs) return null;
  var year = Number(defs.getRange("B6").getValue());
  return isFinite(year) && year > 0 ? Math.floor(year) : null;
}

function numOrNull(v) {
  if (v === "" || v === null || v === undefined) return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}

/**
 * Totais do mês lidos do Resumo e das Definições (só leitura):
 * GET ?action=summary&secret=...&month=1..12
 * Lê GANHOS (linha 5), TENHOS gasto (8) e limite (7), QUEROS gasto
 * (12) e limite (11), poupança possível (16) e % poupada (17) da
 * coluna do mês (B..M), mais as percentagens de Definições!B2:B4.
 * Como lê do Resumo, conta também os valores/linhas que ela tiver
 * escrito à mão. Exige sempre a secret certa.
 */
function handleSummary(ss, params) {
  var secret = getSecret();
  if (!secret || String(params.secret || "") !== secret) {
    return fail("bad_secret");
  }
  var month = Number(params.month);
  if (!isFinite(month) || month < 1 || month > 12 || Math.floor(month) !== month) {
    return fail("bad_request");
  }
  var resumo = ss.getSheetByName(RESUMO_SHEET);
  var defs = ss.getSheetByName(DEFINICOES_SHEET);
  if (!resumo || !defs) return fail("sheet_not_found");

  var col = month + 1; // B=2 (janeiro) .. M=13 (dezembro)
  function cell(row) { return numOrNull(resumo.getRange(row, col).getValue()); }
  function pct(row) { return numOrNull(defs.getRange(row, 2).getValue()); }

  return json({
    ok: true,
    year: readSheetYear(ss),
    month: month,
    ganhos: cell(5),
    tenhosGasto: cell(8),
    tenhosLimite: cell(7),
    querosGasto: cell(12),
    querosLimite: cell(11),
    poupancasPossivel: cell(16),
    pctPoupada: cell(17),
    pcts: { tenhos: pct(2), queros: pct(3), poupancas: pct(4) },
  });
}

/**
 * Ano inteiro lido do Resumo e das Definições (só leitura):
 * GET ?action=resumo&secret=...
 * Devolve, já calculados pelas fórmulas da Sheet: os 12 meses
 * (GANHOS, limites/gastos/sobras de TENHOS e QUEROS, objetivo e
 * poupança possível, % poupada), os totais da coluna N (Ano), as
 * 12 categorias de "EM QUE GASTEI" (valores do mês e total do ano)
 * e o fundo de emergência (objetivo, já guardado, falta).
 * Como lê do Resumo, conta também o que ela escreveu à mão.
 * Exige sempre a secret certa.
 */
function handleResumo(ss, params) {
  var secret = getSecret();
  if (!secret || String(params.secret || "") !== secret) {
    return fail("bad_secret");
  }
  var resumo = ss.getSheetByName(RESUMO_SHEET);
  var defs = ss.getSheetByName(DEFINICOES_SHEET);
  if (!resumo || !defs) return fail("sheet_not_found");

  function rv(row, col) { return numOrNull(resumo.getRange(row, col).getValue()); }
  function pct(row) { return numOrNull(defs.getRange(row, 2).getValue()); }

  var monthRows = [
    ["ganhos", 5], ["tenhosLimite", 7], ["tenhosGasto", 8], ["tenhosSobra", 9],
    ["querosLimite", 11], ["querosGasto", 12], ["querosSobra", 13],
    ["poupObjetivo", 15], ["poupancasPossivel", 16], ["pctPoupada", 17],
  ];
  var months = [];
  for (var m = 1; m <= 12; m++) {
    var entry = { month: m };
    var col = m + 1; // B=2 (janeiro) .. M=13 (dezembro)
    monthRows.forEach(function (pair) { entry[pair[0]] = rv(pair[1], col); });
    months.push(entry);
  }
  var totals = {};
  monthRows.forEach(function (pair) { totals[pair[0]] = rv(pair[1], 14); }); // N = Ano

  // Categorias: nomes de Resumo!A20:A31, caixa de Definições!B9:B20
  // (emparelhadas pelo nome; se não casar, pela mesma posição).
  var defCats = defs.getRange("A9:B20").getValues();
  var boxByName = {};
  defCats.forEach(function (row) {
    var n = String(row[0] || "").trim();
    if (n) boxByName[n] = String(row[1] || "").trim() || null;
  });
  var categories = [];
  for (var i = 0; i < 12; i++) {
    var rowNum = 20 + i;
    var name = String(resumo.getRange(rowNum, 1).getValue() || "").trim();
    var vals = [];
    for (var c = 1; c <= 12; c++) vals.push(rv(rowNum, c + 1));
    categories.push({
      name: name,
      box: boxByName[name] || (defCats[i] ? (String(defCats[i][1] || "").trim() || null) : null),
      months: vals,
      total: rv(rowNum, 14),
    });
  }

  return json({
    ok: true,
    year: readSheetYear(ss),
    pcts: { tenhos: pct(2), queros: pct(3), poupancas: pct(4) },
    months: months,
    totals: totals,
    categories: categories,
    emergency: {
      objetivo: rv(34, 2),
      guardado: rv(35, 2),
      falta: rv(36, 2),
    },
  });
}

/**
 * Teste de ligação (só leitura — nunca escreve nada na Sheet):
 * GET ?action=ping&secret=... confirma endereço + palavra-passe e
 * devolve o ano. Sem secret no pedido, responde só serviço/ano
 * (para abrires o /exec no browser e veres que está vivo).
 * GET ?action=summary&secret=...&month=.. devolve os totais do mês.
 */
function doGet(e) {
  var ss = getSpreadsheet();
  var params = (e && e.parameter) || {};
  if (params.action === "summary") {
    return handleSummary(ss, params);
  }
  if (params.action === "resumo") {
    return handleResumo(ss, params);
  }
  var secret = getSecret();
  if (secret && "secret" in params && String(params.secret || "") !== secret) {
    return fail("bad_secret");
  }
  return json({
    ok: true,
    service: "financas-joaninas",
    year: readSheetYear(ss),
  });
}

function allowedCategories(ss) {
  var defs = ss.getSheetByName(DEFINICOES_SHEET);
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
 * Garante a folha Ganhos. Se já existir, devolve-a sem lhe tocar.
 * Se não existir, cria-a com o mesmo aspeto da Gastos:
 * cabeçalhos Data | Descrição | Valor (€) | _app_id, larguras,
 * primeira linha congelada.
 */
function ensureGanhosSheet(ss) {
  var existing = ss.getSheetByName(GANHOS_SHEET);
  if (existing) return { sheet: existing, created: false };

  var gastos = ss.getSheetByName(GASTOS_SHEET);
  var sheet = gastos
    ? ss.insertSheet(GANHOS_SHEET, gastos.getIndex())
    : ss.insertSheet(GANHOS_SHEET);

  sheet.getRange(1, 1, 1, 4).setValues([["Data", "Descrição", "Valor (€)", ID_HEADER]]);
  sheet.getRange(1, 1, 1, 4)
    .setFontFamily("Arial")
    .setFontSize(11)
    .setFontWeight("bold")
    .setFontColor("#FFFFFF")
    .setBackground(HEADER_FILL);
  sheet.setColumnWidth(1, 14);
  sheet.setColumnWidth(2, 34);
  sheet.setColumnWidth(3, 14);
  sheet.setColumnWidth(4, 18);
  sheet.setFrozenRows(1);
  return { sheet: sheet, created: true };
}

/**
 * Ligação em 1 código: menu "O meu dinheiro → Ligar telemóvel".
 *
 * Cria a palavra-passe (só se ainda não existir), corre a
 * preparação dos Ganhos e mostra UM código para colares na app
 * (Ajustes → Código de ligação → Ligar):
 *   JOANINAS1.<payload>.<checksum>
 * payload = base64url(JSON {v, url, secret}); checksum = djb2
 * em hex (6 chars) do payload. O código contém a palavra-passe:
 * nunca é escrito no log nem em nenhum endereço — só na janela
 * de ligação, para a dona copiar.
 *
 * Correr outra vez mostra o MESMO código e não muda mais nada
 * (a preparação é idempotente). "Criar código novo" substitui a
 * palavra-passe (os telemóveis com o código antigo deixam de
 * sincronizar) e mostra o código novo.
 *
 * Endereço publicado: usa-se o guardado à mão se for válido;
 * senão tenta-se ScriptApp.getService().getUrl(). Esse método
 * devolve o URL do web app publicado, mas tem pegas conhecidas:
 * com apenas o deployment de teste ("head") devolve um endereço
 * acabado em /dev, e sem publicação pode devolver vazio. Por
 * isso o endereço só é aceite se for script.google.com/…/exec —
 * caso contrário a janela pede o endereço /exec para colar, que
 * fica guardado nas Script properties (WEBAPP_URL).
 *
 * Tudo com @OnlyCurrentDoc: o menu e as janelas só usam serviços
 * desta spreadsheet (SpreadsheetApp, PropertiesService,
 * HtmlService/Ui, Utilities, ScriptApp só para ler o URL).
 */
var WEBAPP_URL_PROP = "WEBAPP_URL";
var CODIGO_PREFIX = "JOANINAS1.";

function guardarSecret(s) {
  PropertiesService.getScriptProperties().setProperty("SECRET", s);
}

function gerarPassword() {
  // Dois UUIDs aleatórios em hex (sem nada legível nem registado).
  return Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
}

function b64urlEncode_(text) {
  return Utilities.base64Encode(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function checksumCodigo_(s) {
  var h = 5381;
  for (var i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  }
  return ("000000" + h.toString(16)).slice(-6);
}

function urlValida_(u) {
  if (!u) return false;
  return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec(\?.*)?$/.test(String(u).trim());
}

function enderecoPublicado_() {
  var props = PropertiesService.getScriptProperties();
  var stored = props.getProperty(WEBAPP_URL_PROP);
  if (urlValida_(stored)) return String(stored).trim();
  var fromService = "";
  try { fromService = ScriptApp.getService().getUrl() || ""; } catch (e) { fromService = ""; }
  if (urlValida_(fromService)) return String(fromService).trim();
  return "";
}

function montarCodigo_(url) {
  var payload = b64urlEncode_(JSON.stringify({ v: 1, url: url, secret: getSecret() }));
  return CODIGO_PREFIX + payload + "." + checksumCodigo_(payload);
}

function escHtml_(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function linhasDigitadas_() {
  var ss = getSpreadsheet();
  var resumo = ss.getSheetByName(RESUMO_SHEET);
  if (!resumo) return ["Folha " + RESUMO_SHEET + " não encontrada."];
  var typed = [];
  for (var month = 1; month <= 12; month++) {
    var cell = resumo.getRange(5, month + 1);
    var formula = cell.getFormula();
    if (formula) {
      if (formula.indexOf("=SUMIFS(Ganhos!") !== 0) {
        typed.push(cell.getA1Notation() + " contém outra fórmula: " + formula);
      }
      continue;
    }
    var value = cell.getValue();
    if (value !== "" && value !== null) typed.push(cell.getA1Notation() + " = " + value);
  }
  return typed;
}

function extrairDigitadas_(resumoMsg) {
  var lines = String(resumoMsg || "").split("\n");
  var out = [];
  var inTyped = false;
  lines.forEach(function (ln) {
    if (ln.indexOf("ATENÇÃO") === 0) { inTyped = true; return; }
    if (inTyped && ln.trim()) out.push(ln.trim());
  });
  if (!out.length && String(resumoMsg || "").indexOf("não encontrada") !== -1) out.push(resumoMsg);
  return out;
}

function dadosLigar_() {
  var url = enderecoPublicado_();
  return {
    url: url,
    codigo: url ? montarCodigo_(url) : "",
    typed: linhasDigitadas_(),
  };
}

function ligarBodyHtml_(d) {
  var h = "";
  if (d.codigo) {
    h += '<p>Cola este código na app do telemóvel, em <b>Ajustes → Código de ligação → Ligar</b>. '
      + 'É só para o teu telemóvel — trata-o como a tua palavra-passe e não o partilhes.</p>';
    h += '<textarea id="codigo" readonly rows="3">' + escHtml_(d.codigo) + '</textarea>';
    h += '<button onclick="copiarCodigo(this)">Copiar código</button>';
  } else {
    h += '<p><b>Ainda não sei o endereço publicado desta Sheet.</b> '
      + 'Publica primeiro: <b>Deploy → New deployment → Web app</b> (Execute as: Me; Who has access: Anyone) '
      + 'e copia o endereço que acaba em <b>/exec</b>. Depois cola-o aqui:</p>';
    h += '<input id="urlManual" type="text" placeholder="https://script.google.com/macros/s/…/exec">';
    h += '<p class="erro" id="urlErro"></p>';
    h += '<button onclick="usarUrlManual(this)">Usar este endereço</button>';
    h += '<p class="nota">Se o endereço acabar em <b>/dev</b>, é o de teste — não funciona no telemóvel.</p>';
  }
  if (d.typed && d.typed.length) {
    h += '<div class="typed"><p><b>Células dos GANHOS escritas à mão (não foram alteradas):</b></p><ul>';
    d.typed.forEach(function (t) { h += "<li>" + escHtml_(t) + "</li>"; });
    h += "</ul><p class=\"nota\">Para esse mês passar a somar a folha Ganhos, apaga o valor da célula "
      + "na folha Resumo e corre outra vez a preparação.</p></div>";
  }
  return h;
}

function mostrarLigar_(typedOverride) {
  var d = dadosLigar_();
  if (typedOverride) d.typed = typedOverride;
  var html = "<!DOCTYPE html><html><head><base target=\"_top\">"
    + "<style>body{font-family:Arial,sans-serif;margin:18px;color:#101828}"
    + "h2{font-size:17px;margin:0 0 10px}p{font-size:13px;line-height:1.5}"
    + "textarea{width:100%;box-sizing:border-box;font-family:monospace;font-size:12px;padding:8px;border:1px solid #D0D5DD;border-radius:8px}"
    + "input{width:100%;box-sizing:border-box;font-size:13px;padding:8px;border:1px solid #D0D5DD;border-radius:8px}"
    + "button{margin-top:10px;background:#101828;color:#fff;border:0;border-radius:9px;padding:9px 16px;font-size:13px;cursor:pointer}"
    + ".erro{color:#B42318}.nota{color:#667085;font-size:12px}"
    + ".typed{background:#FFFAEB;border:1px solid #FEDF89;border-radius:10px;padding:10px 14px;margin-top:14px}"
    + ".typed ul{margin:6px 0;font-size:13px}</style></head><body>"
    + "<h2>Código de ligação — O meu dinheiro</h2><div id=\"wrap\">" + ligarBodyHtml_(d) + "</div>"
    + "<script>"
    + "function copiarCodigo(btn){var t=document.getElementById('codigo');t.select();"
    + "try{document.execCommand('copy');}catch(e){}"
    + "if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t.value);}"
    + "btn.textContent='Copiado \\u2713';}"
    + "function usarUrlManual(btn){var v=document.getElementById('urlManual').value;"
    + "google.script.run.withSuccessHandler(function(html){"
    + "if(html&&html.indexOf('__ERRO__')===0){document.getElementById('urlErro').textContent=html.slice(8);return;}"
    + "document.getElementById('wrap').innerHTML=html;}).salvarUrlManual(v);}"
    + "<\/script></body></html>";
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(520).setHeight(430),
    "Ligar telemóvel");
}

/** Chamado pela janela quando se cola o endereço /exec à mão. */
function salvarUrlManual(url) {
  url = String(url || "").trim();
  if (!urlValida_(url)) {
    return "__ERRO__Esse endereço não é um /exec publicado. Cola o endereço que vem do Deploy → New deployment → Web app (acaba em /exec, não em /dev).";
  }
  PropertiesService.getScriptProperties().setProperty(WEBAPP_URL_PROP, url);
  return ligarBodyHtml_(dadosLigar_());
}

function ligarTelemovel() {
  if (!getSecret()) guardarSecret(gerarPassword());
  var resumoMsg = ligarResumoAosGanhos();
  mostrarLigar_(extrairDigitadas_(resumoMsg));
}

function criarCodigoNovo() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert("Criar código novo?",
    "A palavra-passe atual é substituída por uma nova.\n\n"
    + "Os telemóveis ligados com o código antigo deixam de sincronizar "
    + "até colares o novo código na app.\n\nContinuar?",
    ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  guardarSecret(gerarPassword());
  var resumoMsg = ligarResumoAosGanhos();
  mostrarLigar_(extrairDigitadas_(resumoMsg));
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("O meu dinheiro")
    .addItem("Ligar telemóvel", "ligarTelemovel")
    .addItem("Criar código novo", "criarCodigoNovo")
    .addToUi();
}

/**
 * SETUP (uma vez, à mão no editor): liga a folha Ganhos ao Resumo.
 *
 * Para cada mês em Resumo!B5:M5:
 *  - célula vazia            -> escreve a fórmula SUMIFS dos Ganhos
 *    (com o ano de Definições!B6, como as outras fórmulas do Resumo);
 *  - já com SUMIFS de Ganhos -> não toca;
 *  - qualquer outro valor    -> NÃO toca e fica listado no resumo,
 *    para decidires na Sheet o que fazer com ele.
 * Correr duas vezes é seguro: à segunda, as já ligadas ficam iguais.
 * Se a folha Ganhos já existia, esta função não a altera.
 */
function ligarResumoAosGanhos() {
  var ss = getSpreadsheet();
  var ensured = ensureGanhosSheet(ss);
  var resumo = ss.getSheetByName(RESUMO_SHEET);
  if (!resumo) {
    var msg0 = "Folha " + RESUMO_SHEET + " não encontrada — nada foi ligado.";
    Logger.log(msg0);
    return msg0;
  }

  var filled = [];
  var already = [];
  var typed = [];

  for (var month = 1; month <= 12; month++) {
    var cell = resumo.getRange(5, month + 1); // B5..M5
    var formula = cell.getFormula();
    var a1 = cell.getA1Notation();
    if (formula) {
      if (formula.indexOf("=SUMIFS(Ganhos!") === 0) {
        already.push(a1);
      } else {
        typed.push(a1 + " contém outra fórmula: " + formula);
      }
      continue;
    }
    var value = cell.getValue();
    if (value === "" || value === null) {
      cell.setFormula(
        '=SUMIFS(Ganhos!$C$2:$C$1000,Ganhos!$A$2:$A$1000,">="&DATE(Definições!$B$6,' +
          month + ',1),Ganhos!$A$2:$A$1000,"<"&DATE(Definições!$B$6,' + (month + 1) + ",1))"
      );
      filled.push(a1);
    } else {
      typed.push(a1 + " = " + value);
    }
  }

  var lines = [
    "Ganhos: " + (ensured.created ? "folha criada agora" : "folha já existia (não alterada)"),
    "Resumo B5:M5 ligadas aos Ganhos: " + (filled.length ? filled.join(", ") : "(nenhuma)"),
    "Já ligadas (sem alteração): " + (already.length ? already.join(", ") : "(nenhuma)"),
  ];
  if (typed.length) {
    lines.push("ATENÇÃO — células com valores escritos à mão, NÃO alteradas:");
    typed.forEach(function (t) { lines.push("  " + t); });
    lines.push("Se alguma devia ser a soma dos Ganhos desse mês, apaga o valor nessa célula e corre ligarResumoAosGanhos() outra vez.");
  } else {
    lines.push("Nenhuma célula com valores à mão em B5:M5.");
  }
  var summary = lines.join("\n");
  Logger.log(summary);
  return summary;
}

function parseDateParts(text) {
  var parts = String(text || "").split("-");
  if (parts.length !== 3) return null;
  var y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
  if (!isFinite(y) || !isFinite(m) || !isFinite(d)) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return new Date(y, m - 1, d);
}

function findRowById(sheet, idCol, id) {
  var span = LAST_ROW - FIRST_ROW + 1;
  var ids = sheet.getRange(FIRST_ROW, idCol, span, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    var v = ids[i][0];
    if (v !== "" && v !== null && String(v) === String(id)) return FIRST_ROW + i;
  }
  return -1;
}

function firstEmptyRow(sheet, inputCols) {
  var span = LAST_ROW - FIRST_ROW + 1;
  var data = sheet.getRange(FIRST_ROW, 1, span, inputCols).getValues();
  for (var r = 0; r < data.length; r++) {
    var empty = true;
    for (var c = 0; c < inputCols; c++) {
      if (data[r][c] !== "" && data[r][c] !== null) { empty = false; break; }
    }
    if (empty) return FIRST_ROW + r;
  }
  return -1;
}

function ensureIdHeader(sheet, idCol) {
  var headerCell = sheet.getRange(1, idCol);
  if (!headerCell.getValue()) headerCell.setValue(ID_HEADER);
}

/**
 * Apagar: procura o _app_id nas duas folhas e LIMPA só as células de
 * entrada dessa linha (Gastos A:D + F; Ganhos A:C + D). Não apaga a
 * linha nem toca em fórmulas (a Caixa da coluna E fica intacta) —
 * os intervalos e fórmulas do Resumo continuam válidos. Linhas sem
 * _app_id (escritas à mão) nunca são encontradas nem tocadas.
 * Não encontrar o id é sucesso idempotente ({deleted:false}).
 */
function handleDelete(ss, body) {
  var id = String(body.id || "");
  if (!id) return fail("bad_request", body.id);

  var gastos = ss.getSheetByName(GASTOS_SHEET);
  if (gastos) {
    var rowG = findRowById(gastos, GASTOS_ID_COL, id);
    if (rowG !== -1) {
      gastos.getRange(rowG, 1, 1, 4).clearContent();
      gastos.getRange(rowG, GASTOS_ID_COL).clearContent();
      return json({ ok: true, id: id, deleted: true, sheet: GASTOS_SHEET, row: rowG });
    }
  }

  var ganhos = ss.getSheetByName(GANHOS_SHEET);
  if (ganhos) {
    var rowH = findRowById(ganhos, GANHOS_ID_COL, id);
    if (rowH !== -1) {
      ganhos.getRange(rowH, 1, 1, 3).clearContent();
      ganhos.getRange(rowH, GANHOS_ID_COL).clearContent();
      return json({ ok: true, id: id, deleted: true, sheet: GANHOS_SHEET, row: rowH });
    }
  }

  return json({ ok: true, id: id, deleted: false });
}

/**
 * Recebe {secret, id, type:"expense"|"income", date:"YYYY-MM-DD",
 * amount, description, category (só gastos)} ou um apagar
 * {secret, action:"delete", id}. Responde sempre JSON com ok/id.
 */
function doPost(e) {
  var secret = getSecret();
  if (!secret) return fail("secret_not_configured");

  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return fail("bad_request");
  }

  if (String(body.secret || "") !== secret) {
    return fail("bad_secret", body.id);
  }

  var ss = getSpreadsheet();

  if (body.action === "delete") {
    return handleDelete(ss, body);
  }

  var isIncome = body.type === "income";
  var amount = Number(body.amount);
  var dateObj = parseDateParts(body.date);
  var category = String(body.category || "").trim();
  if (!body.id || !dateObj || !isFinite(amount) || amount <= 0 || (!isIncome && !category)) {
    return fail("bad_request", body.id);
  }

  var sheet;
  var idCol;
  var inputCols;
  if (isIncome) {
    sheet = ensureGanhosSheet(ss).sheet;
    idCol = GANHOS_ID_COL;
    inputCols = 3;
  } else {
    if (!allowedCategories(ss)[category]) {
      return fail("invalid_category", body.id);
    }
    sheet = ss.getSheetByName(GASTOS_SHEET);
    if (!sheet) return fail("sheet_not_found", body.id);
    idCol = GASTOS_ID_COL;
    inputCols = 4;
  }

  // Idempotência: retries da app não duplicam linhas.
  var existingRow = findRowById(sheet, idCol, body.id);
  if (existingRow !== -1) {
    return json({ ok: true, id: String(body.id), duplicate: true, row: existingRow });
  }

  var target = firstEmptyRow(sheet, inputCols);
  if (target === -1) {
    return fail("tab_full", body.id);
  }

  if (isIncome) {
    sheet.getRange(target, 1, 1, 3).setValues([[
      dateObj,
      String(body.description || ""),
      amount,
    ]]);
  } else {
    sheet.getRange(target, 1, 1, 4).setValues([[
      dateObj,
      String(body.description || body.note || ""),
      category,
      amount,
    ]]);
  }
  sheet.getRange(target, 1).setNumberFormat(DATE_FMT);
  sheet.getRange(target, inputCols).setNumberFormat(VALUE_FMT);
  sheet.getRange(target, 1, 1, idCol).setFontFamily("Arial").setFontSize(11);

  if (!isIncome) {
    // Caixa (automático): só escreve a fórmula se a célula estiver vazia,
    // com o mesmo texto usado nas restantes linhas.
    var eCell = sheet.getRange(target, 5);
    if (!eCell.getFormula() && !eCell.getValue()) {
      eCell.setFormula(
        '=IF(C' + target + '="","",IFERROR(INDEX(Definições!$B$9:$B$20,MATCH(C' + target + ',Definições!$A$9:$A$20,0)),"?"))'
      );
    }
  }

  ensureIdHeader(sheet, idCol);
  sheet.getRange(target, idCol).setValue(String(body.id));

  return json({
    ok: true,
    id: String(body.id),
    row: target,
    sheet: isIncome ? GANHOS_SHEET : GASTOS_SHEET,
  });
}
