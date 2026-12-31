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
    var parts = Number(amount || 0).toFixed(2).split(".");
    var grouped = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return grouped + "," + parts[1] + " " + symbol;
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
    refreshYear: refreshYear,
    syncEntry: syncEntry,
    flushAll: flushAll,
    removeEntry: removeEntry,
    restoreEntry: restoreEntry,
    loadLastSelection: loadLastSelection,
    saveLastSelection: saveLastSelection,
    subscribe: subscribe,
  };
})();
