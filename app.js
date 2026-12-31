// O meu dinheiro — ecrã Bolso (camada de interface).
// Dados, armazenamento e sincronização vivem em core.js
// (window.JoaninasCore); este ficheiro só desenha e liga botões.
//
// Adicionar é uma folha de baixo em dois passos: passo 1 = montante
// num teclado próprio de cêntimos (1, 2, 5, 0 = 12,50 €) + Continuar;
// passo 2 = resumo do montante (tocar volta ao passo 1), as 12
// categorias todas visíveis, descrição, data e Guardar. O teclado
// do sistema nunca abre para o valor, por isso nunca cobre nada.

(function () {
  "use strict";

  var CORE = window.JoaninasCore;
  var CFG = window.JOANINAS_CONFIG || {};
  var HINT_KEY = "joaninas.installHintDismissed.v1";
  var MAX_CENTS = 99999999; // 999 999,99 €

  var BOXES = [
    { key: "TENHOS", title: "Tenhos", hint: "essenciais" },
    { key: "QUEROS", title: "Queros", hint: "os extras" },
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
    "Renda": { bg: "var(--renda)", fg: "#B4552E" },
    "Faturas": { bg: "var(--faturas)", fg: "#8A6414" },
    "Supermercado": { bg: "var(--super)", fg: "#B02A44" },
    "Transportes / combustível": { bg: "var(--transp)", fg: "#2B5F8F" },
    "Saúde": { bg: "var(--saude)", fg: "#1F7A63" },
    "Outros necessários": { bg: "var(--box)", fg: "#6B4FA1" },
    "Comer fora / cafés": { bg: "var(--comer)", fg: "#9A5B1E" },
    "Hobbies": { bg: "var(--hobbies)", fg: "#4E7A2E" },
    "Concertos / cultura": { bg: "var(--concert)", fg: "#B02A5E" },
    "Roupa / acessórios": { bg: "var(--roupa)", fg: "#42509E" },
    "Viagens": { bg: "var(--viagens)", fg: "#14736B" },
    "Outros queros": { bg: "var(--queros)", fg: "#9A7414" },
  };
  function catStyle(name) {
    return CAT_STYLE[name] || { bg: "var(--box)", fg: "#475467" };
  }
  function catIcon(name) { return CAT_ICON[name] || "i-outros-queros"; }
  function boxTitle(boxKey) {
    return boxKey === "QUEROS" ? "Queros" : "Tenhos";
  }
  function svgUse(id) {
    var holder = document.createElement("span");
    holder.innerHTML = '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
    return holder;
  }

  var els = {
    viewHome: document.getElementById("viewHome"),
    viewHistory: document.getElementById("viewHistory"),
    viewSheet: document.getElementById("sheetScreen"),
    tabHome: document.getElementById("tabHome"),
    tabHistory: document.getElementById("tabHistory"),
    tabAdd: document.getElementById("tabAdd"),
    openSettings: document.getElementById("openSettings"),
    brandSub: document.getElementById("brandSub"),
    addOverlay: document.getElementById("addOverlay"),
    addDim: document.getElementById("addDim"),
    addClose: document.getElementById("addClose"),
    form: document.getElementById("quickAdd"),
    addTitle: document.getElementById("addTitle"),
    sheetSub: document.getElementById("sheetSub"),
    modeExpense: document.getElementById("modeExpense"),
    modeIncome: document.getElementById("modeIncome"),
    amount: document.getElementById("amount"),
    amountVal: document.getElementById("amountVal"),
    amountVal2: document.getElementById("amountVal2"),
    selSummary: document.getElementById("selSummary"),
    amountError: document.getElementById("amountError"),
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
    homeStatus: document.getElementById("homeStatus"),
    ganhosPlus: document.getElementById("ganhosPlus"),
    sumGanhos: document.getElementById("sumGanhos"),
    sumTenhos: document.getElementById("sumTenhos"),
    sumQueros: document.getElementById("sumQueros"),
    tenhosLimite: document.getElementById("tenhosLimite"),
    querosLimite: document.getElementById("querosLimite"),
    tenhosTrack: document.getElementById("tenhosTrack"),
    querosTrack: document.getElementById("querosTrack"),
    tenhosBar: document.getElementById("tenhosBar"),
    querosBar: document.getElementById("querosBar"),
    sobraRow: document.getElementById("sobraRow"),
    sobraVal: document.getElementById("sobraVal"),
    savedPill: document.getElementById("savedPill"),
    monthBtn: document.getElementById("monthBtn"),
    monthBtnLabel: document.getElementById("monthBtnLabel"),
    monthOverlay: document.getElementById("monthOverlay"),
    monthDim: document.getElementById("monthDim"),
    monthGrid: document.getElementById("monthGrid"),
    monthYearLabel: document.getElementById("monthYearLabel"),
    monthPrevYear: document.getElementById("monthPrevYear"),
    monthNextYear: document.getElementById("monthNextYear"),
    saveBtn: document.getElementById("saveBtn"),
    saveLabel: document.getElementById("saveLabel"),
    entryList: document.getElementById("entryList"),
    recentList: document.getElementById("recentList"),
    historySub: document.getElementById("historySub"),
    emptyState: document.getElementById("emptyState"),
    emptyHistory: document.getElementById("emptyHistory"),
    connDot: document.getElementById("connDot"),
    connLine: document.getElementById("connLine"),
    connWhen: document.getElementById("connWhen"),
    connHelp: document.getElementById("connHelp"),
    dangerCard: document.getElementById("dangerCard"),
    dangerKick: document.getElementById("dangerKick"),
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
    viewMonthKey: CORE.currentMonthKey(),
    pickerYear: Number(CORE.currentMonthKey().slice(0, 4)),
  };

  function loadHintDismissed() {
    try { return localStorage.getItem(HINT_KEY) === "true"; } catch (e) { return false; }
  }
  function saveHintDismissed() {
    try { localStorage.setItem(HINT_KEY, "true"); } catch (e) { /* sem acesso */ }
  }

  // ---------- formatação pt-PT ----------

  function groupInt(intPart) {
    return String(intPart).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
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

  // Nomes de meses/dias em pt-PT fixos na app (não dependem dos
  // dados de locale do aparelho, que variam entre Safari e Chrome).
  var MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez"];
  var WEEKDAYS_LONG = ["domingo", "segunda-feira", "terça-feira", "quarta-feira",
    "quinta-feira", "sexta-feira", "sábado"];
  var WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function dateParts(iso) {
    var p = String(iso || "").split("-");
    if (p.length !== 3) return null;
    var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    return { y: y, m: m, d: d, wd: new Date(y, m - 1, d).getDay() };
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
  function ledgerDay(iso) {
    var parts = dateParts(iso);
    if (!parts) return CORE.fmtDate(iso);
    return parts.d + " " + MONTHS_SHORT[parts.m - 1];
  }

  // ---------- navegação (tabs + folha de adicionar) ----------

  var views = {
    home: els.viewHome,
    history: els.viewHistory,
    sheet: els.viewSheet,
  };
  var tabByView = { home: els.tabHome, history: els.tabHistory };
  function showView(name) {
    Object.keys(views).forEach(function (key) {
      views[key].hidden = key !== name;
      if (tabByView[key]) tabByView[key].classList.toggle("on", key === name);
    });
    window.scrollTo(0, 0);
    if (name === "home") CORE.refreshMonth(state.viewMonthKey);
    renderDynamic();
  }

  els.tabHome.addEventListener("click", function () { showView("home"); });
  els.tabHistory.addEventListener("click", function () { showView("history"); });
  els.openSettings.addEventListener("click", function () { showView("sheet"); });
  els.tabAdd.addEventListener("click", function () {
    setMode("expense");
    showStep(1);
    els.addOverlay.hidden = false;
    document.body.style.overflow = "hidden";
  });
  function closeAdd() {
    els.addOverlay.hidden = true;
    document.body.style.overflow = "";
    showStep(1);
  }
  els.addClose.addEventListener("click", closeAdd);
  els.addDim.addEventListener("click", closeAdd);

  function showStep(n) {
    var details = n === 2;
    els.stepAmount.hidden = details;
    els.stepDetails.hidden = !details;
  }

  els.continueBtn.addEventListener("click", function () {
    if (!CORE.parseAmount(els.amount.value)) {
      els.amountError.hidden = false;
      return;
    }
    els.amountError.hidden = true;
    showStep(2);
  });
  els.amountSummary.addEventListener("click", function () { showStep(1); });

  // ---------- seletor de mês ----------

  function renderMonthGrid() {
    els.monthYearLabel.textContent = String(state.pickerYear);
    els.monthGrid.innerHTML = "";
    MONTHS_LONG.forEach(function (name, idx) {
      var key = state.pickerYear + "-" + String(idx + 1).padStart(2, "0");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = cap(name);
      if (key === state.viewMonthKey) btn.className = "sel";
      btn.addEventListener("click", function () {
        state.viewMonthKey = key;
        els.monthOverlay.hidden = true;
        CORE.refreshMonth(key);
        renderDynamic();
      });
      els.monthGrid.appendChild(btn);
    });
  }
  els.monthBtn.addEventListener("click", function () {
    state.pickerYear = Number(state.viewMonthKey.slice(0, 4));
    renderMonthGrid();
    els.monthOverlay.hidden = false;
  });
  els.monthDim.addEventListener("click", function () { els.monthOverlay.hidden = true; });
  els.monthPrevYear.addEventListener("click", function () {
    state.pickerYear -= 1;
    renderMonthGrid();
  });
  els.monthNextYear.addEventListener("click", function () {
    state.pickerYear += 1;
    renderMonthGrid();
  });

  // ---------- modo Gasto/Ganho ----------

  function updateSelSummary() {
    if (state.mode === "income") {
      els.selSummary.textContent = "Ganho";
      return;
    }
    var cat = null;
    CORE.categories.forEach(function (c) { if (c.name === state.category) cat = c; });
    var box = cat ? boxTitle(cat.box) : "Tenhos";
    els.selSummary.innerHTML = "";
    els.selSummary.appendChild(document.createTextNode((state.category || "") + " · "));
    var b = document.createElement("b");
    b.textContent = box;
    els.selSummary.appendChild(b);
  }

  function setMode(mode) {
    state.mode = mode === "income" ? "income" : "expense";
    var income = state.mode === "income";
    els.modeExpense.className = !income ? "on" : "";
    els.modeIncome.className = income ? "on ganho" : "";
    els.modeExpense.setAttribute("aria-pressed", String(!income));
    els.modeIncome.setAttribute("aria-pressed", String(income));
    els.addTitle.textContent = income ? "Novo ganho" : "Novo gasto";
    els.categoryBlock.hidden = income;
    els.descLabel.textContent = income ? "De onde veio?" : "Descrição";
    els.description.placeholder = income ? "De onde veio? (opcional)" : "Descrição (opcional)";
    els.description.setAttribute("aria-label", income ? "De onde veio?" : "Descrição");
    els.saveLabel.textContent = income ? "Guardar ganho" : "Guardar gasto";
    updateSelSummary();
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
    if (els.addOverlay.hidden || els.stepAmount.hidden) return;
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
      var label = document.createElement("div");
      label.className = "grouplab " + (box.key === "TENHOS" ? "t" : "q");
      var b = document.createElement("b");
      b.textContent = box.key;
      var hint = document.createElement("span");
      hint.textContent = box.hint;
      label.appendChild(b);
      label.appendChild(hint);
      els.categoryGroups.appendChild(label);

      var grid = document.createElement("div");
      grid.className = "grid";
      cats.forEach(function (cat) {
        var style = catStyle(cat.name);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tile" + (cat.name === state.category ? " sel" : "");
        btn.setAttribute("aria-pressed", String(cat.name === state.category));
        if (cat.name === state.category) {
          var badge = document.createElement("span");
          badge.className = "checkb";
          badge.innerHTML = '<svg aria-hidden="true"><use href="#i-check"/></svg>';
          btn.appendChild(badge);
        }
        var sq = document.createElement("span");
        sq.className = "sq";
        sq.style.background = style.bg;
        sq.style.color = style.fg;
        sq.appendChild(svgUse(catIcon(cat.name)));
        btn.appendChild(sq);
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
    updateSelSummary();
  }

  // ---------- render: mês (Sheet quando ligada) ----------

  function barPct(gasto, limite) {
    if (limite === null || limite <= 0) return 0;
    return Math.max(0, Math.min(100, (gasto / limite) * 100));
  }

  function renderMonthSummary() {
    var ov = CORE.getMonthOverview(state.viewMonthKey);
    var parts = state.viewMonthKey.split("-");
    var y = Number(parts[0]), m = Number(parts[1]);
    els.brandSub.textContent = cap(MONTHS_LONG[m - 1]) + " " + y;
    els.monthBtnLabel.textContent = cap(MONTHS_LONG[m - 1]);

    els.ganhosPlus.hidden = !ov.incomeKnown;
    els.sumGanhos.textContent = fmtNum(ov.ganhos || 0) + " €";

    els.sumTenhos.textContent = fmtNum(ov.tenhosGasto) + " €";
    els.sumQueros.textContent = fmtNum(ov.querosGasto) + " €";
    els.tenhosLimite.textContent = ov.tenhosLimite !== null ? "limite " + fmtNum(ov.tenhosLimite) + " €" : "";
    els.querosLimite.textContent = ov.querosLimite !== null ? "limite " + fmtNum(ov.querosLimite) + " €" : "";
    els.tenhosTrack.hidden = ov.tenhosLimite === null;
    els.querosTrack.hidden = ov.querosLimite === null;
    els.tenhosBar.style.width = barPct(ov.tenhosGasto, ov.tenhosLimite) + "%";
    els.querosBar.style.width = barPct(ov.querosGasto, ov.querosLimite) + "%";

    if (ov.incomeKnown && ov.poupancasPossivel !== null && ov.poupancasPossivel !== undefined) {
      els.sobraRow.hidden = false;
      els.sobraVal.textContent = fmtNum(ov.poupancasPossivel) + " €";
      var pct = (ov.ganhos > 0)
        ? ov.poupancasPossivel / ov.ganhos
        : ov.pctPoupada;
      if (pct !== null && pct !== undefined && isFinite(pct)) {
        var p = Math.round(pct * 100);
        els.savedPill.hidden = false;
        if (p >= 0) {
          els.savedPill.className = "savedpill";
          els.savedPill.textContent = p + "% poupado";
        } else {
          els.savedPill.className = "savedpill neg";
          els.savedPill.textContent = p + "% do ganho";
        }
      } else {
        els.savedPill.hidden = true;
      }
    } else {
      els.sobraRow.hidden = true;
    }
  }

  // ---------- render: registos ----------

  function entryRow(entry, deletable) {
    var li = document.createElement("li");
    li.className = "lrow";
    var income = CORE.isIncome(entry);

    var sq = document.createElement("div");
    sq.className = "sq";
    sq.setAttribute("aria-hidden", "true");
    if (income) {
      sq.style.background = "var(--mint-bg)";
      sq.style.color = "var(--mint-text)";
      var euro = document.createElement("span");
      euro.className = "num";
      euro.style.fontWeight = "700";
      euro.style.fontSize = "17px";
      euro.textContent = "€";
      sq.appendChild(euro);
    } else {
      var style = catStyle(entry.category);
      sq.style.background = style.bg;
      sq.style.color = style.fg;
      sq.appendChild(svgUse(catIcon(entry.category)));
    }

    var main = document.createElement("div");
    main.className = "meta";
    var title = document.createElement("div");
    title.className = "t1";
    title.textContent = income ? (entry.description || "Ganho") : (entry.category || "Gasto");
    main.appendChild(title);
    var sub = document.createElement("div");
    sub.className = "t2";
    var subParts = [];
    if (!income && entry.description) subParts.push(entry.description);
    subParts.push(ledgerDay(entry.date));
    sub.textContent = subParts.join(" · ");
    main.appendChild(sub);

    var right = document.createElement("div");
    right.className = "right";
    var amt = document.createElement("div");
    amt.className = "amt" + (income ? " ganho" : "");
    amt.innerHTML = (income ? "+" : "−") + fmtNum(entry.amount) + " <small>€</small>";
    right.appendChild(amt);
    var cx = document.createElement("div");
    if (income) {
      cx.className = "cx g";
      cx.textContent = "Ganho";
    } else if (entry.box) {
      cx.className = "cx" + (entry.box === "QUEROS" ? " q" : "");
      cx.textContent = boxTitle(entry.box);
    }
    if (cx.textContent) right.appendChild(cx);
    if (CORE.needsSync(entry)) {
      var pill = document.createElement("span");
      pill.className = "pendpill";
      pill.textContent = entry.syncError ? "por enviar" : "a enviar…";
      pill.title = entry.syncError || "A aguardar sincronização com a Sheet";
      right.appendChild(pill);
    }

    li.appendChild(sq);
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
    var monthEntries = all.filter(function (e) {
      return String(e.date).slice(0, 7) === state.viewMonthKey;
    });
    els.recentList.innerHTML = "";
    monthEntries.slice(0, 6).forEach(function (entry) {
      els.recentList.appendChild(entryRow(entry, false));
    });
    els.entryList.innerHTML = "";
    all.forEach(function (entry) {
      els.entryList.appendChild(entryRow(entry, true));
    });
    els.emptyState.hidden = monthEntries.length > 0;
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
      els.homeStatus.setAttribute("aria-label", "Ligar a tua Sheet");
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
    if (!CORE.endpoint()) showView("sheet");
  });
  els.homeStatus.addEventListener("keydown", function (ev) {
    if (!CORE.endpoint() && (ev.key === "Enter" || ev.key === " ")) {
      ev.preventDefault();
      showView("sheet");
    }
  });

  function renderConnCard() {
    var connected = !!CORE.endpoint();
    if (els.dangerCard) els.dangerCard.hidden = !connected;
    if (els.dangerKick) els.dangerKick.hidden = !connected;
    if (connected) {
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

  // ---------- data ----------

  function fillToday() {
    els.dateNative.value = CORE.todayISO();
    updateDateBtn();
  }

  function updateDateBtn() {
    var v = els.dateNative.value;
    if (!v) {
      els.dateBtnLabel.textContent = "Escolher data";
      els.sheetSub.textContent = "Escolhe uma data";
      els.yearWarning.hidden = true;
      return;
    }
    var parts = dateParts(v);
    if (v === CORE.todayISO()) {
      els.dateBtnLabel.textContent =
        "Hoje · " + parts.d + " " + MONTHS_SHORT[parts.m - 1];
      els.sheetSub.textContent =
        "Hoje · " + parts.d + " de " + MONTHS_LONG[parts.m - 1] + " de " + parts.y;
    } else {
      els.dateBtnLabel.textContent =
        WEEKDAYS_SHORT[parts.wd] + " · " + parts.d + " " + MONTHS_SHORT[parts.m - 1];
      els.sheetSub.textContent =
        WEEKDAYS_LONG[parts.wd] + ", " + parts.d + " de " + MONTHS_LONG[parts.m - 1] + " de " + parts.y;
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
      showStep(1);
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

    state.viewMonthKey = CORE.currentMonthKey();
    closeAdd();
    showView("home");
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
    CORE.refreshMonth(state.viewMonthKey);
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
        CORE.refreshMonth(state.viewMonthKey);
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
    if (!standalone && /iP(hone|ad|od)/.test(navigator.userAgent) && !loadHintDismissed()) {
      els.installHint.hidden = false;
    }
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
    CORE.refreshMonth(state.viewMonthKey);
  }
  window.addEventListener("online", function () { CORE.flushAll(); });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline opcional */ });
    });
  }
})();
