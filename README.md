# Finanças Joaninas

App de iPhone super simples para registar despesas e receitas em segundos.
A Google Sheet é onde fica tudo guardado a sério; a app é só o atalho.

## Como usar

1. Abre a app no iPhone (Safari → Partilhar → Adicionar ao ecrã principal).
2. Valor → categoria → Guardar. Feito.
3. Os registos recentes ficam por baixo; × apaga (há "Anular" a seguir).

Sem ligação à Sheet configurada, tudo fica guardado no telemóvel
(localStorage) e nada se perde.

## Ligar à Google Sheet (~5 min, uma vez)

Passo a passo completo em [`docs/setup.md`](docs/setup.md):
Sheet com aba `Transactions` → Apps Script (`appsscript/Code.gs`) →
secret → publicar web app → ligar no telemóvel dela (a app guarda URL +
secret só nesse telemóvel; os ficheiros publicados ficam sem secret).

## Editar categorias, moeda, etc.

Tudo num único sítio: [`config.js`](config.js) no início do projeto —
categorias de despesa/receita, símbolo da moeda, tipo por omissão e a
ligação à Sheet. Categorias novas também se criam dentro da app com o
botão "+ Nova" (ficam guardadas no telemóvel).

## Correr localmente

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
# ?seed=demo mostra a app com registos de exemplo
```

## Ficheiros

| Ficheiro | Para quê |
|---|---|
| `index.html` / `styles.css` / `app.js` | o ecrã (sem frameworks, sem build) |
| `config.js` | **configuração — o único sítio a editar** |
| `manifest.webmanifest` / `sw.js` | instalar no ecrã principal + abrir offline |
| `appsscript/Code.gs` | script que acrescenta linhas à Sheet |
| `docs/setup.md` | instalação da Sheet, deploy e truques de análise |
