# Ligar a app à tua Google Sheet — passo a passo

A app foi feita para a tua Sheet **"O meu dinheiro"** tal como ela é:
folhas `Resumo`, `Gastos` e `Definições` — mais uma folha nova
**`Ganhos`**, criada pelo script na primeira utilização (ver §1).
Nada do que já existe é renomeado nem reorganizado. A app funciona
já sem isto (modo local, tudo no telemóvel); estes passos ligam-na
às **Gastos** e aos **Ganhos** para os registos entrarem
automaticamente e o Resumo os contar.

## Como a tua Sheet funciona (e onde a app encaixa)

- **Gastos** — o registo: `Data | Descrição | Categoria | Valor (€) |
  Caixa (automático)`. A app preenche Data, Descrição, Categoria e
  Valor; a Caixa continua a vir da fórmula que já lá está
  (Categoria → Definições → TENHOS/QUEROS).
- **Resumo** — lê as Gastos com SOMAIIFS por mês e por Caixa
  (limites de 50% TENHOS / 15% QUEROS / 35% POUPANÇAS sobre os GANHOS).
  Linhas novas nas Gastos (entre 2 e 1000) entram nos totais sem
  tocares em nada.
- **Ganhos** (nova) — o registo dos ganhos: `Data | Descrição |
  Valor (€)`. No modo **Ganho** da app, cada ganho entra aqui.
  A função de setup `ligarResumoAosGanhos()` (§1) faz o Resumo somar
  esta folha nos GANHOS de cada mês.
- **GANHOS** (Resumo, linha 5, células amarelas) — depois do setup,
  as células vazias passam a ser somas dos Ganhos do mês. Valores
  que já lá escreveste à mão ficam como estão (o setup só preenche
  vazios e lista o resto — ver §1).
- **Definições!B6 (Ano)** decide a que ano os meses do Resumo se
  referem. Confirma que tem o ano certo — registos de outro ano não
  entram nos meses. A app lê este ano da Sheet através da ligação
  e avisa só quando o consegue ler; não há ano nenhum no `config.js`
  para manter sincronizado.

## 1. O que o script acrescenta (e o que nunca toca)

O `appsscript/Code.gs` escreve nas folhas **Gastos** e **Ganhos**,
linhas 2–1000, e — só quando lhe pedires com a função de setup —
preenche as células vazias do Resumo (§1, fim). Em concreto:

- Primeira linha com Data/Descrição/Categoria/Valor vazios: escreve
  data (formato `dd/mm/yyyy`), descrição, categoria e valor
  (formato `#,##0.00" €"`), tal e qual as linhas existentes.
- Se a célula da **Caixa (automático)** dessa linha estiver vazia,
  escreve a mesma fórmula que as outras linhas já usam. Se já tiver
  fórmula, não lhe toca.
- Coluna **F** (Gastos) e **D** (Ganhos): na primeira utilização
  cria o cabeçalho `_app_id` e guarda em cada linha o id do registo
  vindo da app. Serve para a app não duplicar linhas quando reenvia
  após uma falha de rede — e para apagar (ver abaixo) só a linha
  certa. Todas as fórmulas da tua Sheet usam A:E nas Gastos — a
  coluna F não as afeta. São as únicas cabeçalhos novos.
- **Folha Ganhos**: se não existir, o script cria-a com o mesmo
  aspeto da Gastos (cabeçalhos `Data | Descrição | Valor (€) |
  _app_id` em verde, larguras 14/34/14/18, primeira linha
  congelada). **Se já existir uma folha chamada Ganhos, não lhe
  toca.** Os ganhos da app são escritos nas linhas 2–1000, tal
  qual os gastos (data `dd/mm/yyyy`, valor `#,##0.00" €"`).
- **Apagar um registo na app** apaga também na Sheet: o script
  procura o `_app_id` nas duas folhas e **limpa só as células de
  entrada dessa linha** (A:D e F nas Gastos; A:C e D nos Ganhos).
  A linha não é apagada nem as fórmulas são tocadas (a Caixa da
  coluna E fica intacta), por isso os intervalos do Resumo não
  mudam. Linhas que escreveste à mão não têm `_app_id` e **nunca**
  são encontradas nem tocadas.
- **Totais do mês (só leitura):** `GET ?action=summary&secret=…&month=1..12`
  devolve GANHOS, TENHOS/QUEROS gasto e limites, poupança possível
  e % poupada lidos do **Resumo**, mais as percentagens de
  **Definições!B2:B4**. É isto que a app mostra no Início quando
  está ligada (somando só o que ainda não foi confirmado na Sheet,
  para nunca contar duas vezes); fica em cache no telemóvel e, sem
  ligação, a app usa os registos do telemóvel.
- **Setup `ligarResumoAosGanhos()`** (corres uma vez no editor,
  §2): garante a folha Ganhos e, em `Resumo!B5:M5`, escreve a
  fórmula de soma dos Ganhos do mês **só nas células vazias**.
  Células já ligadas ficam iguais; células com valores escritos à
  mão **não são alteradas** e ficam listadas no registo de execução
  (o que vires em *Execution log* é a lista para decidires: se
  alguma devia ser a soma desse mês, apaga o valor nessa célula e
  corre a função outra vez). Correr a função duas vezes é seguro.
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
5. **Liga os Ganhos ao Resumo (uma vez):** escolhe
   `ligarResumoAosGanhos` na lista de funções e prime **Run**.
   Isto cria a folha **Ganhos** (se ainda não existir) e preenche
   as células vazias de `Resumo!B5:M5` com as somas dos Ganhos.
   No *Execution log* vês o que foi ligado — e, se houver, a lista
   de células com valores escritos à mão que **não** foram mexidas
   (resolve-as na Sheet como explicado no §1).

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
3. **Guardar ligação** → **Testar ligação**. O teste é de leitura
   (não escreve linha nenhuma na Sheet): confirma que o endereço
   responde **e** que a palavra-passe confere, e lê o ano de
   `Definições!B6`, que fica guardado neste telemóvel para o aviso
   de ano. Sem leitura do ano, a app não mostra esse aviso.
4. Os registos já guardados no telemóvel sobem também — e um
   registo só aparece como sincronizado quando a Sheet confirma
   esse registo (`ok` com o seu id). Se algo falhar (palavra errada,
   folha cheia, sem rede…), a app diz porquê em linguagem simples
   e mostra **Tentar outra vez**; nada fica "guardado" à falsa fé.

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
   `{"ok":true,"service":"financas-joaninas","year":<ano de Definições!B6>}`.
2. Na app, guarda um gasto de teste (ex.: Supermercado, 1 €). Nas
   **Gastos** deve aparecer uma linha nova em segundos, com a Caixa
   certa na coluna E; no **Resumo**, o gasto do mês sobe. Guarda
   também um ganho de teste no modo **Ganho**: deve aparecer nas
   **Ganhos** e, depois do setup do §2, o GANHOS do mês no Resumo
   passa a incluí-lo.
3. Apaga um desses registos na app: a linha correspondente deve
   ficar com as células de entrada limpas na Sheet (a linha e as
   fórmulas ficam). Toca em **Anular** logo a seguir: o registo
   volta ao telemóvel e reaparece na Sheet.
4. Se ficar "a aguardar sincronização", a app mostra a razão por
   baixo do formulário — segue-a (URL com `/exec`? secret igual
   nos dois sítios? categoria em Definições? folha cheia?) e toca
   em **Tentar outra vez**.

## 7. Estender (com cuidado nos intervalos fixos)

- **Colunas novas nas Gastos:** à direita da F, o que quiseres — as
  fórmulas do Resumo só leem A:E (2:1000), não são afetadas.
- **Categoria nova:** três sítios têm de concordar — `Definições`
  (linhas 9–20), `config.js` da app, e os intervalos `A9:A20` /
  linhas 20–31 do Resumo + fórmula da coluna E. Sem mexer nesses
  intervalos, uma categoria nova em Definições não flui para o
  Resumo. Mexe com calma e testa com um gasto de 1 €.
- **Limite de linhas:** os intervalos do Resumo acabam na linha
  1000 das Gastos **e** dos Ganhos. O script recusa escrever depois
  disso em vez de pôr linhas invisíveis nos totais; nessa altura, estende os
  intervalos do Resumo (e o `LAST_ROW` no `Code.gs`) em conjunto.
- **Análises no Resumo:** já tens mais/menos por Caixa e por
  categoria; gráficos sobre as linhas 20–31 são o passo natural.

## 8. Limites honestos da v1

- Apagar na app apaga nos dois sítios: a linha da Sheet é encontrada
  só pelo `_app_id` e tem as células de entrada limpas (a linha e as
  fórmulas ficam; pode voltar a ser escrita por um registo novo).
  Sem rede, o apagar fica enfileirado e confirma-se quando a rede
  voltar. O "Anular" imediato repõe o registo no telemóvel e volta
  a escrevê-lo na Sheet com o mesmo id (pode acabar noutra linha —
  os totais do Resumo não mudam). Com a ligação desligada, apagar é
  só no telemóvel e a linha fica na Sheet. Linhas escritas à mão na
  Sheet nunca são apagadas pela app.
- Registos com um ano diferente de `Definições!B6` ficam nas Gastos
  ou Ganhos mas não entram em nenhum mês do Resumo. A app lê o ano
  da Sheet através da ligação (cache neste telemóvel) e avisa só
  quando o conhece; sem leitura do ano, não há aviso.
- Os GANHOS do Resumo (linha 5) somam a folha Ganhos nos meses em
  que o setup preencheu as células. Valores que já estavam escritos
  à mão nessas células foram preservados e listados no registo de
  execução do setup — esses meses continuam manuais até apagares o
  valor e correres `ligarResumoAosGanhos()` outra vez.
- Registos antigos da app (categorias inventadas da v1) ficam só no
  telemóvel: não estão em Definições e a Sheet recusá-los-ia.
- Sem rede, a app guarda no telemóvel e sincroniza quando voltar.
- A secret no telemóvel é um cadeado simples, não uma conta Google:
  quem tiver URL + secret escreve linhas. Uso pessoal, não uses com
  dados sensíveis de terceiros.
