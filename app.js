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
    viewResumo: document.getElementById("viewResumo"),
    tabResumo: document.getElementById("tabResumo"),
    tabSettings: document.getElementById("tabSettings"),
    resumoSub: document.getElementById("resumoSub"),
    resumoModeMonth: document.getElementById("resumoModeMonth"),
    resumoModeYear: document.getElementById("resumoModeYear"),
    resumoPrev: document.getElementById("resumoPrev"),
    resumoNext: document.getElementById("resumoNext"),
    resumoPeriodText: document.getElementById("resumoPeriodText"),
    resumoUpdateNotice: document.getElementById("resumoUpdateNotice"),
    poupKick: document.getElementById("poupKick"),
    poupBig: document.getElementById("poupBig"),
    poupPctLine: document.getElementById("poupPctLine"),
    poupTrack: document.getElementById("poupTrack"),
    poupBar: document.getElementById("poupBar"),
    poupMetaLine: document.getElementById("poupMetaLine"),
    poupCols: document.getElementById("poupCols"),
    poupColGanhos: document.getElementById("poupColGanhos"),
    poupColTenhos: document.getElementById("poupColTenhos"),
    poupColQueros: document.getElementById("poupColQueros"),
    yLegendNeg: document.getElementById("yLegendNeg"),
    resumoMonthBody: document.getElementById("resumoMonthBody"),
    resumoYearBody: document.getElementById("resumoYearBody"),
    rTenhosVal: document.getElementById("rTenhosVal"),
    rTenhosBar: document.getElementById("rTenhosBar"),
    rTenhosLine: document.getElementById("rTenhosLine"),
    rQuerosVal: document.getElementById("rQuerosVal"),
    rQuerosBar: document.getElementById("rQuerosBar"),
    rQuerosLine: document.getElementById("rQuerosLine"),
    rCatMonth: document.getElementById("rCatMonth"),
    resumoCats: document.getElementById("resumoCats"),
    rYearGanhos: document.getElementById("rYearGanhos"),
    yearChart: document.getElementById("yearChart"),
    rYearAvgLine: document.getElementById("rYearAvgLine"),
    rYearTenhosVal: document.getElementById("rYearTenhosVal"),
    rYearTenhosLine: document.getElementById("rYearTenhosLine"),
    rYearQuerosVal: document.getElementById("rYearQuerosVal"),
    rYearQuerosLine: document.getElementById("rYearQuerosLine"),
    resumoCatsYear: document.getElementById("resumoCatsYear"),
    resumoCatsToggle: document.getElementById("resumoCatsToggle"),
    resumoCatsYearToggle: document.getElementById("resumoCatsYearToggle"),
    emObjetivo: document.getElementById("emObjetivo"),
    emGuardado: document.getElementById("emGuardado"),
    emFalta: document.getElementById("emFalta"),
    emNote: document.getElementById("emNote"),
    resumoSource: document.getElementById("resumoSource"),
    tabHome: document.getElementById("tabHome"),
    tabHistory: document.getElementById("tabHistory"),
    tabAdd: document.getElementById("tabAdd"),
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
    connectCode: document.getElementById("connectCode"),
    connectBtn: document.getElementById("connectBtn"),
    connectStatus: document.getElementById("connectStatus"),
  };

  var state = {
    mode: "expense", // Gasto/Ganho: só desta sessão, nunca guardado
    category: null,
    toastTimer: null,
    toastUndoFn: null,
    viewMonthKey: CORE.currentMonthKey(),
    pickerYear: Number(CORE.currentMonthKey().slice(0, 4)),
    pickerTarget: "home",
    resumoYear: CORE.getSheetYear() || Number(CORE.currentMonthKey().slice(0, 4)),
    resumoMonth: Number(CORE.currentMonthKey().slice(5, 7)),
    resumoMode: "month",
    resumoTouched: false,
    resumoNeedsUpdate: null,
    resumoCatsOpen: false,
    resumoYearCatsOpen: false,
  };

  function loadHintDismissed() {
    try { return localStorage.getItem(HINT_KEY) === "true"; } catch (e) { return false; }
  }
  function saveHintDismissed() {
    try { localStorage.setItem(HINT_KEY, "true"); } catch (e) { /* sem acesso */ }
  }

  // ---------- formatação pt-PT ----------

  function groupInt(intPart) {
    return String(intPart).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  }
  function fmtNum(amount) {
    var rounded = Math.round(Number(amount || 0) * 100) / 100;
    if (rounded === 0) rounded = 0; // nunca "-0,00"
    var parts = rounded.toFixed(2).split(".");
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
    resumo: els.viewResumo,
    history: els.viewHistory,
    sheet: els.viewSheet,
  };
  var tabByView = { home: els.tabHome, resumo: els.tabResumo,
    history: els.tabHistory, sheet: els.tabSettings };
  function showView(name) {
    Object.keys(views).forEach(function (key) {
      views[key].hidden = key !== name;
      if (tabByView[key]) tabByView[key].classList.toggle("on", key === name);
    });
    window.scrollTo(0, 0);
    if (name === "home") CORE.refreshMonth(state.viewMonthKey);
    if (name === "resumo") refreshResumo();
    renderDynamic();
  }

  els.tabHome.addEventListener("click", function () { showView("home"); });
  els.tabResumo.addEventListener("click", function () { showView("resumo"); });
  els.tabHistory.addEventListener("click", function () { showView("history"); });
  els.tabSettings.addEventListener("click", function () { showView("sheet"); });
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
        if (state.pickerTarget === "resumo") {
          state.resumoYear = state.pickerYear;
          state.resumoMonth = idx + 1;
          state.resumoTouched = true;
          els.monthOverlay.hidden = true;
          renderResumo();
          return;
        }
        state.viewMonthKey = key;
        els.monthOverlay.hidden = true;
        CORE.refreshMonth(key);
        renderDynamic();
      });
      els.monthGrid.appendChild(btn);
    });
  }
  els.monthBtn.addEventListener("click", function () {
    state.pickerTarget = "home";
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
    els.amountVal2.textContent = fmtCents(centsNow()) + "\u00A0€";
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
    els.sumGanhos.textContent = fmtNum(ov.ganhos || 0) + "\u00A0€";

    els.sumTenhos.textContent = fmtNum(ov.tenhosGasto) + "\u00A0€";
    els.sumQueros.textContent = fmtNum(ov.querosGasto) + "\u00A0€";
    els.tenhosLimite.textContent = ov.tenhosLimite !== null ? "limite " + fmtNum(ov.tenhosLimite) + "\u00A0€" : "";
    els.querosLimite.textContent = ov.querosLimite !== null ? "limite " + fmtNum(ov.querosLimite) + "\u00A0€" : "";
    els.tenhosTrack.hidden = ov.tenhosLimite === null;
    els.querosTrack.hidden = ov.querosLimite === null;
    els.tenhosBar.style.width = barPct(ov.tenhosGasto, ov.tenhosLimite) + "%";
    els.querosBar.style.width = barPct(ov.querosGasto, ov.querosLimite) + "%";

    if (ov.incomeKnown && ov.poupancasPossivel !== null && ov.poupancasPossivel !== undefined) {
      els.sobraRow.hidden = false;
      els.sobraVal.textContent = fmtNum(ov.poupancasPossivel) + "\u00A0€";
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
    amt.innerHTML = (income ? "+" : "−") + fmtNum(entry.amount) + "&nbsp;<small>€</small>";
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
    if (CORE.endpoint()) return;
    showView("sheet");
    setTimeout(function () { if (els.connectCode) els.connectCode.focus(); }, 60);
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

  // ---------- ecrã Resumo ----------
  //
  // Ligada: valores lidos do Resumo da Sheet (já calculados pelas
  // fórmulas dela), mais os registos por sincronizar. Sem ligação:
  // os registos do telemóvel, com a nota do que a Sheet acrescenta.

  function rMoney(v) { return fmtNum(v) + "\u00A0€"; }
  function rPct(frac) { return Math.round(frac * 100) + "%"; }

  function boxLine(gasto, limite, sobra, incomeKnown) {
    if (limite === null || limite === undefined) {
      return incomeKnown ? "limite: —" : "sem ganho registado neste período";
    }
    if (sobra < 0) return "limite " + rMoney(limite) + " · acima do limite em " + rMoney(-sobra);
    return "limite " + rMoney(limite) + " · sobra " + rMoney(sobra);
  }

  function catRowRes(cat, value) {
    var li = document.createElement("li");
    li.className = "lrow catrow" + (value > 0 ? "" : " zero");
    var sq = document.createElement("div");
    sq.className = "sq";
    sq.setAttribute("aria-hidden", "true");
    var style = catStyle(cat.name);
    sq.style.background = style.bg;
    sq.style.color = style.fg;
    sq.appendChild(svgUse(catIcon(cat.name)));
    var main = document.createElement("div");
    main.className = "meta";
    var title = document.createElement("div");
    title.className = "t1";
    title.textContent = cat.name;
    main.appendChild(title);
    var right = document.createElement("div");
    right.className = "right";
    var amt = document.createElement("div");
    amt.className = "amt";
    amt.innerHTML = (value > 0 ? "−" : "") + fmtNum(value) + "&nbsp;<small>€</small>";
    right.appendChild(amt);
    if (cat.box) {
      var cx = document.createElement("div");
      cx.className = "cx" + (cat.box === "QUEROS" ? " q" : "");
      cx.textContent = boxTitle(cat.box);
      right.appendChild(cx);
    }
    li.appendChild(sq); li.appendChild(main); li.appendChild(right);
    return li;
  }

  function fillCats(ul, cats, values, expanded, toggleEl) {
    ul.innerHTML = "";
    var pairs = cats.map(function (c, i) { return { c: c, v: values[i] || 0 }; });
    pairs.sort(function (a, b) { return b.v - a.v; });
    var shown = expanded ? pairs : pairs.filter(function (pr) { return pr.v > 0; });
    shown.forEach(function (pr) { ul.appendChild(catRowRes(pr.c, pr.v)); });
    if (toggleEl) {
      var hasHidden = shown.length < pairs.length;
      toggleEl.hidden = !hasHidden && !expanded;
      toggleEl.textContent = expanded ? "mostrar menos" : "ver todas";
    }
  }

  function renderResumo() {
    var data = CORE.getYearResumo(state.resumoYear);
    var monthMode = state.resumoMode === "month";
    els.resumoModeMonth.classList.toggle("on", monthMode);
    els.resumoModeYear.classList.toggle("on", !monthMode);
    els.resumoModeMonth.setAttribute("aria-selected", monthMode ? "true" : "false");
    els.resumoModeYear.setAttribute("aria-selected", monthMode ? "false" : "true");
    els.resumoMonthBody.hidden = !monthMode;
    els.resumoYearBody.hidden = monthMode;
    if (state.resumoNeedsUpdate) {
      els.resumoUpdateNotice.hidden = false;
      els.resumoUpdateNotice.textContent = state.resumoNeedsUpdate;
    } else {
      els.resumoUpdateNotice.hidden = true;
    }

    var mo = data.months[state.resumoMonth - 1];
    var totals = data.totals;
    var head = monthMode ? mo : totals;
    var label = monthMode
      ? cap(MONTHS_LONG[state.resumoMonth - 1]) + " " + state.resumoYear
      : String(state.resumoYear);
    els.resumoPeriodText.textContent = label;
    els.resumoSub.textContent = data.source === "sheet"
      ? "Valores da tua Sheet · " + state.resumoYear
      : "Valores deste telemóvel · " + state.resumoYear;

    // Cartão principal: poupança possível face ao objetivo.
    var poup = head.poupancasPossivel;
    var ganhos = head.ganhos || 0;
    var incomeKnown = monthMode ? mo.incomeKnown : (totals.poupancasPossivel !== null && totals.poupancasPossivel !== undefined);
    els.poupBig.textContent = (poup === null || poup === undefined) ? "—" : rMoney(poup);
    els.poupBig.classList.toggle("neg", poup !== null && poup !== undefined && poup < 0);
    if (poup !== null && poup !== undefined && ganhos > 0) {
      els.poupPctLine.textContent = rPct(poup / ganhos) + " do ganho";
    } else if (!incomeKnown) {
      els.poupPctLine.textContent = "sem ganho registado neste período";
    } else {
      els.poupPctLine.textContent = "sem ganho neste período";
    }
    var objetivo = head.poupObjetivo;
    if ((objetivo === null || objetivo === undefined) && incomeKnown && data.pcts &&
        data.pcts.poupancas !== null && data.pcts.poupancas !== undefined && ganhos > 0) {
      objetivo = ganhos * data.pcts.poupancas;
    }
    els.poupTrack.hidden = !(objetivo !== null && objetivo !== undefined && objetivo > 0);
    els.poupBar.style.width = (objetivo > 0 ? Math.max(0, Math.min(100, (poup || 0) / objetivo * 100)) : 0) + "%";
    if (objetivo === null || objetivo === undefined) {
      els.poupMetaLine.textContent = data.source === "sheet"
        ? "objetivo de poupança: —" : "liga a tua Sheet para veres o objetivo de poupança";
    } else if (poup === null || poup === undefined) {
      els.poupMetaLine.textContent = "objetivo de poupança: " + rMoney(objetivo);
    } else {
      var diff = poup - objetivo;
      els.poupMetaLine.textContent = "objetivo " + rMoney(objetivo) + " · " +
        (diff >= 0 ? "acima do objetivo em " + rMoney(diff) : "abaixo do objetivo em " + rMoney(-diff));
    }
    els.poupColGanhos.textContent = rMoney(ganhos);
    els.poupColTenhos.textContent = rMoney(head.tenhosGasto || 0);
    els.poupColQueros.textContent = rMoney(head.querosGasto || 0);

    if (monthMode) {
      els.rCatMonth.textContent = cap(MONTHS_LONG[state.resumoMonth - 1]);
      els.rTenhosVal.textContent = rMoney(mo.tenhosGasto || 0);
      els.rQuerosVal.textContent = rMoney(mo.querosGasto || 0);
      els.rTenhosBar.parentNode.hidden = mo.tenhosLimite === null;
      els.rQuerosBar.parentNode.hidden = mo.querosLimite === null;
      els.rTenhosBar.style.width = barPct(mo.tenhosGasto, mo.tenhosLimite) + "%";
      els.rQuerosBar.style.width = barPct(mo.querosGasto, mo.querosLimite) + "%";
      els.rTenhosLine.textContent = boxLine(mo.tenhosGasto, mo.tenhosLimite, mo.tenhosSobra, mo.incomeKnown);
      els.rQuerosLine.textContent = boxLine(mo.querosGasto, mo.querosLimite, mo.querosSobra, mo.incomeKnown);
      fillCats(els.resumoCats, data.categories,
        data.categories.map(function (c) { return c.months[state.resumoMonth - 1] || 0; }),
        state.resumoCatsOpen, els.resumoCatsToggle);
    } else {
      els.rYearGanhos.textContent = rMoney(totals.ganhos || 0);
      els.rYearAvgLine.textContent = "média por mês: ganhos " + rMoney((totals.ganhos || 0) / 12) +
        (totals.poupancasPossivel !== null ? " · poupança " + rMoney(totals.poupancasPossivel / 12) : "");
      var maxG = 0;
      data.months.forEach(function (m) { if ((m.ganhos || 0) > maxG) maxG = m.ganhos; });
      els.yLegendNeg.hidden = !data.months.some(function (m) {
        return m.poupancasPossivel !== null && m.poupancasPossivel !== undefined && m.poupancasPossivel < 0;
      });
      els.yearChart.innerHTML = "";
      data.months.forEach(function (m, idx) {
        var col = document.createElement("button");
        col.type = "button";
        col.className = "ycol";
        col.setAttribute("aria-label", cap(MONTHS_LONG[idx]) + ": ganho " + rMoney(m.ganhos || 0) +
          ", poupança " + ((m.poupancasPossivel === null || m.poupancasPossivel === undefined) ? "—" : rMoney(m.poupancasPossivel)));
        var h = maxG > 0 ? Math.round(((m.ganhos || 0) / maxG) * 100) : 0;
        var bar = document.createElement("span");
        bar.className = "ybar" + ((m.poupancasPossivel !== null && m.poupancasPossivel !== undefined && m.poupancasPossivel < 0) ? " neg" : "");
        bar.style.height = Math.max(h, m.ganhos > 0 ? 4 : 0) + "%";
        if (m.poupancasPossivel !== null && m.poupancasPossivel !== undefined &&
            m.ganhos > 0 && m.poupancasPossivel > 0) {
          var seg = document.createElement("i");
          seg.className = "yseg";
          seg.style.height = Math.min(100, (m.poupancasPossivel / m.ganhos) * 100) + "%";
          bar.appendChild(seg);
        }
        var lab = document.createElement("span");
        lab.className = "ylab";
        lab.textContent = MONTHS_SHORT[idx];
        col.appendChild(bar); col.appendChild(lab);
        col.addEventListener("click", function () {
          state.resumoMonth = idx + 1;
          state.resumoTouched = true;
          setResumoMode("month");
        });
        els.yearChart.appendChild(col);
      });
      els.rYearTenhosVal.textContent = rMoney(totals.tenhosGasto || 0);
      els.rYearQuerosVal.textContent = rMoney(totals.querosGasto || 0);
      els.rYearTenhosLine.textContent = boxLine(totals.tenhosGasto, totals.tenhosLimite, totals.tenhosSobra, incomeKnown);
      els.rYearQuerosLine.textContent = boxLine(totals.querosGasto, totals.querosLimite, totals.querosSobra, incomeKnown);
      fillCats(els.resumoCatsYear, data.categories,
        data.categories.map(function (c) { return c.total || 0; }),
        state.resumoYearCatsOpen, els.resumoCatsYearToggle);
    }

    // Fundo de emergência (linha 33-36 do Resumo).
    var em = data.emergency || {};
    els.emObjetivo.textContent = (em.objetivo === null || em.objetivo === undefined) ? "—" : rMoney(em.objetivo);
    els.emGuardado.textContent = (em.guardado === null || em.guardado === undefined) ? "—" : rMoney(em.guardado);
    els.emFalta.textContent = (em.falta === null || em.falta === undefined) ? "—" : rMoney(em.falta);
    els.emNote.textContent = data.source === "sheet"
      ? "Lidos da tua Sheet. O valor já guardado escreve-se no Resumo."
      : "Com os registos do telemóvel dá para estimar o objetivo; o valor já guardado lê-se da Sheet.";

    els.resumoSource.textContent = data.source === "sheet"
      ? "Valores calculados pela tua Sheet" +
        (data.pendingCount > 0 ? " · inclui " + data.pendingCount + (data.pendingCount === 1 ? " registo" : " registos") + " por sincronizar" : "")
      : "Valores só dos registos deste telemóvel. Liga a tua Sheet para veres também os escritos à mão, os limites e o fundo de emergência.";
  }

  function setResumoMode(mode) {
    state.resumoMode = mode;
    renderResumo();
  }

  function refreshResumo() {
    renderResumo();
    if (!CORE.endpoint()) return;
    CORE.fetchResumo().then(function (r) {
      if (r.ok && r.data) {
        state.resumoNeedsUpdate = null;
        if (!state.resumoTouched && r.data.year) state.resumoYear = r.data.year;
      } else if (r.needsUpdate) {
        state.resumoNeedsUpdate = r.error;
      }
      renderResumo();
    });
  }

  els.resumoCatsToggle.addEventListener("click", function () {
    state.resumoCatsOpen = !state.resumoCatsOpen;
    renderResumo();
  });
  els.resumoCatsYearToggle.addEventListener("click", function () {
    state.resumoYearCatsOpen = !state.resumoYearCatsOpen;
    renderResumo();
  });
  els.resumoModeMonth.addEventListener("click", function () { setResumoMode("month"); });
  els.resumoModeYear.addEventListener("click", function () { setResumoMode("year"); });
  els.resumoPrev.addEventListener("click", function () {
    state.resumoTouched = true;
    if (state.resumoMode === "year") state.resumoYear -= 1;
    else if (state.resumoMonth > 1) state.resumoMonth -= 1;
    else { state.resumoMonth = 12; state.resumoYear -= 1; }
    renderResumo();
  });
  els.resumoNext.addEventListener("click", function () {
    state.resumoTouched = true;
    if (state.resumoMode === "year") state.resumoYear += 1;
    else if (state.resumoMonth < 12) state.resumoMonth += 1;
    else { state.resumoMonth = 1; state.resumoYear += 1; }
    renderResumo();
  });
  els.resumoPeriodText.parentNode.addEventListener("click", function () {
    state.pickerTarget = "resumo";
    state.pickerYear = state.resumoYear;
    renderMonthGrid();
    els.monthOverlay.hidden = false;
  });

  function renderDynamic() {
    renderResumo();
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
      els.dateNative.focus();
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

  els.connectBtn.addEventListener("click", function () {
    var parsed = CORE.parseConnectionCode(els.connectCode.value);
    if (!parsed.ok) {
      els.connectStatus.textContent = parsed.error;
      return;
    }
    els.connectStatus.textContent = "A ligar…";
    CORE.testConnection(parsed.endpoint, parsed.secret).then(function (result) {
      if (!result.ok) {
        els.connectStatus.textContent = "Não foi desta vez: " + result.error + " Nada foi guardado.";
        return;
      }
      CORE.setConnection(parsed.endpoint, parsed.secret);
      els.connectCode.value = ""; // não mostrar o código outra vez
      els.connectStatus.textContent = "Ligada ✓" +
        (result.year ? " — ano da Sheet: " + result.year + "." : ".") +
        " A enviar o que faltava…";
      renderAll();
      showToast("Sheet ligada ✓");
      CORE.flushAll();
      CORE.refreshMonth(state.viewMonthKey);
    });
  });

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
