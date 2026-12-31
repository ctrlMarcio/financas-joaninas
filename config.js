// ============================================================
//  CONFIG — o único sítio que precisas de editar.
//  Tudo o resto (categorias, moeda, ligação à Sheet) vive aqui.
// ============================================================

window.JOANINAS_CONFIG = {

  // --- Ligação à Google Sheet ---------------------------------
  // Recomendado (app pública): deixar vazio aqui e ligar no telemóvel
  // dela, em "Ligar à minha Google Sheet" — o URL e a secret ficam só
  // no telemóvel dela, nunca publicados. Ver docs/setup.md §5.
  // Estes campos são apenas um atalho para uma instalação privada tua.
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
