// ============================================================
//  CORE — dados, armazenamento e sincronização (sem interface).
//  A camada de ecrã (app.js + index.html + styles.css) pode ser
//  substituída sem tocar neste ficheiro: ela só chama esta API.
//
//  Regras de sincronização:
//   - Respostas LEGÍVEIS (sem no-cors): um POST text/plain simples,
//     com redirect seguido, a um web app Apps Script publicado para
//     "Anyone" devolve JSON legível no browser. Só marcamos um
//     registo como sincronizado com um ok explícito para o seu id.
//   - Apagar na app apaga também na Sheet, só pela linha cujo
//     _app_id corresponde — linhas escritas à mão nunca são tocadas.
//   - O ano da Sheet (Definições!B6) vem da ligação e fica em cache
//     neste telemóvel; desconhecido = sem aviso de ano.
// ============================================================

(function () {
  "use strict";

  var CFG = window.JOANINAS_CONFIG || {};
  var ENTRIES_KEY = "joaninas.entries.v1";
  var LAST_KEY = "joaninas.lastSelection.v2";
  var CONN_KEY = "joaninas.connection.v1"; // {endpoint, secret} só neste telemóvel
  var YEAR_KEY = "joaninas.sheetYear.v1"; // ano lido da Sheet, em cache
  var SUMMARY_KEY = "joaninas.monthSummary.v1"; // totais do mês lidos da Sheet
  var PCTS_KEY = "joaninas.sheetPcts.v1"; // percentagens de Definições, em cache
  var DELETES_KEY = "joaninas.pendingDeletes.v1"; // ids a apagar na Sheet

  var CATEGORIES = CFG.categories || [];

  var NETWORK_ERROR =
    "Não consegui chegar à tua Sheet (sem rede ou sem resposta legível). " +
    "O registo fica guardado neste telemóvel.";
  var SCRIPT_ERROR =
    "A tua Sheet respondeu com um erro e a resposta não deu para ler. " +
    "Tenta outra vez daqui a pouco.";

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sem espaço */ }
  }

  function removeKey(key) {
    try { localStorage.removeItem(key); } catch (e) { /* sem acesso */ }
  }

  // ---------- categorias ----------

  function catInfo(name) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].name === name) return CATEGORIES[i];
    }
    return null;
  }
  function boxOf(name) { var c = catInfo(name); return c ? c.box : null; }
  function iconOf(name) { var c = catInfo(name); return c ? c.icon : "🧾"; }

  // ---------- datas / valores ----------

  function todayParts() {
    var d = new Date();
    return { d: d.getDate(), m: d.getMonth() + 1, y: d.getFullYear() };
  }

  function toISO(y, m, d) {
    return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }

  function todayISO() {
    var t = todayParts();
    return toISO(t.y, t.m, t.d);
  }

  function fmtDate(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : String(iso || "");
  }

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  // Aceita "12,50", "12.50" e "1 234,56".
  function parseAmount(text) {
    var cleaned = String(text || "").replace(/\s/g, "").replace(",", ".");
    var value = parseFloat(cleaned);
    if (!isFinite(value) || value <= 0) return null;
    return Math.round(value * 100) / 100;
  }

  function formatMoney(amount) {
    var symbol = CFG.currencySymbol || "€";
    var rounded = Math.round(Number(amount || 0) * 100) / 100;
    if (rounded === 0) rounded = 0; // nunca "-0,00"
    var parts = rounded.toFixed(2).split(".");
    var grouped = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
    return grouped + "," + parts[1] + "\u00A0" + symbol;
  }

  // ---------- estado ----------

  // Registos da v1 (categorias inventadas) passam para o formato novo;
  // os que não estão em Definições ficam só locais, porque a Sheet os
  // recusaria (“?” na Caixa automático).
  function migrateEntries(list) {
    return (list || []).map(function (e) {
      var type = e.type === "income" ? "income" : "expense";
      var box = type === "income" ? null : (e.box || boxOf(e.category));
      return {
        id: e.id,
        type: type,
        date: e.date,
        amount: e.amount,
        description: e.description || e.note || "",
        category: type === "income" ? "" : (e.category || ""),
        box: box,
        createdAt: e.createdAt || "",
        sync: (type === "expense" && !box && e.sync === "pending") ? "local" : (e.sync || "local"),
        syncError: e.syncError || "",
      };
    });
  }

  var entries = migrateEntries(load(ENTRIES_KEY, []));
  var pendingDeletes = load(DELETES_KEY, []);
  if (!Array.isArray(pendingDeletes)) pendingDeletes = [];
  pendingDeletes = pendingDeletes.filter(function (id) { return typeof id === "string" && id; });

  var lastSyncError = "";
  var subscribers = [];
  var opChain = Promise.resolve();
  var deleteState = {}; // id -> { confirmed: bool } (só em memória)
  var inFlightDeletes = {}; // id -> true enquanto o POST delete está a decorrer

  function persistEntries() { save(ENTRIES_KEY, entries); }
  function persistDeletes() { save(DELETES_KEY, pendingDeletes); }

  function notify() {
    subscribers.slice().forEach(function (fn) {
      try { fn(); } catch (e) { /* o ecrã não derruba os dados */ }
    });
  }

  function subscribe(fn) { subscribers.push(fn); }

  // Todas as operações de rede passam por esta cadeia, uma de cada vez:
  // um apagar nunca ultrapassa um envio do mesmo registo (e vice-versa).
  function enqueue(fn) {
    opChain = opChain.then(fn, fn);
    return opChain;
  }

  // ---------- ligação guardada neste telemóvel ----------

  function connection() { return load(CONN_KEY, null); }

  function endpoint() {
    var c = connection();
    return ((c && c.endpoint) || CFG.sheetEndpointUrl || "").trim();
  }

  function sharedSecret() {
    var c = connection();
    return (c && c.secret) || CFG.sharedSecret || "";
  }

  function setConnection(ep, secret) {
    save(CONN_KEY, { endpoint: ep, secret: secret });
  }

  function clearConnection() {
    removeKey(CONN_KEY);
    removeKey(YEAR_KEY); // o ano era dessa Sheet
    removeKey(SUMMARY_KEY);
    removeKey(PCTS_KEY);
  }

  // ---------- ano da Sheet (Definições!B6), lido/cacheado ----------

  function getSheetYear() {
    var n = parseInt(load(YEAR_KEY, null), 10);
    return n > 0 ? n : null;
  }

  function setSheetYear(year) {
    var n = parseInt(year, 10);
    if (n > 0 && n !== getSheetYear()) {
      save(YEAR_KEY, n);
      notify();
    }
  }

  // ---------- registos ----------

  function isIncome(entry) { return entry.type === "income"; }

  function eligible(entry) {
    return isIncome(entry) || !!entry.box;
  }

  function needsSync(entry) {
    return eligible(entry) && !!endpoint() &&
      (entry.sync === "pending" || entry.sync === "local");
  }

  function pendingEntryCount() {
    return entries.filter(function (e) { return needsSync(e); }).length;
  }

  function pendingWork() {
    return pendingEntryCount() + pendingDeletes.length;
  }

  function getEntries() { return entries; }

  function findEntry(id) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === id) return entries[i];
    }
    return null;
  }

  function createEntry(fields) {
    var type = fields.type === "income" ? "income" : "expense";
    var entry = {
      id: fields.id || newId(),
      type: type,
      date: fields.date,
      amount: fields.amount,
      description: fields.description || "",
      category: type === "income" ? "" : (fields.category || ""),
      box: null,
      createdAt: new Date().toISOString(),
      sync: "local",
      syncError: "",
    };
    entry.box = type === "income" ? null : boxOf(entry.category);
    if (endpoint() && eligible(entry)) entry.sync = "pending";
    return entry;
  }

  function addEntry(entry) {
    entries.unshift(entry);
    persistEntries();
    notify();
    return entry;
  }

  function seedDemo(samples, dateISO) {
    if (entries.length > 0) return false;
    samples.reverse().forEach(function (s) {
      entries.unshift(createEntry({
        type: s.type || "expense",
        date: dateISO,
        amount: s.amount,
        description: s.description || "",
        category: s.category || "",
      }));
    });
    // A demonstração é só para ver o ecrã: nunca sobe para a Sheet.
    entries.forEach(function (e) { e.sync = "local"; });
    persistEntries();
    notify();
    return true;
  }

  // ---------- erros em linguagem simples ----------

  function mapServerError(code, type) {
    switch (code) {
      case "bad_secret":
        return "A palavra-passe da ligação não confere. " +
          "Confere em Definições (⚙️) e guarda outra vez.";
      case "tab_full":
        return type === "income"
          ? "A folha Ganhos está cheia (linha 1000). Liberta espaço na Sheet antes de enviar este ganho."
          : "A folha Gastos está cheia (linha 1000). Liberta espaço na Sheet antes de enviar este gasto.";
      case "invalid_category":
        return "Essa categoria já não está na tua Definições. " +
          "Apaga o registo ou volta a pôr a categoria na Sheet.";
      case "ganhos_missing":
        return "Falta ligar a folha Ganhos: corre ligarResumoAosGanhos() no Apps Script (ver docs/setup.md).";
      case "secret_not_configured":
        return "O Apps Script ainda não tem a palavra-passe definida (SECRET). Vê docs/setup.md.";
      case "sheet_not_found":
        return "Não encontrei a folha esperada na tua Sheet. Confere o nome das folhas (Gastos / Ganhos).";
      case "bad_request":
        return "Faltou ou foi inválido algum dado desse registo (valor, data ou categoria).";
      default:
        return "A tua Sheet respondeu com um erro. Tenta outra vez daqui a pouco.";
    }
  }

  function messageForFailure(err, type) {
    if (err && err.kind === "server") return mapServerError(err.code, type);
    if (err && err.kind === "script") return SCRIPT_ERROR;
    return NETWORK_ERROR;
  }

  function getLastSyncError() {
    if (lastSyncError) return lastSyncError;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].syncError && needsSync(entries[i])) return entries[i].syncError;
    }
    return "";
  }

  // ---------- transporte (respostas legíveis, nunca no-cors) ----------

  function fetchWithTimeout(url, options, ms) {
    var controller = window.AbortController ? new AbortController() : null;
    var timer = null;
    if (controller) {
      options.signal = controller.signal;
      timer = setTimeout(function () { controller.abort(); }, ms);
    }
    return fetch(url, options).then(function (resp) {
      if (timer) clearTimeout(timer);
      return resp;
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function readJson(resp) {
    return resp.text().then(function (text) {
      var data = null;
      try { data = JSON.parse(text); } catch (e) { data = null; }
      if (!resp.ok || !data || typeof data !== "object") throw { kind: "script" };
      return data;
    });
  }

  function postPayload(payload) {
    return fetchWithTimeout(endpoint(), {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(payload),
    }, 20000).then(readJson);
  }

  // ---------- sincronizar registos ----------

  function sendEntry(entry) {
    if (!endpoint() || !eligible(entry)) return Promise.resolve(false);
    var payload = {
      secret: sharedSecret(),
      id: entry.id,
      type: entry.type,
      date: entry.date,
      amount: entry.amount,
      description: entry.description || "",
    };
    if (!isIncome(entry)) payload.category = entry.category;

    return postPayload(payload).then(function (data) {
      if (data.ok === true && String(data.id) === String(entry.id)) {
        var cur = findEntry(entry.id);
        if (cur) {
          cur.sync = "synced";
          cur.syncError = "";
        }
        persistEntries();
        notify();
        // A Sheet já conta este registo: reler o mês para o total
        // não ficar atrás do que foi guardado (sem bloquear a cadeia).
        if (endpoint()) refreshMonth(currentMonthKey());
        return true;
      }
      throw { kind: "server", code: data.error };
    }).catch(function (err) {
      var msg = messageForFailure(err, entry.type);
      var cur2 = findEntry(entry.id);
      if (cur2) {
        cur2.sync = "pending";
        cur2.syncError = msg;
      }
      lastSyncError = msg;
      persistEntries();
      notify();
      return false;
    });
  }

  function flushEntriesNow() {
    var pending = entries.filter(function (e) { return needsSync(e); });
    return pending.reduce(function (chain, entry) {
      return chain.then(function () { return sendEntry(entry); });
    }, Promise.resolve());
  }

  function syncEntry(entry) {
    return enqueue(function () { return sendEntry(entry); });
  }

  // ---------- apagar (também na Sheet, só pelo _app_id) ----------

  function hasPendingDelete(id) { return pendingDeletes.indexOf(id) !== -1; }

  function addPendingDelete(id) {
    if (!hasPendingDelete(id)) pendingDeletes.push(id);
    persistDeletes();
  }

  function removePendingDelete(id) {
    pendingDeletes = pendingDeletes.filter(function (x) { return x !== id; });
    persistDeletes();
  }

  function sendDelete(id) {
    if (!endpoint()) return Promise.resolve(false);
    inFlightDeletes[id] = true;
    return postPayload({
      secret: sharedSecret(),
      action: "delete",
      id: id,
    }).then(function (data) {
      delete inFlightDeletes[id];
      if (data.ok === true && String(data.id) === String(id)) {
        removePendingDelete(id);
        deleteState[id] = { confirmed: true };
        notify();
        if (endpoint()) refreshMonth(currentMonthKey());
        return true;
      }
      throw { kind: "server", code: data.error };
    }).catch(function (err) {
      delete inFlightDeletes[id];
      lastSyncError = messageForFailure(err, "expense");
      persistEntries();
      notify();
      return false;
    });
  }

  function flushDeletesNow() {
    var queue = pendingDeletes.slice();
    return queue.reduce(function (chain, id) {
      return chain.then(function () {
        return hasPendingDelete(id) ? sendDelete(id) : false;
      });
    }, Promise.resolve());
  }

  function flushAll() {
    return enqueue(function () {
      return flushDeletesNow().then(flushEntriesNow).then(function () {
        if (pendingWork() === 0) lastSyncError = "";
        notify();
        // Os totais da Sheet mudaram com estes envios: reler o mês
        // (sem bloquear a cadeia — o refresh avisa quando chegar).
        if (endpoint()) refreshMonth(currentMonthKey());
      });
    });
  }

  // Apaga no telemóvel e enfileira o apagar na Sheet (se o registo
  // chegou a ser elegível para envio). Devolve um token para o Anular.
  function removeEntry(id) {
    var index = -1;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === id) { index = i; break; }
    }
    if (index === -1) return null;
    var removed = entries[index];
    var token = {
      entry: removed,
      index: index,
      prevSync: removed.sync,
      queuedDelete: false,
    };
    entries.splice(index, 1);
    persistEntries();

    if (endpoint() && (removed.sync === "synced" || needsSync(removed))) {
      token.queuedDelete = true;
      deleteState[removed.id] = { confirmed: false };
      addPendingDelete(removed.id);
      enqueue(flushDeletesNow);
    }
    notify();
    return token;
  }

  // Anular um apagar: repõe no telemóvel e desfaz na Sheet.
  // - apagar ainda enfileirado  -> cancela a fila (a linha nunca saiu);
  // - apagar já confirmado     -> reenvia o registo com o mesmo id
  //   (o script limpa o _app_id ao apagar, por isso entra como linha nova);
  // - apagar a decorrer        -> espera pela resposta na mesma cadeia
  //   e só então decide reenviar, para nunca haver corrida.
  function restoreEntry(token) {
    if (!token || !token.entry) return;
    var e = token.entry;
    entries.splice(Math.min(token.index, entries.length), 0, e);

    function requeueIfPending() {
      if (eligible(e) && endpoint() && e.sync === "pending") {
        enqueue(function () { return sendEntry(e); });
      }
    }

    if (token.queuedDelete) {
      var st = deleteState[e.id];
      if (st && st.confirmed && !inFlightDeletes[e.id]) {
        e.sync = eligible(e) && endpoint() ? "pending" : "local";
        e.syncError = "";
        requeueIfPending();
      } else if (inFlightDeletes[e.id]) {
        e.sync = token.prevSync;
        enqueue(function () {
          var now = deleteState[e.id];
          if (now && now.confirmed) {
            e.sync = eligible(e) && endpoint() ? "pending" : "local";
            e.syncError = "";
            persistEntries();
            notify();
            return sendEntry(e);
          }
          if (eligible(e) && endpoint()) e.sync = "pending";
          persistEntries();
          notify();
          return sendEntry(e);
        });
      } else if (hasPendingDelete(e.id)) {
        removePendingDelete(e.id);
        if (st) st.confirmed = false;
        e.sync = token.prevSync;
        requeueIfPending();
      } else {
        e.sync = token.prevSync;
        requeueIfPending();
      }
    }
    persistEntries();
    notify();
  }

  // ---------- testar ligação / ano da Sheet ----------

  // GET de leitura apenas: não escreve nada na Sheet (sem linha de teste).
  // ---------- código de ligação (colado da janela da Sheet) ----------
  //
  // Formato: JOANINAS1.<base64url(JSON {v,url,secret})>.<djb2 hex6>
  // O mesmo checksum do Code.gs. Aceita espaços, quebras de linha
  // e texto à volta (mensagens copiadas). Se texto colar no fim do
  // código, procura-se o prefixo cujo checksum bate certo.
  // O código contém a palavra-passe: nunca é registado nem
  // devolvido em mensagens de erro.

  function codigoChecksum(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return ("000000" + h.toString(16)).slice(-6);
  }

  function parseConnectionCode(text) {
    var raw = String(text || "");
    var badCode = { ok: false, error: "Este código não funciona. Copia outra vez, com calma, o código todo da janela «Ligar telemóvel» da tua Sheet e cola-o aqui de novo." };
    if (/JOANINAS0\./i.test(raw)) {
      return { ok: false, error: "Este é um código de uma versão antiga. Na tua Sheet, corre outra vez o menu «O meu dinheiro → Ligar telemóvel» e copia o código novo." };
    }
    var compact = raw.replace(/\s+/g, "");
    var idx = compact.indexOf("JOANINAS1.");
    if (idx < 0) {
      return { ok: false, error: "Não encontrei um código de ligação neste texto. Copia o código da janela «Ligar telemóvel» da tua Sheet (começa por JOANINAS1) e cola-o aqui." };
    }
    var m = compact.slice(idx + "JOANINAS1.".length)
      .match(/^([A-Za-z0-9\-_]+)\.([0-9a-fA-F]{6})/);
    if (!m) return badCode;
    var payload = null;
    for (var len = m[1].length; len >= 8; len--) {
      var cand = m[1].slice(0, len);
      if (codigoChecksum(cand) === m[2].toLowerCase()) { payload = cand; break; }
    }
    if (!payload) return badCode;
    var b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var data;
    try {
      data = JSON.parse(atob(b64));
    } catch (e) { return badCode; }
    if (!data || data.v !== 1 || typeof data.url !== "string" || typeof data.secret !== "string" ||
        !data.secret || !/^https?:\/\//.test(data.url) || !/\/exec(\?|$)/.test(data.url)) {
      return badCode;
    }
    return { ok: true, endpoint: data.url.trim(), secret: data.secret };
  }

  function testConnection(ep, secret) {
    ep = String(ep || "").trim();
    if (!ep) {
      return Promise.resolve({ ok: false, error: "Falta o endereço da ligação." });
    }
    var sep = ep.indexOf("?") === -1 ? "?" : "&";
    var url = ep + sep + "action=ping&secret=" + encodeURIComponent(secret || "");
    return fetchWithTimeout(url, { method: "GET", redirect: "follow" }, 15000)
      .then(readJson)
      .then(function (data) {
        if (data.ok === true) {
          var year = parseInt(data.year, 10);
          if (year > 0) setSheetYear(year);
          return { ok: true, year: getSheetYear() };
        }
        return { ok: false, error: mapServerError(data.error, "expense") };
      })
      .catch(function (err) {
        return { ok: false, error: messageForFailure(err, "expense") };
      });
  }

  function refreshYear() {
    var ep = endpoint();
    if (!ep) return Promise.resolve(null);
    return testConnection(ep, sharedSecret()).then(function (r) {
      return r.ok ? r.year : null;
    });
  }

  // ---------- totais do mês: Resumo/Definições quando ligada ----------
  //
  // Ligada: lê GANHOS/TENHOS/QUEROS do Resumo (conta também o que ela
  // escreveu à mão na Sheet) e soma-lhe apenas os registos do mês que
  // ainda NÃO foram confirmados na Sheet — os já sincronizados já
  // estão nos totais, por isso nunca contam duas vezes.
  // Sem ligação (ou sem leitura): totais dos registos do telemóvel;
  // os limites só aparecem quando os ganhos do mês são conhecidos.

  function currentMonthKey() {
    var t = todayParts();
    return t.y + "-" + String(t.m).padStart(2, "0");
  }

  function monthKeyOfISO(iso) {
    var p = String(iso || "").split("-");
    return p.length >= 2 ? p[0] + "-" + p[1] : null;
  }

  function numOrNull(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function loadSummaryCache() {
    var c = load(SUMMARY_KEY, null);
    return c && typeof c === "object" && c.data ? c : null;
  }

  function loadPcts() {
    var p = load(PCTS_KEY, null);
    return p && typeof p === "object" ? p : null;
  }

  function saveSummaryCache(monthKey, data) {
    save(SUMMARY_KEY, { key: monthKey, data: data, fetchedAt: Date.now() });
    if (data && data.pcts) save(PCTS_KEY, data.pcts);
  }

  function fetchSummary(monthKey) {
    var ep = endpoint();
    if (!ep) return Promise.resolve(null);
    var parts = String(monthKey || "").split("-");
    var year = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10);
    if (!(year > 0 && month >= 1 && month <= 12)) return Promise.resolve(null);
    var sep = ep.indexOf("?") === -1 ? "?" : "&";
    var url = ep + sep + "action=summary&secret=" + encodeURIComponent(sharedSecret()) +
      "&year=" + year + "&month=" + month;
    return fetchWithTimeout(url, { method: "GET", redirect: "follow" }, 10000)
      .then(readJson)
      .then(function (data) {
        if (data.ok === true) {
          saveSummaryCache(monthKey, data);
          if (data.year) setSheetYear(data.year);
          notify();
          return data;
        }
        return null;
      })
      .catch(function () { return null; }); // fica o cache/telefone
  }

  function refreshMonth(monthKey) {
    return fetchSummary(monthKey || currentMonthKey());
  }

  function getMonthOverview(monthKey) {
    monthKey = monthKey || currentMonthKey();

    var pending = { ganhos: 0, tenhos: 0, queros: 0, count: 0 };
    var phone = { ganhos: 0, tenhos: 0, queros: 0, incomeEntries: 0 };
    entries.forEach(function (e) {
      if (monthKeyOfISO(e.date) !== monthKey) return;
      if (isIncome(e)) {
        phone.ganhos += e.amount;
        phone.incomeEntries++;
      } else if (e.box === "TENHOS") phone.tenhos += e.amount;
      else if (e.box === "QUEROS") phone.queros += e.amount;
      if (e.sync !== "synced" && eligible(e)) {
        pending.count++;
        if (isIncome(e)) pending.ganhos += e.amount;
        else if (e.box === "TENHOS") pending.tenhos += e.amount;
        else if (e.box === "QUEROS") pending.queros += e.amount;
      }
    });

    var cache = loadSummaryCache();
    var sheetData = (endpoint() && cache && cache.key === monthKey) ? cache.data : null;
    var pcts = (sheetData && sheetData.pcts) ? sheetData.pcts : loadPcts();

    if (sheetData) {
      var ganhos = numOrNull(sheetData.ganhos);
      var tenhosLimite = numOrNull(sheetData.tenhosLimite);
      var querosLimite = numOrNull(sheetData.querosLimite);
      if (tenhosLimite === null && ganhos !== null && pcts && numOrNull(pcts.tenhos) !== null) {
        tenhosLimite = ganhos * pcts.tenhos;
      }
      if (querosLimite === null && ganhos !== null && pcts && numOrNull(pcts.queros) !== null) {
        querosLimite = ganhos * pcts.queros;
      }
      var poup = numOrNull(sheetData.poupancasPossivel);
      return {
        monthKey: monthKey,
        source: "sheet",
        ganhos: ganhos === null ? pending.ganhos : ganhos + pending.ganhos,
        incomeKnown: ganhos !== null || phone.incomeEntries > 0,
        tenhosGasto: (numOrNull(sheetData.tenhosGasto) || 0) + pending.tenhos,
        querosGasto: (numOrNull(sheetData.querosGasto) || 0) + pending.queros,
        tenhosLimite: tenhosLimite,
        querosLimite: querosLimite,
        poupancasPossivel: poup === null ? null
          : poup + pending.ganhos - pending.tenhos - pending.queros,
        pctPoupada: numOrNull(sheetData.pctPoupada),
        pcts: pcts,
        pendingCount: pending.count,
        fetchedAt: cache.fetchedAt || null,
      };
    }

    var phoneIncomeKnown = phone.incomeEntries > 0;
    return {
      monthKey: monthKey,
      source: "phone",
      ganhos: phone.ganhos,
      incomeKnown: phoneIncomeKnown,
      tenhosGasto: phone.tenhos,
      querosGasto: phone.queros,
      tenhosLimite: (phoneIncomeKnown && pcts && numOrNull(pcts.tenhos) !== null)
        ? phone.ganhos * pcts.tenhos : null,
      querosLimite: (phoneIncomeKnown && pcts && numOrNull(pcts.queros) !== null)
        ? phone.ganhos * pcts.queros : null,
      poupancasPossivel: phoneIncomeKnown ? phone.ganhos - phone.tenhos - phone.queros : null,
      pctPoupada: null,
      pcts: pcts,
      pendingCount: pending.count,
      fetchedAt: null,
    };
  }

  // ---------- resumo do ano: ecrã Resumo ----------
  //
  // Ligada: lê o ano inteiro já calculado pelo Resumo (12 meses,
  // totais do ano, categorias, fundo de emergência) e soma-lhe
  // apenas os registos ainda não confirmados na Sheet — pelo mês
  // e pela categoria, sem contar duas vezes os já sincronizados.
  // Sem ligação/cache: os mesmos campos calculados só dos
  // registos do telemóvel (limites e fundo guardado ficam a null).

  var RESUMO_KEY = "joaninas.yearResumo.v1";

  function loadResumoCache() {
    var c = load(RESUMO_KEY, null);
    return c && typeof c === "object" && c.data ? c : null;
  }

  function fetchResumo() {
    var ep = endpoint();
    if (!ep) return Promise.resolve({ ok: false, error: "Sem ligação." });
    var sep = ep.indexOf("?") === -1 ? "?" : "&";
    var url = ep + sep + "action=resumo&secret=" + encodeURIComponent(sharedSecret());
    return fetchWithTimeout(url, { method: "GET", redirect: "follow" }, 12000)
      .then(readJson)
      .then(function (data) {
        if (data && data.ok === true && Array.isArray(data.months)) {
          save(RESUMO_KEY, { data: data, fetchedAt: Date.now() });
          if (data.pcts) save(PCTS_KEY, data.pcts);
          if (data.year) setSheetYear(data.year);
          notify();
          return { ok: true, data: data };
        }
        // Script antigo publicado: responde ao action desconhecido
        // como um ping — falta a lista de meses. Mensagem clara.
        if (data && data.ok === true) {
          return { ok: false, needsUpdate: true,
            error: "A tua Sheet respondeu, mas o script publicado é antigo e não sabe ler o Resumo. Atualiza o script (passo 5 do guia) e volta a publicar." };
        }
        return { ok: false, error: mapServerError(data && data.error, "expense") };
      })
      .catch(function (err) {
        return { ok: false, error: messageForFailure(err, "expense") };
      });
  }

  function emptyMonths() {
    var out = [];
    for (var m = 0; m < 12; m++) {
      out.push({ month: m + 1, ganhos: 0, incomeKnown: false, tenhosLimite: null,
        tenhosGasto: 0, tenhosSobra: null, querosLimite: null, querosGasto: 0,
        querosSobra: null, poupObjetivo: null, poupancasPossivel: null, pctPoupada: null });
    }
    return out;
  }

  function getYearResumo(year) {
    year = parseInt(year, 10) || currentYear();
    var pcts = loadPcts();
    var cache = loadResumoCache();
    var sheetData = (endpoint() && cache && parseInt(cache.data.year, 10) === year)
      ? cache.data : null;

    // Pendentes por mês (e categoria), com a mesma regra do Início.
    var pend = [];
    for (var i = 0; i < 12; i++) pend.push({ ganhos: 0, tenhos: 0, queros: 0, count: 0, byCat: {} });
    entries.forEach(function (e) {
      var p = String(e.date || "").split("-");
      if (parseInt(p[0], 10) !== year) return;
      var mi = parseInt(p[1], 10) - 1;
      if (mi < 0 || mi > 11) return;
      if (e.sync !== "synced" && eligible(e)) {
        pend[mi].count++;
        if (isIncome(e)) pend[mi].ganhos += e.amount;
        else {
          if (e.box === "TENHOS") pend[mi].tenhos += e.amount;
          else if (e.box === "QUEROS") pend[mi].queros += e.amount;
          if (e.category) pend[mi].byCat[e.category] = (pend[mi].byCat[e.category] || 0) + e.amount;
        }
      }
    });
    var pendingCount = pend.reduce(function (a, p) { return a + p.count; }, 0);

    if (sheetData) {
      if (sheetData.pcts) pcts = sheetData.pcts;
      var months = (sheetData.months || []).map(function (sm, idx) {
        var ganhos = numOrNull(sm.ganhos);
        var mergedGanhos = (ganhos === null ? 0 : ganhos) + pend[idx].ganhos;
        var tenhosLimite = numOrNull(sm.tenhosLimite);
        var querosLimite = numOrNull(sm.querosLimite);
        var poupObj = numOrNull(sm.poupObjetivo);
        if (tenhosLimite === null && ganhos !== null && pcts && numOrNull(pcts.tenhos) !== null)
          tenhosLimite = mergedGanhos * pcts.tenhos;
        if (querosLimite === null && ganhos !== null && pcts && numOrNull(pcts.queros) !== null)
          querosLimite = mergedGanhos * pcts.queros;
        if (poupObj === null && ganhos !== null && pcts && numOrNull(pcts.poupancas) !== null)
          poupObj = mergedGanhos * pcts.poupancas;
        var tenhosGasto = (numOrNull(sm.tenhosGasto) || 0) + pend[idx].tenhos;
        var querosGasto = (numOrNull(sm.querosGasto) || 0) + pend[idx].queros;
        var poup = numOrNull(sm.poupancasPossivel);
        var mergedPoup = poup === null ? null
          : poup + pend[idx].ganhos - pend[idx].tenhos - pend[idx].queros;
        return {
          month: idx + 1,
          ganhos: mergedGanhos,
          incomeKnown: ganhos !== null || pend[idx].ganhos > 0,
          tenhosLimite: tenhosLimite, tenhosGasto: tenhosGasto,
          tenhosSobra: tenhosLimite === null ? null : tenhosLimite - tenhosGasto,
          querosLimite: querosLimite, querosGasto: querosGasto,
          querosSobra: querosLimite === null ? null : querosLimite - querosGasto,
          poupObjetivo: poupObj,
          poupancasPossivel: mergedPoup,
          pctPoupada: (mergedPoup !== null && mergedGanhos > 0)
            ? mergedPoup / mergedGanhos : numOrNull(sm.pctPoupada),
        };
      });
      var t = sheetData.totals || {};
      var totals = {
        ganhos: (numOrNull(t.ganhos) || 0) + pend.reduce(function (a, p) { return a + p.ganhos; }, 0),
        tenhosLimite: numOrNull(t.tenhosLimite), tenhosGasto: (numOrNull(t.tenhosGasto) || 0) + pend.reduce(function (a, p) { return a + p.tenhos; }, 0),
        querosLimite: numOrNull(t.querosLimite), querosGasto: (numOrNull(t.querosGasto) || 0) + pend.reduce(function (a, p) { return a + p.queros; }, 0),
        poupObjetivo: numOrNull(t.poupObjetivo),
        poupancasPossivel: numOrNull(t.poupancasPossivel),
      };
      totals.tenhosSobra = totals.tenhosLimite === null ? null : totals.tenhosLimite - totals.tenhosGasto;
      totals.querosSobra = totals.querosLimite === null ? null : totals.querosLimite - totals.querosGasto;
      totals.poupancasPossivel = totals.poupancasPossivel === null ? null
        : totals.poupancasPossivel + pend.reduce(function (a, p) { return a + p.ganhos - p.tenhos - p.queros; }, 0);
      totals.pctPoupada = (totals.poupancasPossivel !== null && totals.ganhos > 0)
        ? totals.poupancasPossivel / totals.ganhos : numOrNull(t.pctPoupada);
      var categories = (sheetData.categories || []).map(function (c, ci) {
        var vals = c.months.map(function (v, mi) {
          return (numOrNull(v) || 0) + (pend[mi].byCat[c.name] || 0);
        });
        return { name: c.name, box: c.box || boxOf(c.name), months: vals,
          total: vals.reduce(function (a, v) { return a + v; }, 0) };
      });
      return { source: "sheet", year: year, pcts: pcts, months: months, totals: totals,
        categories: categories, emergency: sheetData.emergency || {},
        pendingCount: pendingCount, fetchedAt: cache.fetchedAt || null };
    }

    // Só telemóvel: todos os campos saem dos registos guardados.
    var pMonths = emptyMonths();
    var pCats = CATEGORIES.map(function (c) {
      return { name: c.name, box: c.box, months: [0,0,0,0,0,0,0,0,0,0,0,0], total: 0 };
    });
    var catIndex = {};
    pCats.forEach(function (c, i) { catIndex[c.name] = i; });
    var incomeMonths = {};
    entries.forEach(function (e) {
      var p = String(e.date || "").split("-");
      if (parseInt(p[0], 10) !== year) return;
      var mi = parseInt(p[1], 10) - 1;
      if (mi < 0 || mi > 11) return;
      if (isIncome(e)) { pMonths[mi].ganhos += e.amount; incomeMonths[mi] = true; }
      else {
        if (e.box === "TENHOS") pMonths[mi].tenhosGasto += e.amount;
        else if (e.box === "QUEROS") pMonths[mi].querosGasto += e.amount;
        var ci = catIndex[e.category];
        if (ci !== undefined) { pCats[ci].months[mi] += e.amount; pCats[ci].total += e.amount; }
      }
    });
    pMonths.forEach(function (mo, idx) {
      mo.incomeKnown = !!incomeMonths[idx];
      if (mo.incomeKnown && pcts) {
        if (numOrNull(pcts.tenhos) !== null) mo.tenhosLimite = mo.ganhos * pcts.tenhos;
        if (numOrNull(pcts.queros) !== null) mo.querosLimite = mo.ganhos * pcts.queros;
        if (numOrNull(pcts.poupancas) !== null) mo.poupObjetivo = mo.ganhos * pcts.poupancas;
      }
      mo.tenhosSobra = mo.tenhosLimite === null ? null : mo.tenhosLimite - mo.tenhosGasto;
      mo.querosSobra = mo.querosLimite === null ? null : mo.querosLimite - mo.querosGasto;
      mo.poupancasPossivel = mo.incomeKnown ? mo.ganhos - mo.tenhosGasto - mo.querosGasto : null;
      mo.pctPoupada = (mo.poupancasPossivel !== null && mo.ganhos > 0)
        ? mo.poupancasPossivel / mo.ganhos : null;
    });
    var pTotals = { ganhos: 0, tenhosLimite: null, tenhosGasto: 0, tenhosSobra: null,
      querosLimite: null, querosGasto: 0, querosSobra: null, poupObjetivo: null,
      poupancasPossivel: null, pctPoupada: null };
    var knownCount = 0;
    pMonths.forEach(function (mo) {
      pTotals.ganhos += mo.ganhos;
      pTotals.tenhosGasto += mo.tenhosGasto;
      pTotals.querosGasto += mo.querosGasto;
      if (mo.incomeKnown) {
        knownCount++;
        if (mo.tenhosLimite !== null) pTotals.tenhosLimite = (pTotals.tenhosLimite || 0) + mo.tenhosLimite;
        if (mo.querosLimite !== null) pTotals.querosLimite = (pTotals.querosLimite || 0) + mo.querosLimite;
        if (mo.poupObjetivo !== null) pTotals.poupObjetivo = (pTotals.poupObjetivo || 0) + mo.poupObjetivo;
      }
    });
    pTotals.tenhosSobra = pTotals.tenhosLimite === null ? null : pTotals.tenhosLimite - pTotals.tenhosGasto;
    pTotals.querosSobra = pTotals.querosLimite === null ? null : pTotals.querosLimite - pTotals.querosGasto;
    pTotals.poupancasPossivel = knownCount > 0 ? pTotals.ganhos - pTotals.tenhosGasto - pTotals.querosGasto : null;
    pTotals.pctPoupada = (pTotals.poupancasPossivel !== null && pTotals.ganhos > 0)
      ? pTotals.poupancasPossivel / pTotals.ganhos : null;
    var tenhosPos = pMonths.map(function (mo) { return mo.tenhosGasto; })
      .filter(function (v) { return v > 0; });
    var objetivo = tenhosPos.length
      ? 6 * tenhosPos.reduce(function (a, v) { return a + v; }, 0) / tenhosPos.length : null;
    return { source: "phone", year: year, pcts: pcts, months: pMonths, totals: pTotals,
      categories: pCats,
      emergency: { objetivo: objetivo, guardado: null, falta: null },
      pendingCount: pendingCount, fetchedAt: null };
  }

  function currentYear() { return todayParts().y; }

  // ---------- última seleção (só ajuda de ecrã) ----------

  function loadLastSelection() { return load(LAST_KEY, {}); }
  function saveLastSelection(category) { save(LAST_KEY, { category: category }); }

  window.JoaninasCore = {
    categories: CATEGORIES,
    catInfo: catInfo,
    boxOf: boxOf,
    iconOf: iconOf,
    todayParts: todayParts,
    toISO: toISO,
    todayISO: todayISO,
    fmtDate: fmtDate,
    newId: newId,
    parseAmount: parseAmount,
    formatMoney: formatMoney,
    getEntries: getEntries,
    findEntry: findEntry,
    createEntry: createEntry,
    addEntry: addEntry,
    seedDemo: seedDemo,
    needsSync: needsSync,
    isIncome: isIncome,
    pendingEntryCount: pendingEntryCount,
    pendingWork: pendingWork,
    getLastSyncError: getLastSyncError,
    endpoint: endpoint,
    sharedSecret: sharedSecret,
    setConnection: setConnection,
    clearConnection: clearConnection,
    getSheetYear: getSheetYear,
    testConnection: testConnection,
    parseConnectionCode: parseConnectionCode,
    refreshYear: refreshYear,
    currentMonthKey: currentMonthKey,
    getMonthOverview: getMonthOverview,
    refreshMonth: refreshMonth,
    fetchSummary: fetchSummary,
    fetchResumo: fetchResumo,
    getYearResumo: getYearResumo,
    syncEntry: syncEntry,
    flushAll: flushAll,
    removeEntry: removeEntry,
    restoreEntry: restoreEntry,
    loadLastSelection: loadLastSelection,
    saveLastSelection: saveLastSelection,
    subscribe: subscribe,
  };
})();
