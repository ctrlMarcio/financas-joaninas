// ============================================================
//  CONFIG — o único sítio que precisas de editar.
//  Tudo o resto (categorias, moeda, ligação à Sheet) vive aqui.
// ============================================================

window.JOANINAS_CONFIG = {

  // --- Ligação à Google Sheet ---------------------------------
  // 1. Cola aqui o URL do web app do Apps Script (acaba em /exec).
  // 2. Escreve aqui a mesma "secret" que puseste no Apps Script
  //    (Project settings > Script properties > SECRET).
  // Vazio = modo local: tudo fica guardado no telemóvel (localStorage).
  sheetEndpointUrl: "",
  sharedSecret: "",

  // --- Moeda e comportamento ----------------------------------
  currencySymbol: "€",
  defaultType: "expense", // "expense" (despesa) ou "income" (receita)

  // --- Categorias ---------------------------------------------
  // Edita esta lista à vontade: cada nome vira um botão no ecrã.
  // (Mais tarde podem viver numa aba "Categories" da Sheet — ver docs/setup.md.)
  categories: {
    expense: [
      "Alimentação",
      "Casa",
      "Transporte",
      "Saúde",
      "Lazer",
      "Compras",
      "Contas",
      "Outro",
    ],
    income: [
      "Salário",
      "Extra",
      "Outro",
    ],
  },
};
