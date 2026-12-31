// O meu dinheiro — ecrã Festa (camada de interface).
// Dados, armazenamento e sincronização vivem em core.js
// (window.JoaninasCore); este ficheiro só desenha e liga botões.
//
// Valor sem teclado do iOS, em dois passos rápidos:
// passo 1 = montante num teclado próprio de cêntimos
// (dígitos → 1, 2, 5, 0 = 12,50 €) e Continuar;
// passo 2 = o layout do mockup (montante no topo, categorias,
// descrição, data, Guardar fixo no fundo). O teclado do sistema
// nunca abre para o valor, por isso nunca cobre nada.

(function () {
  "use strict";

  var CORE = window.JoaninasCore;
  var CFG = window.JOANINAS_CONFIG || {};
  var HINT_KEY = "joaninas.installHintDismissed.v1";
  var MAX_CENTS = 99999999; // 999 999,99 €

  var BOXES = [
    { key: "TENHOS", title: "Tenhos · essenciais" },
    { key: "QUEROS", title: "Queros · os mimos" },
  ];

  // Ícones próprios (SVG) e cores por categoria — nada de emojis.
  var CAT_ICON = {
    "Renda": "i-renda",
    "Faturas": "i-faturas",
    "Supermercado": "i-supermercado",
    "Transportes / combustível": "i-transportes",
    "Saúde": "i-saude",
    "Outros necessários": "i-outros-necessarios",
    "Comer fora / cafés": "i-comer",
    "Hobbies": "i-hobbies",
    "Concertos / cultura": "i-concertos",
    "Roupa / acessórios": "i-roupa",
    "Viagens": "i-viagens",
    "Outros queros": "i-outros-queros",
  };
  var CAT_STYLE = {
    "Renda": { bg: "var(--renda)", fg: "#A74F2A" },
    "Faturas": { bg: "var(--faturas)", fg: "#8A6414" },
    "Supermercado": { bg: "var(--super)", fg: "#B02A44" },
    "Transportes / combustível": { bg: "var(--transp)", fg: "#2B5F8F" },
    "Saúde": { bg: "var(--saude)", fg: "#1F7A63" },
    "Outros necessários": { bg: "var(--box)", fg: "#6B4FA1" },
    "Comer fora / cafés": { bg: "var(--comer)", fg: "#9A5B1E" },
    "Hobbies": { bg: "var(--hobbies)", fg: "#4C772D" },
    "Concertos / cultura": { bg: "var(--concert)", fg: "#B02A5E" },
    "Roupa / acessórios": { bg: "var(--roupa)", fg: "#42509E" },
    "Viagens": { bg: "var(--viagens)", fg: "#14736B" },
    "Outros queros": { bg: "var(--queros)", fg: "#896711" },
  };
  function catStyle(name) {
    return CAT_STYLE[name] || { bg: "var(--box)", fg: "#26215C" };
  }
  function catIcon(name) { return CAT_ICON[name] || "i-outros-queros"; }
  function svgUse(id) {
    var holder = document.createElement("span");
    holder.innerHTML = '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
    return holder;
  }

  var els = {
    viewHome: document.getElementById("viewHome"),
    viewAdd: document.getElementById("viewAdd"),
    viewHistory: document.getElementById("viewHistory"),
    viewSettings: document.getElementById("settingsScreen"),
    form: document.getElementById("quickAdd"),
    addTitle: document.getElementById("addTitle"),
    modeExpense: document.getElementById("modeExpense"),
    modeIncome: document.getElementById("modeIncome"),
    amount: document.getElementById("amount"),
    amountVal: document.getElementById("amountVal"),
    amountLabel: document.getElementById("amountLabel"),
    amountLabel2: document.getElementById("amountLabel2"),
    amountVal2: document.getElementById("amountVal2"),
    amountError: document.getElementById("amountError"),
    currency: document.getElementById("currencySymbol"),
    stepAmount: document.getElementById("stepAmount"),
    stepDetails: document.getElementById("stepDetails"),
    continueBtn: document.getElementById("continueBtn"),
    amountSummary: document.getElementById("amountSummary"),
    keypad: document.getElementById("keypad"),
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
    homeStatus: document.querySelector(".statusbar"),
    hero: document.querySelector(".hero"),
    heroPiggyWrap: document.getElementById("heroPiggyWrap"),
    monthLabel: document.getElementById("monthLabel"),
    ganhosSub: document.getElementById("ganhosSub"),
    limitLine: document.getElementById("limitLine"),
    saveBtn: document.getElementById("saveBtn"),
    saveLabel: document.getElementById("saveLabel"),
    sumGanhos: document.getElementById("sumGanhos"),
    sumTenhos: document.getElementById("sumTenhos"),
    sumQueros: document.getElementById("sumQueros"),
    openSettings: document.getElementById("openSettings"),
    settingsBack: document.getElementById("settingsBack"),
    addBack: document.getElementById("addBack"),
    historyBack: document.getElementById("historyBack"),
    viewAllBtn: document.getElementById("viewAllBtn"),
    newExpenseBtn: document.getElementById("newExpenseBtn"),
    newIncomeBtn: document.getElementById("newIncomeBtn"),
    entryList: document.getElementById("entryList"),
    recentList: document.getElementById("recentList"),
    historySub: document.getElementById("historySub"),
    emptyState: document.getElementById("emptyState"),
    emptyHistory: document.getElementById("emptyHistory"),
    connDot: document.getElementById("connDot"),
    connLine: document.getElementById("connLine"),
    connWhen: document.getElementById("connWhen"),
    connHelp: document.getElementById("connHelp"),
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
    dangerCard: document.getElementById("dangerCard"),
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

  // ---------- formatação pt-PT ----------

  var NNBSP = " "; // espaço simples (os valores são nowrap)
  function groupInt(intPart) {
    return String(intPart).replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
  }
  function fmtNum(amount) {
    var parts = Number(amount || 0).toFixed(2).split(".");
    return groupInt(parts[0]) + "," + parts[1];
  }
  function fmtCents(cents) {
    var intPart = Math.floor(cents / 100);
    var dec = String(cents % 100).padStart(2, "0");
    return groupInt(intPart) + "," + dec;
  }
  function fmtMoney(amount) {
    return fmtNum(amount) + " " + (CFG.currencySymbol || "€");
  }

  // Nomes de meses/dias em pt-PT fixos na app (não dependem dos
  // dados de locale do aparelho, que variam entre Safari e Chrome).
  var MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez"];
  var WEEKDAYS_LONG = ["domingo", "segunda-feira", "terça-feira", "quarta-feira",
    "quinta-feira", "sexta-feira", "sábado"];
  var WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

  function dateParts(iso) {
    var p = String(iso || "").split("-");
    if (p.length !== 3) return null;
    var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    return { y: y, m: m, d: d, wd: new Date(y, m - 1, d).getDay() };
  }
  function monthNameLong() {
    return MONTHS_LONG[CORE.todayParts().m - 1];
  }
  function relativeDay(iso) {
    var parts = dateParts(iso);
    if (!parts) return CORE.fmtDate(iso);
    var date = new Date(parts.y, parts.m - 1, parts.d);
    var t = CORE.todayParts();
    var today = new Date(t.y, t.m - 1, t.d);
    var diff = Math.round((date - today) / 86400000);
    if (diff === 0) return "hoje";
    if (diff === -1) return "ontem";
    if (diff === 1) return "amanhã";
    return WEEKDAYS_LONG[parts.wd] + ", " + parts.d + " " + MONTHS_SHORT[parts.m - 1];
  }

  // ---------- navegação entre ecrãs ----------

  var views = {
    home: els.viewHome,
    add: els.viewAdd,
    history: els.viewHistory,
    settings: els.viewSettings,
  };
  function showView(name) {
    Object.keys(views).forEach(function (key) {
      views[key].hidden = key !== name;
    });
    window.scrollTo(0, 0);
    if (name === "home") CORE.refreshMonth();
    renderDynamic();
  }

  function showStep(n) {
    var details = n === 2;
    els.stepAmount.hidden = details;
    els.stepDetails.hidden = !details;
    window.scrollTo(0, 0);
  }

  els.openSettings.addEventListener("click", function () { showView("settings"); });
  els.settingsBack.addEventListener("click", function () { showView("home"); });
  els.addBack.addEventListener("click", function () {
    if (!els.stepDetails.hidden) showStep(1);
    else showView("home");
  });
  els.continueBtn.addEventListener("click", function () {
    if (!CORE.parseAmount(els.amount.value)) {
      els.amountError.hidden = false;
      return;
    }
    els.amountError.hidden = true;
    showStep(2);
  });
  els.amountSummary.addEventListener("click", function () { showStep(1); });
  els.historyBack.addEventListener("click", function () { showView("home"); });
  els.viewAllBtn.addEventListener("click", function () { showView("history"); });
  els.newExpenseBtn.addEventListener("click", function () {
    setMode("expense");
    showStep(1);
    showView("add");
  });
  els.newIncomeBtn.addEventListener("click", function () {
    setMode("income");
    showStep(1);
    showView("add");
  });

  // ---------- modo Gasto/Ganho ----------

  function setMode(mode) {
    state.mode = mode === "income" ? "income" : "expense";
    var income = state.mode === "income";
    els.modeExpense.className = "sw" + (!income ? " on-gas" : " dim");
    els.modeIncome.className = "sw" + (income ? " on-gan" : " dim");
    els.modeExpense.setAttribute("aria-pressed", String(!income));
    els.modeIncome.setAttribute("aria-pressed", String(income));
    els.addTitle.textContent = income ? "Novo ganho" : "Novo gasto";
    els.categoryBlock.hidden = income;
    els.amountLabel.textContent = income ? "Quanto entrou?" : "Quanto foi?";
    els.amountLabel2.textContent = income ? "Quanto entrar?" : "Quanto foi?";
    els.descLabel.textContent = income ? "De onde veio?" : "Descrição";
    els.description.placeholder = income ? "De onde veio? (opcional)" : "Descrição (opcional)";
    els.description.setAttribute("aria-label", income ? "De onde veio?" : "Descrição");
    els.saveLabel.textContent = income ? "Guardar ganho" : "Guardar gasto";
  }

  els.modeExpense.addEventListener("click", function () { setMode("expense"); });
  els.modeIncome.addEventListener("click", function () { setMode("income"); });

  // ---------- valor: teclado próprio de cêntimos ----------

  function centsNow() {
    var v = CORE.parseAmount(els.amount.value);
    return v ? Math.round(v * 100) : 0;
  }
  function renderAmount() {
    els.amountVal.textContent = fmtCents(centsNow());
    els.amountVal2.textContent = fmtCents(centsNow()) + " €";
  }
  function setCents(cents) {
    var c = Math.max(0, Math.min(MAX_CENTS, Math.round(cents)));
    els.amount.value = c === 0 ? "" : fmtCents(c);
    renderAmount();
  }
  function keyDigit(d) {
    var next = String(centsNow()) + String(d);
    if (next.length > 8) return;
    setCents(parseInt(next, 10) || 0);
  }
  function keyBack() { setCents(Math.floor(centsNow() / 10)); }

  els.keypad.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest("[data-key]") : null;
    if (!btn) return;
    var key = btn.getAttribute("data-key");
    if (key === "back") keyBack();
    else if (key === "clear") setCents(0);
    else keyDigit(key);
  });
  // Teclado físico (telemóvel usa o teclado próprio acima).
  document.addEventListener("keydown", function (e) {
    if (els.viewAdd.hidden || els.stepAmount.hidden) return;
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (/^[0-9]$/.test(e.key)) keyDigit(e.key);
    else if (e.key === "Backspace") keyBack();
  });

  // ---------- render: categorias ----------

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
      var label = document.createElement("span");
      label.className = "grouplabel " + (box.key === "TENHOS" ? "t" : "q");
      label.textContent = box.title;
      els.categoryGroups.appendChild(label);

      var grid = document.createElement("div");
      grid.className = "grid";
      cats.forEach(function (cat) {
        var style = catStyle(cat.name);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tile" + (cat.name === state.category ? " sel" : "");
        btn.setAttribute("aria-pressed", String(cat.name === state.category));
        btn.style.background = style.bg;
        btn.style.setProperty("--tilefg", style.fg);
        if (cat.name === state.category) {
          var badge = document.createElement("span");
          badge.className = "checkb";
          badge.innerHTML = '<svg aria-hidden="true"><use href="#i-check"/></svg>';
          btn.appendChild(badge);
        }
        btn.appendChild(svgUse(catIcon(cat.name)));
        var nameEl = document.createElement("span");
        nameEl.className = "tl";
        nameEl.textContent = cat.name;
        btn.appendChild(nameEl);
        btn.addEventListener("click", function () {
          state.category = cat.name;
          CORE.saveLastSelection(cat.name);
          renderChips();
        });
        grid.appendChild(btn);
      });
      els.categoryGroups.appendChild(grid);
    });
  }

  // ---------- render: mês (Sheet quando ligada) ----------

  function renderMonthSummary() {
    var ov = CORE.getMonthOverview();
    var t = CORE.todayParts();
    els.monthLabel.textContent = (monthNameLong() + " " + t.y).toUpperCase();
    var ganhosText = fmtNum(ov.ganhos || 0);
    els.sumGanhos.textContent = ganhosText + " €";
    els.hero.classList.toggle("many", ganhosText.length > 10);
    els.ganhosSub.textContent = ov.incomeKnown
      ? "Ganhos de " + monthNameLong()
      : "Ganhos ainda por registar";
    els.sumTenhos.innerHTML = fmtNum(ov.tenhosGasto) + " <small>€</small>";
    els.sumQueros.innerHTML = fmtNum(ov.querosGasto) + " <small>€</small>";

    var parts = [];
    if (ov.incomeKnown && ov.querosLimite !== null && ov.querosLimite > 0) {
      var pct = Math.round((ov.querosGasto / ov.querosLimite) * 100);
      parts.push("Queros a <b>" + pct + "%</b> do limite · " +
        (pct <= 100 ? "tudo dentro do previsto" : "um bocadinho acima — sem problema"));
    }
    if (ov.pctPoupada !== null && ov.pctPoupada !== undefined) {
      parts.push("poupança possível: <b>" + Math.round(ov.pctPoupada * 100) + "%</b>");
    }
    if (parts.length) {
      els.limitLine.innerHTML = parts.join(" · ");
      els.limitLine.hidden = false;
    } else {
      els.limitLine.textContent = "";
      els.limitLine.hidden = true;
    }
  }

  // ---------- render: registos ----------

  function entryRow(entry, deletable) {
    var li = document.createElement("li");
    li.className = "row";
    var income = CORE.isIncome(entry);

    var bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.setAttribute("aria-hidden", "true");
    if (income) {
      bubble.style.background = "var(--sun)";
      var euro = document.createElement("span");
      euro.className = "euro";
      euro.textContent = "€";
      bubble.appendChild(euro);
    } else {
      var style = catStyle(entry.category);
      bubble.style.background = style.bg;
      bubble.style.color = style.fg;
      bubble.appendChild(svgUse(catIcon(entry.category)));
    }

    var main = document.createElement("div");
    main.className = "meta";
    var title = document.createElement("div");
    title.className = "t1";
    title.textContent = income ? (entry.description || "Ganho") : (entry.category || "Gasto");
    main.appendChild(title);
    var subrow = document.createElement("div");
    subrow.className = "t2row";
    var tag = document.createElement("span");
    if (income) {
      tag.className = "tag g";
      tag.textContent = "Ganho";
      subrow.appendChild(tag);
    } else if (entry.box) {
      tag.className = "tag " + (entry.box === "QUEROS" ? "q" : "t");
      tag.textContent = entry.box;
      subrow.appendChild(tag);
    }
    var sub = document.createElement("span");
    sub.className = "t2";
    var subParts = [];
    if (!income && entry.description) subParts.push(entry.description);
    subParts.push(relativeDay(entry.date));
    sub.textContent = subParts.join(" · ");
    subrow.appendChild(sub);
    main.appendChild(subrow);

    var right = document.createElement("div");
    right.className = "row-right";
    var amt = document.createElement("div");
    amt.className = "amt" + (income ? " ganho" : "");
    amt.innerHTML = (income ? "+" : "−") + fmtNum(entry.amount) + " <small>€</small>";
    right.appendChild(amt);

    if (CORE.needsSync(entry)) {
      var pill = document.createElement("span");
      pill.className = "pendpill";
      pill.textContent = entry.syncError ? "por enviar" : "a enviar…";
      pill.title = entry.syncError || "A aguardar sincronização com a Sheet";
      right.appendChild(pill);
    }

    li.appendChild(bubble);
    li.appendChild(main);
    li.appendChild(right);
    if (deletable) {
      var del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.setAttribute("aria-label", "Apagar registo");
      del.innerHTML = '<svg aria-hidden="true"><use href="#i-bin"/></svg>';
      del.addEventListener("click", function () { deleteEntry(entry.id); });
      li.appendChild(del);
    }
    return li;
  }

  function renderEntries() {
    var all = CORE.getEntries();
    els.recentList.innerHTML = "";
    all.slice(0, 6).forEach(function (entry) {
      els.recentList.appendChild(entryRow(entry));
    });
    els.entryList.innerHTML = "";
    all.forEach(function (entry) {
      els.entryList.appendChild(entryRow(entry, true));
    });
    els.emptyState.hidden = all.length > 0;
    els.emptyHistory.hidden = all.length > 0;
    els.historySub.textContent = all.length
      ? all.length + (all.length === 1 ? " registo guardado" : " registos guardados")
      : "";
  }

  function setStatusLineMode(tappable) {
    els.homeStatus.classList.toggle("line", tappable);
    els.homeStatus.classList.toggle("tap", tappable);
    if (tappable) {
      els.homeStatus.setAttribute("role", "button");
      els.homeStatus.setAttribute("tabindex", "0");
      els.homeStatus.setAttribute("aria-label", "Ligar a tua Sheet nos Ajustes");
    } else {
      els.homeStatus.removeAttribute("role");
      els.homeStatus.removeAttribute("tabindex");
      els.homeStatus.removeAttribute("aria-label");
    }
  }

  function renderSyncStatus() {
    if (!CORE.endpoint()) {
      els.syncStatus.textContent =
        "Ainda não ligaste a tua Sheet — toca para ligar";
      els.retrySync.hidden = true;
      els.homeStatus.classList.remove("erro");
      setStatusLineMode(true);
      return;
    }
    var pending = CORE.pendingWork();
    if (pending === 0) {
      els.syncStatus.textContent = "Sincronizado com a Sheet ✓";
      els.retrySync.hidden = true;
      els.homeStatus.classList.remove("erro");
      setStatusLineMode(true);
      return;
    }
    setStatusLineMode(false);
    var entryPending = CORE.pendingEntryCount();
    var waiting = entryPending === 0
      ? "Apagamento a confirmar na Sheet…"
      : entryPending + (entryPending === 1
          ? " registo a aguardar sincronização…"
          : " registos a aguardar sincronização…");
    var err = CORE.getLastSyncError();
    els.syncStatus.textContent = err ? err + " (" + waiting + ")" : waiting;
    els.retrySync.hidden = false;
    els.homeStatus.classList.toggle("erro", !!err);
  }

  els.homeStatus.addEventListener("click", function () {
    if (!CORE.endpoint()) showView("settings");
  });
  els.homeStatus.addEventListener("keydown", function (ev) {
    if (!CORE.endpoint() && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      showView("settings");
    }
  });

  function renderConnCard() {
    if (els.dangerCard) els.dangerCard.hidden = !CORE.endpoint();
    if (CORE.endpoint()) {
      els.connDot.className = "live on";
      els.connLine.textContent = "Ligada!";
      var pending = CORE.pendingWork();
      els.connWhen.textContent = pending
        ? pending + (pending === 1 ? " por enviar" : " por enviar")
        : "tudo enviado";
      els.connHelp.textContent = "Os registos vão para a tua Google Sheet logo a seguir a guardares.";
    } else {
      els.connDot.className = "live";
      els.connLine.textContent = "Sem ligação";
      els.connWhen.textContent = "só neste telemóvel";
      els.connHelp.textContent = "Liga a tua Google Sheet e os registos vão para lá logo a seguir a guardares.";
    }
  }

  function renderDynamic() {
    renderMonthSummary();
    renderEntries();
    renderSyncStatus();
    renderConnCard();
    updateDateBtn();
  }

  function renderAll() {
    renderChips();
    renderDynamic();
  }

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

  // ---------- piggy celebra um guardar ----------

  function celebratePiggy() {
    var wrap = els.heroPiggyWrap;
    if (!wrap) return;
    wrap.classList.remove("hop");
    void wrap.offsetWidth; // reinicia a animação
    wrap.classList.add("hop");
    setTimeout(function () { wrap.classList.remove("hop"); }, 750);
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
    var parts = dateParts(v);
    if (v === CORE.todayISO()) {
      els.dateBtnLabel.textContent =
        "Hoje · " + parts.d + " " + MONTHS_SHORT[parts.m - 1];
    } else {
      els.dateBtnLabel.textContent =
        WEEKDAYS_SHORT[parts.wd] + " · " + parts.d + " " + MONTHS_SHORT[parts.m - 1];
    }
    var year = parseInt(v.slice(0, 4), 10);
    var sheetYear = CORE.getSheetYear(); // lido da Sheet; null = ainda não se sabe
    if (sheetYear && year !== sheetYear) {
      els.yearWarning.textContent =
        "A tua Sheet está no ano " + sheetYear +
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

    els.amount.value = "";
    renderAmount();
    els.description.value = "";
    fillToday();
    showStep(1);

    showView("home");
    celebratePiggy();
    showToast("Guardado ✓", function () {
      CORE.removeEntry(entry.id);
    });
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
    CORE.refreshMonth();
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
        CORE.refreshMonth();
      } else {
        renderConnectionStatus("Não respondeu como devia: " + result.error);
      }
      renderDynamic();
    });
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
  setCents(0);
  fillToday();
  fillConnectionInputs();
  renderAll();
  renderConnectionStatus();
  if (importedConnection) showToast("Sheet ligada ✓ — novos registos vão para lá.");
  maybeShowInstallHint();
  if (CORE.endpoint()) {
    CORE.flushAll();
    CORE.refreshYear();
    CORE.refreshMonth();
  }
  window.addEventListener("online", function () { CORE.flushAll(); });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline opcional */ });
    });
  }
})();
