// Finanças Joaninas — registo rápido.
// A Sheet é a fonte de verdade; este ecrã é só um atalho.
// Tudo guarda primeiro no telemóvel (localStorage) e depois tenta
// enviar para a Sheet ligada neste telemóvel (secção "Ligar à minha
// Google Sheet"), ou para a de config.js numa instalação privada.

(function () {
  "use strict";

  var CFG = window.JOANINAS_CONFIG || {};
  var ENTRIES_KEY = "joaninas.entries.v1";
  var CUSTOM_KEY = "joaninas.customCategories.v1";
  var LAST_KEY = "joaninas.lastSelection.v1";
  var HINT_KEY = "joaninas.installHintDismissed.v1";
  var CONN_KEY = "joaninas.connection.v1"; // {endpoint, secret} só neste telemóvel

  var els = {
    form: document.getElementById("quickAdd"),
    amount: document.getElementById("amount"),
    amountError: document.getElementById("amountError"),
    amountLabel: document.getElementById("amountLabel"),
    currency: document.getElementById("currencySymbol"),
    typeExpense: document.getElementById("typeExpense"),
    typeIncome: document.getElementById("typeIncome"),
    chips: document.getElementById("categoryChips"),
    date: document.getElementById("date"),
    note: document.getElementById("note"),
    syncStatus: document.getElementById("syncStatus"),
    monthSummary: document.getElementById("monthSummary"),
    entryList: document.getElementById("entryList"),
    emptyState: document.getElementById("emptyState"),
    toast: document.getElementById("toast"),
    toastText: document.getElementById("toastText"),
    toastUndo: document.getElementById("toastUndo"),
    installHint: document.getElementById("installHint"),
    installHintClose: document.getElementById("installHintClose"),
    sheetEndpoint: document.getElementById("sheetEndpoint"),
    sheetSecret: document.getElementById("sheetSecret"),
    sheetSave: document.getElementById("sheetSave"),
    sheetTest: document.getElementById("sheetTest"),
    sheetClear: document.getElementById("sheetClear"),
    sheetSettingsStatus: document.getElementById("sheetSettingsStatus"),
  };

  var state = {
    type: CFG.defaultType === "income" ? "income" : "expense",
    category: null,
    entries: load(ENTRIES_KEY, []),
    custom: load(CUSTOM_KEY, { expense: [], income: [] }),
    toastTimer: null,
    toastUndoFn: null,
  };

  // ---------- helpers ----------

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

  function todayLocalISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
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

  function formatMoney(amount, withSign) {
    var symbol = CFG.currencySymbol || "€";
    var num = amount.toFixed(2).replace(".", ",");
    return (withSign || "") + num + " " + symbol;
  }

  function categoriesFor(type) {
    var base = (CFG.categories && CFG.categories[type]) || ["Outro"];
    var extra = state.custom[type] || [];
    return base.concat(extra.filter(function (c) { return base.indexOf(c) === -1; }));
  }

  // Ligação guardada neste telemóvel tem prioridade sobre config.js.
  function connection() { return load(CONN_KEY, null); }

  function endpoint() {
    var c = connection();
    return ((c && c.endpoint) || CFG.sheetEndpointUrl || "").trim();
  }

  function sharedSecret() {
    var c = connection();
    return (c && c.secret) || CFG.sharedSecret || "";
  }

  function needsSync(entry) {
    return entry.sync === "pending" || (entry.sync === "local" && !!endpoint());
  }

  // ---------- render ----------

  function renderType() {
    var isExpense = state.type === "expense";
    els.typeExpense.classList.toggle("on", isExpense);
    els.typeExpense.classList.toggle("expense", isExpense);
    els.typeIncome.classList.toggle("on", !isExpense);
    els.typeIncome.classList.toggle("income", !isExpense);
    els.typeExpense.setAttribute("aria-selected", String(isExpense));
    els.typeIncome.setAttribute("aria-selected", String(!isExpense));
    els.amountLabel.textContent = isExpense ? "Quanto gastaste?" : "Quanto recebeste?";
  }

  function renderChips() {
    var list = categoriesFor(state.type);
    if (list.indexOf(state.category) === -1) {
      var last = load(LAST_KEY, {});
      state.category = last[state.type] && list.indexOf(last[state.type]) !== -1
        ? last[state.type] : list[0];
    }
    els.chips.innerHTML = "";
    list.forEach(function (cat) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (cat === state.category ? " on" : "");
      btn.textContent = cat;
      btn.addEventListener("click", function () {
        state.category = cat;
        persistLast();
        renderChips();
      });
      els.chips.appendChild(btn);
    });

    var add = document.createElement("button");
    add.type = "button";
    add.className = "chip add";
    add.textContent = "+ Nova";
    add.addEventListener("click", function () {
      var name = window.prompt("Nome da nova categoria:");
      if (!name) return;
      name = name.trim();
      if (!name) return;
      if (categoriesFor(state.type).indexOf(name) !== -1) {
        state.category = name;
      } else {
        state.custom[state.type].push(name);
        save(CUSTOM_KEY, state.custom);
        state.category = name;
      }
      persistLast();
      renderChips();
    });
    els.chips.appendChild(add);
  }

  function persistLast() {
    var last = load(LAST_KEY, {});
    last[state.type] = state.category;
    save(LAST_KEY, last);
  }

  function renderMonthSummary() {
    var prefix = todayLocalISO().slice(0, 7);
    var exp = 0, inc = 0;
    state.entries.forEach(function (e) {
      if (e.date.indexOf(prefix) !== 0) return;
      if (e.type === "expense") exp += e.amount; else inc += e.amount;
    });
    els.monthSummary.textContent =
      "Este mês:  −" + formatMoney(exp) + "  ·  +" + formatMoney(inc);
  }

  function renderEntries() {
    var limit = CFG.maxRecentShown || 30;
    var shown = state.entries.slice(0, limit);
    els.entryList.innerHTML = "";
    els.emptyState.hidden = shown.length > 0;
    shown.forEach(function (entry) {
      var li = document.createElement("li");
      li.className = "entry";

      var main = document.createElement("div");
      main.className = "entry-main";
      var cat = document.createElement("div");
      cat.className = "entry-cat";
      cat.textContent = entry.category;
      var sub = document.createElement("div");
      sub.className = "entry-sub";
      var parts = [entry.date];
      if (entry.note) parts.push(entry.note);
      sub.textContent = parts.join(" · ");
      main.appendChild(cat);
      main.appendChild(sub);

      var amt = document.createElement("div");
      amt.className = "entry-amount " + entry.type;
      amt.textContent = formatMoney(entry.amount, entry.type === "expense" ? "−" : "+");

      li.appendChild(main);
      li.appendChild(amt);

      if (entry.sync === "pending") {
        var dot = document.createElement("span");
        dot.className = "pending-dot";
        dot.title = "Aguardando sincronização com a Sheet";
        li.appendChild(dot);
      }

      var del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.textContent = "×";
      del.setAttribute("aria-label", "Apagar registo");
      del.addEventListener("click", function () { deleteEntry(entry.id); });
      li.appendChild(del);

      els.entryList.appendChild(li);
    });
  }

  function renderSyncStatus() {
    renderConnectionStatus();
    if (!endpoint()) {
      els.syncStatus.textContent = "Modo local — liga a tua Sheet abaixo para guardar lá também.";
      return;
    }
    var pending = state.entries.filter(function (e) { return needsSync(e); }).length;
    els.syncStatus.textContent = pending === 0
      ? "Sincronizado com a Sheet ✓"
      : pending + (pending === 1 ? " registo a aguardar sincronização…" : " registos a aguardar sincronização…");
  }

  function renderAll() {
    renderType();
    renderChips();
    renderMonthSummary();
    renderEntries();
    renderSyncStatus();
  }

  // ---------- toast / undo ----------

  function showToast(text, undoFn) {
    els.toastText.textContent = text;
    state.toastUndoFn = undoFn || null;
    els.toastUndo.hidden = !undoFn;
    els.toast.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(hideToast, 6000);
  }

  function hideToast() {
    els.toast.hidden = true;
    state.toastUndoFn = null;
    if (state.toastTimer) clearTimeout(state.toastTimer);
  }

  els.toastUndo.addEventListener("click", function () {
    var fn = state.toastUndoFn;
    hideToast();
    if (fn) fn();
  });

  // ---------- guardar / apagar ----------

  function persistEntries() { save(ENTRIES_KEY, state.entries); }

  function addEntry(entry) {
    state.entries.unshift(entry);
    persistEntries();
    renderAll();
  }

  function removeEntryById(id) {
    state.entries = state.entries.filter(function (e) { return e.id !== id; });
    persistEntries();
    renderAll();
  }

  function deleteEntry(id) {
    var index = -1, removed = null;
    for (var i = 0; i < state.entries.length; i++) {
      if (state.entries[i].id === id) { index = i; removed = state.entries[i]; break; }
    }
    if (!removed) return;
    state.entries.splice(index, 1);
    persistEntries();
    renderAll();
    var msg = removed.sync === "synced"
      ? "Apagado no telemóvel. Na Sheet continua — apaga lá se quiseres."
      : "Registo apagado.";
    showToast(msg, function () {
      state.entries.splice(Math.min(index, state.entries.length), 0, removed);
      persistEntries();
      renderAll();
    });
  }

  function markSynced(id) {
    state.entries.forEach(function (e) { if (e.id === id) e.sync = "synced"; });
    persistEntries();
    renderAll();
  }

  // Envia um registo para a Sheet. Falhas ficam "pending" e são
  // tentadas de novo no próximo arranque / na próxima gravação.
  // O Apps Script não manda cabeçalhos CORS, por isso o POST vai em
  // no-cors: resposta opaca = entregue ao nível de rede. Uma secret
  // errada só se deteta vendo a linha na Sheet (passo de teste);
  // a dedupe por id no script torna os retries seguros.
  function syncEntry(entry) {
    var url = endpoint();
    if (!url) return Promise.resolve();
    return fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({
        secret: sharedSecret(),
        id: entry.id,
        date: entry.date,
        amount: entry.amount,
        type: entry.type,
        category: entry.category,
        note: entry.note || "",
      }),
    }).then(function () {
      markSynced(entry.id);
    }).catch(function () {
      // Fica pending; o ponto amarelo na lista mostra o estado.
      renderSyncStatus();
    });
  }

  function syncPending() {
    if (!endpoint()) return;
    var pending = state.entries.filter(function (e) { return needsSync(e); });
    pending.reduce(function (chain, entry) {
      return chain.then(function () { return syncEntry(entry); });
    }, Promise.resolve());
  }

  els.form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var amount = parseAmount(els.amount.value);
    if (amount === null) {
      els.amountError.hidden = false;
      els.amount.focus();
      return;
    }
    els.amountError.hidden = true;

    var entry = {
      id: newId(),
      date: els.date.value || todayLocalISO(),
      amount: amount,
      type: state.type,
      category: state.category || "Outro",
      note: els.note.value.trim(),
      createdAt: new Date().toISOString(),
      sync: endpoint() ? "pending" : "local",
    };

    addEntry(entry);
    syncEntry(entry);

    showToast("Guardado ✓", function () { removeEntryById(entry.id); });

    els.amount.value = "";
    els.note.value = "";
    els.date.value = todayLocalISO();
    els.amount.focus();
  });

  els.typeExpense.addEventListener("click", function () { setType("expense"); });
  els.typeIncome.addEventListener("click", function () { setType("income"); });

  function setType(type) {
    if (state.type === type) return;
    state.type = type;
    var list = categoriesFor(type);
    var last = load(LAST_KEY, {});
    state.category = last[type] && list.indexOf(last[type]) !== -1 ? last[type] : (list[0] || "Outro");
    renderType();
    renderChips();
    els.amount.focus();
  }

  // ---------- demo seed (pré-visualização) ----------
  // Abre a app com ?seed=demo para veres o aspeto com registos de exemplo.
  // Não faz nada se já houver registos.
  function seedDemo() {
    if (state.entries.length > 0) return;
    var today = todayLocalISO();
    var samples = [
      { date: today, amount: 12.5, type: "expense", category: "Alimentação", note: "Supermercado" },
      { date: today, amount: 6.2, type: "expense", category: "Transporte", note: "Metro" },
      { date: today, amount: 45, type: "expense", category: "Lazer", note: "Jantar com amigas" },
      { date: today, amount: 1800, type: "income", category: "Salário", note: "" },
      { date: today, amount: 23.9, type: "expense", category: "Casa", note: "Detergente e papel" },
    ];
    samples.reverse().forEach(function (s) {
      state.entries.unshift({
        id: newId(), date: s.date, amount: s.amount, type: s.type,
        category: s.category, note: s.note,
        createdAt: new Date().toISOString(), sync: "local",
      });
    });
    persistEntries();
  }

  // ---------- iPhone install hint ----------

  function maybeShowInstallHint() {
    var standalone = window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
    if (standalone || !isIOS) return;
    if (load(HINT_KEY, false)) return;
    els.installHint.hidden = false;
  }

  els.installHintClose.addEventListener("click", function () {
    els.installHint.hidden = true;
    save(HINT_KEY, true);
  });

  // ---------- ligação à Sheet (só neste telemóvel) ----------

  function renderConnectionStatus(extra) {
    if (extra) { els.sheetSettingsStatus.textContent = extra; return; }
    els.sheetSettingsStatus.textContent = endpoint()
      ? "Ligado ✓ — os registos novos (e os pendentes) vão para a tua Sheet."
      : "Ainda não ligado. Sem ligação, tudo fica só neste telemóvel.";
  }

  function fillConnectionInputs() {
    var c = connection();
    if (c) {
      els.sheetEndpoint.value = c.endpoint || "";
      els.sheetSecret.value = c.secret || "";
    }
  }

  function clearConnection() {
    try { localStorage.removeItem(CONN_KEY); } catch (e) { /* sem acesso */ }
    els.sheetEndpoint.value = "";
    els.sheetSecret.value = "";
  }

  els.sheetSave.addEventListener("click", function () {
    var ep = els.sheetEndpoint.value.trim();
    if (!ep) {
      clearConnection();
      renderAll();
      showToast("Ligação desligada.");
      return;
    }
    if (ep.indexOf("https://") !== 0 && ep.indexOf("http://") !== 0) {
      renderConnectionStatus("O URL deve começar por https://");
      return;
    }
    save(CONN_KEY, { endpoint: ep, secret: els.sheetSecret.value });
    renderAll();
    renderConnectionStatus("Ligado ✓ — guarda um registo de teste e confirma a linha na Sheet.");
    syncPending();
    showToast("Sheet ligada ✓");
  });

  els.sheetClear.addEventListener("click", function () {
    clearConnection();
    renderAll();
    renderConnectionStatus("Ainda não ligado. Sem ligação, tudo fica só neste telemóvel.");
    showToast("Ligação desligada.");
  });

  els.sheetTest.addEventListener("click", function () {
    var ep = els.sheetEndpoint.value.trim() || endpoint();
    if (!ep) { renderConnectionStatus("Liga primeiro (guarda o URL e a secret)."); return; }
    renderConnectionStatus("A testar…");
    fetch(ep, { mode: "no-cors" }).then(function () {
      renderConnectionStatus("O servidor respondeu ✓. Guarda um registo de teste e confirma a linha na Sheet.");
    }).catch(function () {
      renderConnectionStatus("Não respondeu — confere o URL (tem de acabar em /exec).");
    });
  });

  // Link de ligação: appURL#sheet=<URL encoded>&secret=<secret encoded>
  // O fragmento nunca é enviado ao servidor; é guardado e apagado do URL.
  function importFromHash() {
    if (!window.location.hash) return false;
    var params = new URLSearchParams(window.location.hash.slice(1));
    var ep = (params.get("sheet") || "").trim();
    if (!ep) return false;
    save(CONN_KEY, { endpoint: ep, secret: params.get("secret") || "" });
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return true;
  }

  // ---------- arranque ----------

  var importedConnection = importFromHash();
  if (new URLSearchParams(window.location.search).get("seed") === "demo") seedDemo();
  els.currency.textContent = CFG.currencySymbol || "€";
  els.date.value = todayLocalISO();
  fillConnectionInputs();
  renderAll();
  if (importedConnection) showToast("Sheet ligada ✓ — novos registos vão para lá.");
  maybeShowInstallHint();
  syncPending();
  window.addEventListener("online", syncPending);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline opcional */ });
    });
  }
})();
