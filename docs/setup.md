# Ligar a app à tua Google Sheet — passo a passo

A app foi feita para a tua Sheet **"O meu dinheiro"** tal como ela é:
folhas `Resumo`, `Gastos` e `Definições`. Nada é renomeado nem
reorganizado. A app funciona já sem isto (modo local, tudo no
telemóvel); estes passos ligam-na às **Gastos** para os registos
entrarem automaticamente e o Resumo os contar.

## Como a tua Sheet funciona (e onde a app encaixa)

- **Gastos** — o registo: `Data | Descrição | Categoria | Valor (€) |
  Caixa (automático)`. A app preenche Data, Descrição, Categoria e
  Valor; a Caixa continua a vir da fórmula que já lá está
  (Categoria → Definições → TENHOS/QUEROS).
- **Resumo** — lê as Gastos com SOMAIIFS por mês e por Caixa
  (limites de 50% TENHOS / 15% QUEROS / 35% POUPANÇAS sobre os GANHOS).
  Linhas novas nas Gastos (entre 2 e 1000) entram nos totais sem
  tocares em nada.
- **GANHOS** (Resumo, linha 5, células amarelas) continua a ser
  mensal e manual na Sheet: a app regista gastos, não ganhos.
- **Definições!B6 (Ano)** decide a que ano os meses do Resumo se
  referem. Confirma que tem o ano certo — gastos de outro ano não
  entram nos meses.

## 1. O que o script acrescenta (e o que nunca toca)

O `appsscript/Code.gs` só escreve na folha **Gastos**, linhas 2–1000:

- Primeira linha com Data/Descrição/Categoria/Valor vazios: escreve
  data (formato `dd/mm/yyyy`), descrição, categoria e valor
  (formato `#,##0.00" €"`), tal e qual as linhas existentes.
- Se a célula da **Caixa (automático)** dessa linha estiver vazia,
  escreve a mesma fórmula que as outras linhas já usam. Se já tiver
  fórmula, não lhe toca.
- Coluna **F**: na primeira utilização cria o cabeçalho `_app_id` em
  F1 e guarda em cada linha o id do registo vindo da app. Serve só
  para a app não duplicar linhas quando reenvia após uma falha de
  rede. Todas as fórmulas da tua Sheet usam A:E — a coluna F não as
  afeta. É a única célula nova no teu esquema.
- Valida a Categoria contra `Definições!A9:A20`. Categorias fora da
  lista levariam Caixa "?" e sairiam dos totais, por isso a app só
  oferece as 12 categorias de lá (mais "+ Nova" não existe na app:
  para uma categoria nova, primeiro Definições — ver §7).

## 2. Colar o script

1. Na tua Sheet: **Extensions → Apps Script** (Extensões → Apps Script).
2. Apaga o `function myFunction()` que lá está.
3. Cola o conteúdo de `appsscript/Code.gs` deste repositório.
4. (Opcional) Em **Project settings** (engrenagem) confirma que o
   fuso horário está `Europe/Lisbon`.

## 3. Definir a secret

A secret é uma palavra-passe partilhada entre a app e o script. Sem
ela, qualquer pessoa com o URL poderia escrever nas Gastos.

1. No Apps Script: **Project settings** (engrenagem) →
   **Script properties** → **Add script property**.
2. Property: `SECRET` · Value: uma frase tua, longa o suficiente
   (nunca uma frase de exemplo). Guarda-a: é a mesma que vais pôr
   na app no §5.

## 4. Publicar o web app

1. **Deploy → New deployment** → engrenagem junto a "Select type" →
   **Web app**.
2. Description: `Finanças Joaninas v1`.
3. **Execute as:** `Me`.
4. **Who has access:** `Anyone` (o telemóvel precisa de conseguir
   chamar sem login Google; quem protege a escrita é a secret).
5. **Deploy.** Autoriza o acesso pedido ("Review permissions" →
   a tua conta → Advanced → ir ao projeto → Allow).
6. Copia o **Web app URL** (acaba em `/exec`).

> Cada vez que mudares o `Code.gs`, faz **Deploy → Manage deployments
> → Edit → New version**; sem isso continua a servir a versão antiga.

## 5. Ligar a app (só no telemóvel)

Os ficheiros publicados ficam sem URL nem secret. No iPhone:

1. Abre a app e toca na **engrenagem ⚙️** (canto superior direito) →
   ecrã **"A tua Sheet"**.
2. Cola o endereço do passo 4 (acaba em `/exec`) e a mesma
   palavra-passe do passo 3.
3. **Guardar ligação** → **Testar ligação**. O teste confirma que o
   servidor responde; a palavra-passe certa confirma-se no passo 6.
4. Os registos já guardados no telemóvel sobem também.

Alternativa por link privado: envia-te um link com o fragmento
preenchido e abre-o uma vez (pode apagar a mensagem a seguir):

```
https://<a-tua-app>/#sheet=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FXXXX%2Fexec&secret=a-tua-secret
```

A app guarda a ligação, apaga o fragmento do URL e mostra
"Sheet ligada ✓". O fragmento nunca é enviado ao servidor.
Confirma no ícone instalado se diz "Ligado"; se disser modo local,
usa os campos dentro da app (passos 1–3).

Para uma instalação privada (não pública) também podes preencher
`sheetEndpointUrl`/`sharedSecret` em `config.js` — nunca numa
publicação pública, porque o ficheiro fica legível por qualquer
visitante.

## 6. Testar

1. Abre o URL `/exec` no browser →
   `{"ok":true,"service":"financas-joaninas"}`.
2. Na app, guarda um gasto de teste (ex.: Supermercado, 1 €). Nas
   **Gastos** deve aparecer uma linha nova em segundos, com a Caixa
   certa na coluna E; no **Resumo**, o gasto do mês sobe.
3. Se ficar "a aguardar sincronização", confere: URL com `/exec`?
   Secret igual nos dois sítios? Categoria existente em Definições?

## 7. Estender (com cuidado nos intervalos fixos)

- **Colunas novas nas Gastos:** à direita da F, o que quiseres — as
  fórmulas do Resumo só leem A:E (2:1000), não são afetadas.
- **Categoria nova:** três sítios têm de concordar — `Definições`
  (linhas 9–20), `config.js` da app, e os intervalos `A9:A20` /
  linhas 20–31 do Resumo + fórmula da coluna E. Sem mexer nesses
  intervalos, uma categoria nova em Definições não flui para o
  Resumo. Mexe com calma e testa com um gasto de 1 €.
- **Limite de linhas:** os intervalos do Resumo acabam na linha
  1000 das Gastos. O script recusa escrever depois disso em vez de
  pôr linhas invisíveis nos totais; nessa altura, estende os
  intervalos do Resumo (e o `LAST_ROW` no `Code.gs`) em conjunto.
- **Análises no Resumo:** já tens mais/menos por Caixa e por
  categoria; gráficos sobre as linhas 20–31 são o passo natural.

## 8. Limites honestos da v1

- Apagar um registo na app apaga só no telemóvel (o "Anular" imediato
  repõe a cópia local). Se já tinha sincronizado, a linha continua nas
  Gastos — apaga-a lá (a app avisa). Ainda não sincronizado, apagar
  impede o envio.
- Gastos com um ano diferente de `Definições!B6` ficam nas Gastos mas
  não entram em nenhum mês do Resumo. A app avisa quando a data
  escolhida tem outro ano que não o de `config.js` (`sheetYear`,
  que espelha o B6) — mantém os dois iguais.
- Ganhos mensais continuam a escrever-se à mão no Resumo (linha 5).
  Se um dia quiseres registar ganhos na app, é uma decisão à parte:
  o script teria de somar ao valor do mês no Resumo.
- Registos antigos da app (categorias inventadas da v1) ficam só no
  telemóvel: não estão em Definições e a Sheet recusá-los-ia.
- Sem rede, a app guarda no telemóvel e sincroniza quando voltar.
- A secret no telemóvel é um cadeado simples, não uma conta Google:
  quem tiver URL + secret escreve linhas. Uso pessoal, não uses com
  dados sensíveis de terceiros.
