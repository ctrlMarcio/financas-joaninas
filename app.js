// O meu dinheiro — registo rápido de gastos para a folha Gastos.
// A Sheet é a fonte de verdade; este ecrã é só um atalho.
// Tudo guarda primeiro no telemóvel (localStorage) e depois tenta
// enviar para a Sheet ligada neste telemóvel (secção "Ligar à minha
// Google Sheet"), ou para a de config.js numa instalação privada.

(function () {
  "use strict";

  var CFG = window.JOANINAS_CONFIG || {};
  var ENTRIES_KEY = "joaninas.entries.v1";
  var LAST_KEY = "joaninas.lastSelection.v2";
  var HINT_KEY = "joaninas.installHintDismissed.v1";
  var CONN_KEY = "joaninas.connection.v1"; // {endpoint, secret} só neste telemóvel

  var CATEGORIES = CFG.categories || [];
  var BOXES = [
    { key: "TENHOS", title: "Tenhos" },
    { key: "QUEROS", title: "Queros" },
  ];

  function catInfo(name) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].name === name) return CATEGORIES[i];
    }
    return null;
  }
  function boxOf(name) { var c = catInfo(name); return c ? c.box : null; }
  function iconOf(name) { var c = catInfo(name); return c ? c.icon : "🧾"; }

  var els = {
    form: document.getElementById("quickAdd"),
    amount: document.getElementById("amount"),
    amountError: document.getElementById("amountError"),
    currency: document.getElementById("currencySymbol"),
    categoryGroups: document.getElementById("categoryGroups"),
    description: document.getElementById("description"),
    dateBtn: document.getElementById("dateBtn"),
    dateBtnLabel: document.getElementById("dateBtnLabel"),
    dateNative: document.getElementById("dateNative"),
    yearWarning: document.getElementById("yearWarning"),
    syncStatus: document.getElementById("syncStatus"),
    sumTenhos: document.getElementById("sumTenhos"),
    sumQueros: document.getElementById("sumQueros"),
    openSettings: document.getElementById("openSettings"),
    settingsScreen: document.getElementById("settingsScreen"),
    settingsBack: document.getElementById("settingsBack"),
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
    category: null,
    entries: migrateEntries(load(ENTRIES_KEY, [])),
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

  // Registos da v1 (com type/note e categorias inventadas) passam para
  // o formato novo; os que não estão em Definições ficam só locais,
  // porque a Sheet os recusaria (“?” na Caixa automático).
  function migrateEntries(list) {
    return (list || []).map(function (e) {
      var box = boxOf(e.category);
      return {
        id: e.id,
        date: e.date,
        amount: e.amount,
        description: e.description || e.note || "",
        category: e.category || "",
        box: e.box || box,
        createdAt: e.createdAt || "",
        sync: (!box && e.sync === "pending") ? "local" : (e.sync || "local"),
      };
    });
  }

  function todayParts() {
    var d = new Date();
    return { d: d.getDate(), m: d.getMonth() + 1, y: d.getFullYear() };
  }

  function toISO(y, m, d) {
    return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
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
    var parts = amount.toFixed(2).split(".");
    var grouped = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return grouped + "," + parts[1] + " " + symbol;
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
    return entry.sync === "pending" || (entry.sync === "local" && !!endpoint() && !!entry.box);
  }

  // ---------- render ----------

  function renderChips() {
    var names = CATEGORIES.map(function (c) { return c.name; });
    if (names.indexOf(state.category) === -1) {
      var last = load(LAST_KEY, {});
      state.category = names.indexOf(last.category) !== -1 ? last.category
        : (names.indexOf("Supermercado") !== -1 ? "Supermercado" : (names[0] || ""));
    }
    els.categoryGroups.innerHTML = "";
    BOXES.forEach(function (box) {
      var cats = CATEGORIES.filter(function (c) { return c.box === box.key; });
      if (!cats.length) return;
      var group = document.createElement("div");
      group.className = "chip-group group-" + box.key.toLowerCase();

      var title = document.createElement("p");
      title.className = "chip-group-title";
      title.textContent = box.title;
      group.appendChild(title);

      var grid = document.createElement("div");
      grid.className = "chips-grid";
      cats.forEach(function (cat) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cat-tile" + (cat.name === state.category ? " on" : "");
        btn.setAttribute("aria-pressed", String(cat.name === state.category));
        var icon = document.createElement("span");
        icon.className = "tile-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = cat.icon;
        var label = document.createElement("span");
        label.className = "tile-name";
        label.textContent = cat.name;
        btn.appendChild(icon);
        btn.appendChild(label);
        btn.addEventListener("click", function () {
          state.category = cat.name;
          save(LAST_KEY, { category: cat.name });
          renderChips();
        });
        grid.appendChild(btn);
      });
      group.appendChild(grid);
      els.categoryGroups.appendChild(group);
    });
  }

  function renderMonthSummary() {
    var prefix = todayParts();
    var prefixISO = prefix.y + "-" + String(prefix.m).padStart(2, "0");
    var totals = { TENHOS: 0, QUEROS: 0 };
    state.entries.forEach(function (e) {
      if (e.date.indexOf(prefixISO) !== 0 || !e.box) return;
      totals[e.box] = (totals[e.box] || 0) + e.amount;
    });
    els.sumTenhos.textContent = formatMoney(totals.TENHOS);
    els.sumQueros.textContent = formatMoney(totals.QUEROS);
  }

  function renderEntries() {
    var limit = CFG.maxRecentShown || 30;
    var shown = state.entries.slice(0, limit);
    els.entryList.innerHTML = "";
    els.emptyState.hidden = shown.length > 0;
    shown.forEach(function (entry) {
      var li = document.createElement("li");
      li.className = "entry";

      var bubble = document.createElement("div");
      bubble.className = "entry-icon " + (entry.box === "QUEROS" ? "queros" : "tenhos");
      bubble.setAttribute("aria-hidden", "true");
      bubble.textContent = iconOf(entry.category);

      var main = document.createElement("div");
      main.className = "entry-main";
      var cat = document.createElement("div");
      cat.className = "entry-cat";
      cat.textContent = entry.category || "Gasto";
      var sub = document.createElement("div");
      sub.className = "entry-sub";
      var parts = [fmtDate(entry.date)];
      if (entry.description) parts.push(entry.description);
      sub.textContent = parts.join(" · ");
      main.appendChild(cat);
      main.appendChild(sub);

      var amt = document.createElement("div");
      amt.className = "entry-amount";
      amt.textContent = formatMoney(entry.amount);

      li.appendChild(bubble);
      li.appendChild(main);
      li.appendChild(amt);

      if (needsSync(entry)) {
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
      els.syncStatus.textContent = "Ainda não ligaste a tua Sheet (⚙️ lá em cima) — os gastos ficam neste telemóvel.";
      return;
    }
    var pending = state.entries.filter(function (e) { return needsSync(e); }).length;
    els.syncStatus.textContent = pending === 0
      ? "Sincronizado com a Sheet ✓"
      : pending + (pending === 1 ? " registo a aguardar sincronização…" : " registos a aguardar sincronização…");
  }

  function renderAll() {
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

  // Envia um registo para Gastos. Falhas ficam "pending" e são tentadas
  // de novo no próximo arranque / na próxima gravação.
  // O Apps Script não manda cabeçalhos CORS, por isso o POST vai em
  // no-cors: resposta opaca = entregue ao nível de rede. Uma secret
  // errada só se deteta vendo a linha na Sheet (passo de teste);
  // a dedupe por id no script torna os retries seguros.
  function syncEntry(entry) {
    var url = endpoint();
    if (!url || !entry.box) return Promise.resolve();
    return fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({
        secret: sharedSecret(),
        id: entry.id,
        date: entry.date,
        amount: entry.amount,
        description: entry.description || "",
        category: entry.category,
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

  // ---------- data (compacta: "Hoje" abre o seletor nativo) ----------

  function todayISO() {
    var t = todayParts();
    return toISO(t.y, t.m, t.d);
  }

  function fillToday() {
    els.dateNative.value = todayISO();
    updateDateBtn();
  }

  function updateDateBtn() {
    var v = els.dateNative.value;
    if (!v) {
      els.dateBtnLabel.textContent = "Escolher data";
      els.yearWarning.hidden = true;
      return;
    }
    els.dateBtnLabel.textContent = (v === todayISO() ? "Hoje · " : "") + fmtDate(v);
    var year = parseInt(v.slice(0, 4), 10);
    if (CFG.sheetYear && year !== CFG.sheetYear) {
      els.yearWarning.textContent =
        "Atenção: a tua Sheet está no ano " + CFG.sheetYear +
        " (Definições). Um gasto de " + year +
        " não entra nos meses do Resumo até mudares esse ano.";
      els.yearWarning.hidden = false;
    } else {
      els.yearWarning.hidden = true;
    }
  }

  function composeDate() {
    var v = els.dateNative.value;
    return /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null;
  }

  els.dateBtn.addEventListener("click", function () {
    try { els.dateNative.showPicker(); }
    catch (e) { els.dateNative.focus(); els.dateNative.click(); }
  });
  els.dateNative.addEventListener("change", updateDateBtn);

  // ---------- submeter ----------

  els.form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var amount = parseAmount(els.amount.value);
    if (amount === null) {
      els.amountError.hidden = false;
      els.amount.focus();
      return;
    }
    els.amountError.hidden = true;

    var date = composeDate();
    if (!date) {
      showToast("Escolhe uma data válida.");
      els.dateBtn.focus();
      return;
    }

    var entry = {
      id: newId(),
      date: date,
      amount: amount,
      description: els.description.value.trim(),
      category: state.category || "",
      box: boxOf(state.category),
      createdAt: new Date().toISOString(),
      sync: endpoint() ? "pending" : "local",
    };

    addEntry(entry);
    syncEntry(entry);

    showToast("Guardado ✓", function () { removeEntryById(entry.id); });

    els.amount.value = "";
    els.description.value = "";
    fillToday();
    els.amount.focus();
  });

  // ---------- demo seed (pré-visualização) ----------
  // Abre a app com ?seed=demo para veres o aspeto com registos de exemplo.
  // Não faz nada se já houver registos.
  function seedDemo() {
    if (state.entries.length > 0) return;
    var t = todayParts();
    var today = toISO(t.y, t.m, t.d);
    var samples = [
      { amount: 12.5, category: "Supermercado", description: "Compras da semana" },
      { amount: 6.2, category: "Transportes / combustível", description: "Metro" },
      { amount: 45, category: "Comer fora / cafés", description: "Jantar com amigas" },
      { amount: 38.4, category: "Faturas", description: "Eletricidade" },
      { amount: 23.9, category: "Viagens", description: "Combo para o Porto" },
    ];
    samples.reverse().forEach(function (s) {
      state.entries.unshift({
        id: newId(), date: today, amount: s.amount,
        description: s.description, category: s.category, box: boxOf(s.category),
        createdAt: new Date().toISOString(), sync: "local",
      });
    });
    persistEntries();
  }

  // ---------- ligação à Sheet (só neste telemóvel) ----------

  function renderConnectionStatus(extra) {
    if (extra) { els.sheetSettingsStatus.textContent = extra; return; }
    els.sheetSettingsStatus.textContent = endpoint()
      ? "Ligado ✓ — os gastos novos vão para a tua Sheet."
      : "Ainda não ligaste a tua Sheet. Os gastos ficam só neste telemóvel.";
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
      renderConnectionStatus("O endereço deve começar por https://");
      return;
    }
    save(CONN_KEY, { endpoint: ep, secret: els.sheetSecret.value });
    renderAll();
    renderConnectionStatus("Ligado ✓ — guarda um gasto de teste e confirma na tua Sheet.");
    syncPending();
    showToast("Sheet ligada ✓");
  });

  els.sheetClear.addEventListener("click", function () {
    clearConnection();
    renderAll();
    renderConnectionStatus("Desligado. Os gastos ficam só neste telemóvel.");
    showToast("Ligação desligada.");
  });

  els.sheetTest.addEventListener("click", function () {
    var ep = els.sheetEndpoint.value.trim() || endpoint();
    if (!ep) { renderConnectionStatus("Guarda primeiro o endereço e a palavra-passe."); return; }
    renderConnectionStatus("A testar…");
    fetch(ep, { mode: "no-cors" }).then(function () {
      renderConnectionStatus("Respondeu ✓. Guarda um gasto de teste e confirma na tua Sheet.");
    }).catch(function () {
      renderConnectionStatus("Não respondeu — confere o endereço (tem de acabar em /exec).");
    });
  });

  // Ecrã de definições (a ligação vive aqui, fora do ecrã principal).

  els.openSettings.addEventListener("click", function () {
    els.settingsScreen.hidden = false;
    els.settingsBack.focus();
  });
  els.settingsBack.addEventListener("click", function () {
    els.settingsScreen.hidden = true;
    els.openSettings.focus();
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

  // ---------- arranque ----------

  var importedConnection = importFromHash();
  if (new URLSearchParams(window.location.search).get("seed") === "demo") seedDemo();
  els.currency.textContent = CFG.currencySymbol || "€";
  fillToday();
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
