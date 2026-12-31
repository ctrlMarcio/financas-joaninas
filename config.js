// ============================================================
//  CONFIG — o único sítio que precisas de editar.
//  Categorias espelham a folha "Definições" da tua Sheet
//  (Definições!A9:B20): o "name" tem de ser IDÊNTICO ao de lá,
//  incluindo acentos, senão o "Caixa (automático)" não o reconhece.
//  Se mudares uma categoria na Sheet, muda-a aqui também.
// ============================================================

window.JOANINAS_CONFIG = {

  // --- Ligação à Google Sheet ---------------------------------
  // Recomendado (app pública): deixar vazio aqui e ligar no telemóvel
  // dela, em "Ligar à minha Google Sheet" — URL e secret ficam só lá.
  sheetEndpointUrl: "",
  sharedSecret: "",

  // --- Moeda ---------------------------------------------------
  currencySymbol: "€",

  // O ano da Sheet NÃO vive aqui: a app lê-o da ligação
  // (Definições!B6) e guarda-o em cache no telemóvel. Se ela mudar
  // o ano na Sheet, o aviso da app acompanha sem editar código.

  // --- Categorias (da tua folha Definições) --------------------
  // "box" é a Caixa: TENHOS (50%) ou QUEROS (15%) dos ganhos.
  // "icon" é só o desenho do botão na app.
  categories: [
    { name: "Renda", box: "TENHOS", icon: "🏠" },
    { name: "Faturas", box: "TENHOS", icon: "💡" },
    { name: "Supermercado", box: "TENHOS", icon: "🛒" },
    { name: "Transportes / combustível", box: "TENHOS", icon: "🚗" },
    { name: "Saúde", box: "TENHOS", icon: "💊" },
    { name: "Outros necessários", box: "TENHOS", icon: "🧺" },
    { name: "Comer fora / cafés", box: "QUEROS", icon: "☕" },
    { name: "Hobbies", box: "QUEROS", icon: "🎨" },
    { name: "Concertos / cultura", box: "QUEROS", icon: "🎟️" },
    { name: "Roupa / acessórios", box: "QUEROS", icon: "👕" },
    { name: "Viagens", box: "QUEROS", icon: "✈️" },
    { name: "Outros queros", box: "QUEROS", icon: "✨" },
  ],
};
