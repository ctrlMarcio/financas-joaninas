# Ligar a app à tua Google Sheet — passo a passo

A app funciona já sem isto (modo local, tudo no telemóvel). Estes passos
ligam-na à Sheet para analysis / nerding na Sheet. São ~5 minutos, uma vez.

## 1. Preparar a Sheet

1. Cria uma Google Sheet nova (ex.: "Finanças Joaninas").
2. Tira a aba/folha inicial (`Sheet1`) — ela é criada automaticamente
   outra vez se for precisa; na verdade basta renomeá-la.
3. Renomeia a folha para **`Transactions`** (duplo clique no nome da aba).
4. Na linha 1, escreve estes cabeçalhos, um por coluna:

   | date | amount | type | category | note | id | created_at |
   |---|---|---|---|---|---|---|

   - `date` — `YYYY-MM-DD` (ex.: `2026-12-31`)
   - `amount` — número positivo (ex.: `12.5`); quem diz se é despesa ou
     receita é a coluna `type`
   - `type` — `expense` ou `income`
   - `category` — texto da categoria escolhida na app
   - `note` — nota livre (pode ficar vazia)
   - `id` — identificador único do registo (a app preenche; serve para a
     app não duplicar linhas quando reenvia após uma falha de rede)
   - `created_at` — data/hora em que a linha entrou na Sheet

   Se esqueceres os cabeçalhos, o script cria-os sozinho na primeira
   utilização. Podes também escrever os cabeçalhos só com as 5 primeiras
   colunas — o script acrescenta as restantes se a aba estiver vazia,
   mas se já houver cabeçalhos escritos à mão, respeita um mínimo:
   garante pelo menos `date, amount, type, category, note` por esta ordem.

## 2. Colar o script

1. Na Sheet: **Extensions → Apps Script** (Extensões → Apps Script).
2. Apaga o `function myFunction()` que lá está.
3. Cola o conteúdo de `appsscript/Code.gs` deste repositório.
4. (Opcional) Em **Project settings** (engrenagem) confirma que o
   fuso horário está `Europe/Lisbon`.

## 3. Definir a secret

A secret é uma palavra-passe partilhada entre a app e o script. Sem ela,
qualquer pessoa com o URL poderia escrever na Sheet.

1. No Apps Script: **Project settings** (engrenagem à esquerda)
   → **Script properties** → **Add script property**.
2. Property: `SECRET` · Value: uma frase tua, ex.:
   `a-tua-secret` (inventada por ti, longa o suficiente — nunca uma
   frase de exemplo como esta).
3. Guarda. Repete a mesma frase no passo 5.

## 4. Publicar o web app

1. **Deploy → New deployment** → engrenagem junto a "Select type" →
   **Web app**.
2. Description: `Finanças Joaninas v1`.
3. **Execute as:** `Me`.
4. **Who has access:** `Anyone` (necessário para o telemóvel conseguir
   chamar; quem protege a escrita é a secret do passo 3).
5. **Deploy.** Autoriza o acesso pedido ("Review permissions" → escolhe
   a tua conta → Advanced → ir ao projeto → Allow).
6. Copia o **Web app URL** (acaba em `/exec`).

> Nota: cada vez que mudares o `Code.gs`, tens de fazer
> **Deploy → Manage deployments → Edit → New version** para a mudança
> entrar em vigor. Sem isso, o URL continua a servir a versão antiga.

## 5. Ligar a app

**Ligação recomendada — só no telemóvel dela.** Os ficheiros publicados
ficam sem URL nem secret (se a app for pública, ninguém consegue
escrever na Sheet dela a partir dos ficheiros). No iPhone dela:

1. Abre a app e expande **"Ligar à minha Google Sheet"** (no fim do ecrã).
2. Cola o URL do passo 4 (`…/exec`) e a secret do passo 3.
3. Toca em **Guardar ligação** → **Testar**. O teste confirma que o
   servidor responde; a secret certa confirma-se no passo 6 (linha
   visível na Sheet).
4. Os registos já guardados no telemóvel sobem também na sincronização
   seguinte.

Alternativa por link (para não colar à mão): envia-lhe um link privado
com o fragmento preenchido e ela abre-o uma vez (pode apagar a mensagem
a seguir):

```
https://<a-tua-app>/#sheet=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FXXXX%2Fexec&secret=a-tua-secret
```

A app guarda a ligação, apaga o fragmento do URL e mostra "Sheet ligada ✓".
O fragmento nunca é enviado ao servidor. Nota: se ela abrir o link e só
depois adicionar ao ecrã principal, confirma no ícone instalado se diz
"Ligado"; se disser modo local, usa os campos dentro da app (passos 1–3).

**Alternativa (instalação privada, não pública):** preencher
`sheetEndpointUrl` e `sharedSecret` em `config.js` no repositório e
publicar — a app nasce ligada. Não fazer isto numa publicação pública:
o `config.js` fica legível por qualquer visitante.

Sem qualquer ligação, a app fica em modo local — nada se perde, fica
tudo no telemóvel.

## 6. Testar

1. Abre o URL `/exec` no browser → deve aparecer
   `{"ok":true,"service":"joaninas-finances"}`. Se vires um ecrã de login
   ou erro de autorização, repete o passo 4.5.
2. Na app, guarda um registo de teste. Na Sheet deve aparecer uma linha
   nova em `Transactions` em poucos segundos.
3. Se aparecer um aviso de erro no telemóvel, confere: URL com `/exec`
   no fim? Secret igual nos dois sítios? Deployment de web app ativo?

## 7. Instalar no iPhone

1. Publica esta pasta num sítio com HTTPS (a app é estática: qualquer
   host de ficheiros serve — a nossa publicação, GitHub Pages, etc.).
   Em `localhost` também funciona para testar no computador.
2. No iPhone, abre o URL no **Safari**.
3. Toca em **Partilhar** → **Adicionar ao ecrã principal** → Adicionar.
4. Abre a app pelo ícone novo. Fica em ecrã inteiro, como uma app normal.

## Estender a Sheet (nerding)

A Sheet é tua — a app só acrescenta linhas. Ideias rápidas:

- **Colunas novas:** escreve o que quiseres à direita (ex.: `account`,
  `payment_method`). A app não toca nelas; podes preenchê-las à mão.
- **Totais:** `=SUMIFS(B:B, C:C, "expense", A:A, ">="&DATE(2026,12,1), A:A, "<"&DATE(2027,1,1))`
  soma as despesas de dezembro na coluna `amount`.
- **Resumo por categoria:** Insert → Pivot table sobre `category`/`amount`.
- **Gráfico mensal:** Insert → Chart a partir de uma pivot mensal.
- **Categorias na Sheet (futuro):** quando as listas de `config.js`
  começarem a aborrecer, cria uma aba `Categories` com colunas
  `type, category` e a app pode passar a lê-las daí em vez do ficheiro.
  Não é preciso agora — a lista no `config.js` basta para v1.

## Limites honestos da v1

- Apagar um registo na app apaga só no telemóvel. Se já sincronizou,
  a linha continua na Sheet — apaga-a lá (a app avisa no momento).
- Não há login: a secret no `config.js` é um cadeado simples, não uma
  conta Google. Quem tiver o URL + secret consegue escrever linhas.
  Para uso pessoal de uma pessoa, é suficiente; não uses com dados
  sensíveis de terceiros.
- A Sheet pode demorar alguns segundos a mostrar a linha nova.
- Sem rede, a app guarda no telemóvel e sincroniza quando a rede voltar.
