# Finanças Joaninas

App de iPhone super simples para registar gastos e ganhos em
segundos, direto para as folhas Gastos e Ganhos da tua Google
Sheet. A Sheet é onde fica tudo guardado a sério; a app é só o atalho.

## Como usar

1. Abre a app no iPhone (Safari → Partilhar → Adicionar ao ecrã principal).
2. **Gasto**: valor → categoria → Guardar. **Ganho**: toca em
   "Ganho", valor → Guardar ganho. Feito.
3. Os registos recentes ficam por baixo; × apaga no telemóvel **e**
   na Sheet (há "Anular" a seguir, que repõe nos dois sítios).

Sem ligação à Sheet configurada, tudo fica guardado no telemóvel
(localStorage) e nada se perde.

## Ligar à Google Sheet (~5 min, uma vez)

Passo a passo completo em [`docs/setup.md`](docs/setup.md):
Apps Script (`appsscript/Code.gs`) → secret → publicar web app →
correr `ligarResumoAosGanhos()` uma vez (cria a folha Ganhos e
liga-a ao Resumo) → ligar no telemóvel dela (a app guarda URL +
secret só nesse telemóvel; os ficheiros publicados ficam sem secret).

## Editar categorias, moeda, etc.

Tudo num único sítio: [`config.js`](config.js) no início do projeto —
as 12 categorias da tua folha Definições (nome, Caixa TENHOS/QUEROS e
ícone), símbolo da moeda e a ligação à Sheet. Os nomes têm de ser
idênticos aos de Definições, senão a coluna "Caixa (automático)" não
os reconhece. Gastos vão para a folha Gastos e ganhos para a folha
Ganhos (criada pelo script); o ano não vive aqui — a app lê-o da
Sheet (Definições!B6) através da ligação.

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
| `core.js` | dados, armazenamento e sincronização (sem interface — pode ficar quando o ecrã mudar) |
| `config.js` | **configuração — o único sítio a editar** |
| `manifest.webmanifest` / `sw.js` | instalar no ecrã principal + abrir offline |
| `appsscript/Code.gs` | script que acrescenta linhas à Sheet |
| `docs/setup.md` | instalação da Sheet, deploy e truques de análise |
