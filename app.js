// O meu dinheiro — camada de ecrã (markup/estilo à parte).
// Toda a lógica de dados, armazenamento e sincronização vive em
// core.js (window.JoaninasCore); este ficheiro só desenha e liga
// botões. Se o aspeto mudar, este ficheiro é o que se reescreve.

(function () {
  "use strict";

  var CORE = window.JoaninasCore;
  var CFG = window.JOANINAS_CONFIG || {};
  var HINT_KEY = "joaninas.installHintDismissed.v1";

  var BOXES = [
    { key: "TENHOS", title: "Tenhos" },
    { key: "QUEROS", title: "Queros" },
  ];

  var els = {
    form: document.getElementById("quickAdd"),
    modeExpense: document.getElementById("modeExpense"),
    modeIncome: document.getElementById("modeIncome"),
    amount: document.getElementById("amount"),
    amountLabel: document.getElementById("amountLabel"),
    amountError: document.getElementById("amountError"),
    currency: document.getElementById("currencySymbol"),
    categoryBlock: document.getElementById("categoryBlock"),
    categoryGroups: document.getElementById("categoryGroups"),
    description: document.getElementById("description"),
    descLabel: document.getElementById("descLabel"),
    dateBtn: document.getElementById("dateBtn"),
    dateBtnLabel: document.getElementById("dateBtnLabel"),
    dateNative: document.getElementById("dateNative"),
    yearWarning: document.getElementById("yearWarning"),
    syncStatus: document.getElementById("syncStatus"),
    retrySync: document.getElementById("retrySync"),
    saveBtn: document.getElementById("saveBtn"),
    sumGanhos: document.getElementById("sumGanhos"),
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
    mode: "expense", // Gasto/Ganho: só desta sessão, nunca guardado
    category: null,
    toastTimer: null,
    toastUndoFn: null,
  };

  function loadHintDismissed() {
    try { return localStorage.getItem(HINT_KEY) === "true"; } catch (e) { return false; }
  }
  function saveHintDismissed() {
    try { localStorage.setItem(HINT_KEY, "true"); } catch (e) { /* sem acesso */ }
  }

  // ---------- modo Gasto/Ganho (ecrã básico, sem categoria no Ganho) ----------

  function setMode(mode) {
    state.mode = mode === "income" ? "income" : "expense";
    var income = state.mode === "income";
    els.modeExpense.classList.toggle("on", !income);
    els.modeIncome.classList.toggle("on", income);
    els.modeExpense.setAttribute("aria-pressed", String(!income));
    els.modeIncome.setAttribute("aria-pressed", String(income));
    els.categoryBlock.hidden = income;
    els.amountLabel.textContent = income ? "Quanto entrou?" : "Quanto foi?";
    els.descLabel.textContent = income ? "De onde veio?" : "Descrição";
    els.description.placeholder = income ? "Ex.: salário, uma venda…" : "Ex.: compras da semana";
    els.saveBtn.textContent = income ? "Guardar ganho" : "Guardar gasto";
  }

  els.modeExpense.addEventListener("click", function () { setMode("expense"); });
  els.modeIncome.addEventListener("click", function () { setMode("income"); });

  // ---------- render ----------

  function renderChips() {
    var names = CORE.categories.map(function (c) { return c.name; });
    if (names.indexOf(state.category) === -1) {
      var last = CORE.loadLastSelection();
      state.category = names.indexOf(last.category) !== -1 ? last.category
        : (names.indexOf("Supermercado") !== -1 ? "Supermercado" : (names[0] || ""));
    }
    els.categoryGroups.innerHTML = "";
    BOXES.forEach(function (box) {
      var cats = CORE.categories.filter(function (c) { return c.box === box.key; });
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
          CORE.saveLastSelection(cat.name);
          renderChips();
        });
        grid.appendChild(btn);
      });
      group.appendChild(grid);
      els.categoryGroups.appendChild(group);
    });
  }

  function renderMonthSummary() {
    var t = CORE.todayParts();
    var prefixISO = t.y + "-" + String(t.m).padStart(2, "0");
    var totals = { TENHOS: 0, QUEROS: 0, GANHOS: 0 };
    CORE.getEntries().forEach(function (e) {
      if (!e.date || e.date.indexOf(prefixISO) !== 0) return;
      if (CORE.isIncome(e)) totals.GANHOS += e.amount;
      else if (e.box) totals[e.box] = (totals[e.box] || 0) + e.amount;
    });
    els.sumTenhos.textContent = CORE.formatMoney(totals.TENHOS);
    els.sumQueros.textContent = CORE.formatMoney(totals.QUEROS);
    if (els.sumGanhos) els.sumGanhos.textContent = CORE.formatMoney(totals.GANHOS);
  }

  function renderEntries() {
    var limit = CFG.maxRecentShown || 30;
    var shown = CORE.getEntries().slice(0, limit);
    els.entryList.innerHTML = "";
    els.emptyState.hidden = shown.length > 0;
    shown.forEach(function (entry) {
      var li = document.createElement("li");
      li.className = "entry";
      var income = CORE.isIncome(entry);

      var bubble = document.createElement("div");
      bubble.className = "entry-icon " + (income ? "ganho" : (entry.box === "QUEROS" ? "queros" : "tenhos"));
      bubble.setAttribute("aria-hidden", "true");
      bubble.textContent = income ? "💰" : CORE.iconOf(entry.category);

      var main = document.createElement("div");
      main.className = "entry-main";
      var cat = document.createElement("div");
      cat.className = "entry-cat";
      cat.textContent = income ? (entry.description || "Ganho") : (entry.category || "Gasto");
      var sub = document.createElement("div");
      sub.className = "entry-sub";
      var parts = [CORE.fmtDate(entry.date)];
      if (!income && entry.description) parts.push(entry.description);
      if (income) parts.push("ganho");
      sub.textContent = parts.join(" · ");
      main.appendChild(cat);
      main.appendChild(sub);

      var amt = document.createElement("div");
      amt.className = "entry-amount" + (income ? " ganho" : "");
      amt.textContent = (income ? "+ " : "") + CORE.formatMoney(entry.amount);

      li.appendChild(bubble);
      li.appendChild(main);
      li.appendChild(amt);

      if (CORE.needsSync(entry)) {
        var dot = document.createElement("span");
        dot.className = "pending-dot";
        dot.title = entry.syncError || "A aguardar sincronização com a Sheet";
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
    if (!CORE.endpoint()) {
      els.syncStatus.textContent =
        "Ainda não ligaste a tua Sheet (⚙️ lá em cima) — os registos ficam neste telemóvel.";
      els.retrySync.hidden = true;
      return;
    }
    var pending = CORE.pendingWork();
    if (pending === 0) {
      els.syncStatus.textContent = "Sincronizado com a Sheet ✓";
      els.retrySync.hidden = true;
      return;
    }
    var entryPending = CORE.pendingEntryCount();
    var waiting = entryPending === 0
      ? "Apagamento a confirmar na Sheet…"
      : entryPending + (entryPending === 1
          ? " registo a aguardar sincronização…"
          : " registos a aguardar sincronização…");
    var err = CORE.getLastSyncError();
    els.syncStatus.textContent = err ? err + " (" + waiting + ")" : waiting;
    els.retrySync.hidden = false;
  }

  function renderDynamic() {
    renderMonthSummary();
    renderEntries();
    renderSyncStatus();
    updateDateBtn();
  }

  function renderAll() {
    renderChips();
    renderDynamic();
  }

  // O core avisa quando os dados mudam (envios, apagamentos, ano novo).
  CORE.subscribe(renderDynamic);

  if (els.retrySync) {
    els.retrySync.addEventListener("click", function () {
      CORE.flushAll();
    });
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

  // ---------- apagar / anular ----------

  function deleteEntry(id) {
    var token = CORE.removeEntry(id);
    if (!token) return;
    var msg;
    if (token.queuedDelete) {
      msg = "Apagado. A tirar da Sheet também…";
    } else if (token.prevSync === "synced") {
      msg = "Apagado neste telemóvel. Sem ligação, a linha fica na Sheet.";
    } else {
      msg = "Registo apagado.";
    }
    showToast(msg, function () {
      CORE.restoreEntry(token);
      showToast("Restaurado ✓");
    });
  }

  // ---------- data ----------

  function fillToday() {
    els.dateNative.value = CORE.todayISO();
    updateDateBtn();
  }

  function updateDateBtn() {
    var v = els.dateNative.value;
    if (!v) {
      els.dateBtnLabel.textContent = "Escolher data";
      els.yearWarning.hidden = true;
      return;
    }
    els.dateBtnLabel.textContent = (v === CORE.todayISO() ? "Hoje · " : "") + CORE.fmtDate(v);
    var year = parseInt(v.slice(0, 4), 10);
    var sheetYear = CORE.getSheetYear(); // lido da Sheet; null = ainda não se sabe
    if (sheetYear && year !== sheetYear) {
      els.yearWarning.textContent =
        "Atenção: a tua Sheet está no ano " + sheetYear +
        " (Definições). Um registo de " + year +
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
    var amount = CORE.parseAmount(els.amount.value);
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

    var income = state.mode === "income";
    var entry = CORE.createEntry({
      type: income ? "income" : "expense",
      date: date,
      amount: amount,
      description: els.description.value.trim(),
      category: income ? "" : (state.category || ""),
    });

    CORE.addEntry(entry);
    CORE.syncEntry(entry);

    showToast("Guardado ✓", function () {
      CORE.removeEntry(entry.id);
    });

    els.amount.value = "";
    els.description.value = "";
    fillToday();
    els.amount.focus();
  });

  // ---------- ligação à Sheet (só neste telemóvel) ----------

  function renderConnectionStatus(extra) {
    if (extra) { els.sheetSettingsStatus.textContent = extra; return; }
    els.sheetSettingsStatus.textContent = CORE.endpoint()
      ? "Ligado ✓ — os registos novos vão para a tua Sheet."
      : "Ainda não ligaste a tua Sheet. Os registos ficam só neste telemóvel.";
  }

  function fillConnectionInputs() {
    var c = null;
    try { c = JSON.parse(localStorage.getItem("joaninas.connection.v1") || "null"); } catch (e) { c = null; }
    if (c) {
      els.sheetEndpoint.value = c.endpoint || "";
      els.sheetSecret.value = c.secret || "";
    }
  }

  function clearConnectionInputs() {
    els.sheetEndpoint.value = "";
    els.sheetSecret.value = "";
  }

  els.sheetSave.addEventListener("click", function () {
    var ep = els.sheetEndpoint.value.trim();
    if (!ep) {
      CORE.clearConnection();
      clearConnectionInputs();
      renderAll();
      renderConnectionStatus("Desligado. Os registos ficam só neste telemóvel.");
      showToast("Ligação desligada.");
      return;
    }
    if (ep.indexOf("https://") !== 0 && ep.indexOf("http://") !== 0) {
      renderConnectionStatus("O endereço deve começar por https://");
      return;
    }
    CORE.setConnection(ep, els.sheetSecret.value);
    renderAll();
    renderConnectionStatus("Ligado ✓ — a enviar o que faltava…");
    showToast("Sheet ligada ✓");
    CORE.flushAll();
    CORE.refreshYear();
  });

  els.sheetClear.addEventListener("click", function () {
    CORE.clearConnection();
    clearConnectionInputs();
    renderAll();
    renderConnectionStatus("Desligado. Os registos ficam só neste telemóvel.");
    showToast("Ligação desligada.");
  });

  els.sheetTest.addEventListener("click", function () {
    var ep = els.sheetEndpoint.value.trim() || CORE.endpoint();
    if (!ep) { renderConnectionStatus("Guarda primeiro o endereço e a palavra-passe."); return; }
    renderConnectionStatus("A testar…");
    CORE.testConnection(ep, els.sheetSecret.value).then(function (result) {
      if (result.ok) {
        renderConnectionStatus(
          "Respondeu ✓ — endereço e palavra-passe conferem." +
          (result.year ? " Ano da Sheet: " + result.year + "." : " Ano da Sheet ainda não se lê.")
        );
      } else {
        renderConnectionStatus("Não respondeu como devia: " + result.error);
      }
      renderDynamic();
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
    CORE.setConnection(ep, params.get("secret") || "");
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return true;
  }

  // ---------- iPhone install hint ----------

  function maybeShowInstallHint() {
    var standalone = window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
    if (standalone || !isIOS) return;
    if (loadHintDismissed()) return;
    els.installHint.hidden = false;
  }

  els.installHintClose.addEventListener("click", function () {
    els.installHint.hidden = true;
    saveHintDismissed();
  });

  // ---------- arranque ----------

  var importedConnection = importFromHash();
  if (new URLSearchParams(window.location.search).get("seed") === "demo") {
    CORE.seedDemo([
      { amount: 12.5, category: "Supermercado", description: "Compras da semana" },
      { amount: 6.2, category: "Transportes / combustível", description: "Metro" },
      { amount: 45, category: "Comer fora / cafés", description: "Jantar com amigas" },
      { amount: 38.4, category: "Faturas", description: "Eletricidade" },
      { amount: 23.9, category: "Viagens", description: "Combo para o Porto" },
      { amount: 1800, type: "income", description: "Salário" },
    ], CORE.todayISO());
  }
  els.currency.textContent = CFG.currencySymbol || "€";
  setMode("expense");
  fillToday();
  fillConnectionInputs();
  renderAll();
  renderConnectionStatus();
  if (importedConnection) showToast("Sheet ligada ✓ — novos registos vão para lá.");
  maybeShowInstallHint();
  if (CORE.endpoint()) {
    CORE.flushAll();
    CORE.refreshYear();
  }
  window.addEventListener("online", function () { CORE.flushAll(); });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline opcional */ });
    });
  }
})();
