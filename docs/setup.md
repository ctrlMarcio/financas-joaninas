# Ligar a app à tua Google Sheet — passo a passo

A app funciona já sozinha (tudo fica guardado no telemóvel). Estes
passos fazem-na escrever também na tua Sheet **"O meu dinheiro"**:
cada gasto entra na folha **Gastos**, cada ganho na folha **Ganhos**,
e o **Resumo** passa a contá-los nos totais do mês — incluindo os
valores que escreveste à mão.

Faz os passos 1–6 num computador (demora uns 10 minutos) e só no fim
ligas o telemóvel.

## 0. Primeiro, uma cópia para experimentar

Sem pressa e sem medo: faz tudo numa cópia antes de mexer na Sheet
verdadeira.

1. Se o teu ficheiro ainda for um `.xlsx`, abre-o e escolhe
   **File → Save as Google Sheets** (Guardar como Google Sheets).
   Isto cria uma cópia Google Sheets nativa — o script só funciona
   dentro de uma Sheet Google, não num `.xlsx`.
2. Nessa cópia Google Sheets: **File → Make a copy** (Fazer uma
   cópia) e dá-lhe um nome como `O meu dinheiro (teste)`.
3. Faz os passos 1–6 todos nessa cópia de teste e confirma com os
   testes do passo 7. Quando estiver tudo a funcionar, repete os
   mesmos passos na Sheet verdadeira (são 5 minutos — o script vive
   dentro de cada folha, por isso cola-se em cada uma).

## 1. Confirmar o ano na Definições

Na tua Sheet, abre a folha **Definições** e vê a célula **B6 (Ano)**:
deve ter o ano para o qual queres os meses do Resumo (por exemplo,
o ano em curso). Os meses do Resumo referem-se a esse ano — um
registo de outro ano fica guardado, mas não entra em nenhum mês.

## 2. Colar o script

1. Na Sheet (a cópia de teste): menu **Extensions → Apps Script**
   (Extensões → Apps Script). Abre o editor.
2. Apaga o `function myFunction()` que lá está.
3. Copia o conteúdo do ficheiro do repositório — o caminho completo
   é **`appsscript/Code.gs`** (github.com/ctrlMarcio/financas-joaninas
   → pasta `appsscript` → ficheiro `Code.gs` → copiar tudo) — e cola
   no editor, substituindo o que lá está. O código já traz no topo a
   anotação `@OnlyCurrentDoc`: mantém-na quando colares.
4. Guarda com o ícone do disquete (ou Ctrl+S) e, se perguntar o
   nome do projeto, chama-lhe `O meu dinheiro`.

## 3. Escolher a tua palavra-passe

É uma palavra-passe partilhada só entre a app e este script — quem
tiver o endereço **e** esta palavra-passe consegue escrever linhas
na Sheet, por isso tem de ser só tua.

1. No editor Apps Script: **Project settings** (a engrenagem à
   esquerda) → **Script properties** → **Add script property**.
2. Property: `SECRET`
   Value: uma frase longa inventada por ti (por exemplo, três ou
   quatro palavras com um número pelo meio — o que interessa é que
   seja longa e só tua).
3. **Nunca uses uma frase de exemplo de um guia** (incluindo
   exemplos de versões antigas desta documentação): inventa outra.
4. Guarda a frase num sítio seguro: vais escrevê-la na app no
   passo 6, exatamente igual.

## 4. Correr a função de preparação (uma vez)

Isto cria a folha **Ganhos** (se ainda não existir) e liga-a ao
Resumo, para os ganhos entrarem nos GANHOS de cada mês.

1. Na barra de ferramentas do editor, escolhe a função
   `ligarResumoAosGanhos` na lista e prime o botão **Run**.
2. **Primeira vez:** o Google mostra um ecrã de autorizações.
   É normal para scripts teus: **Review permissions** → escolhe a
   tua conta → **Advanced** → **Go to the project** → **Allow**.
   Com a anotação `@OnlyCurrentDoc` que o código já traz, o script
   só consegue aceder a esta spreadsheet — a nenhum outro ficheiro.
3. No fim, vê o **Execution log** (em baixo): deve dizer que a
   folha Ganhos foi criada (ou já existia) e que células do Resumo
   foram ligadas. Se alguma célula dos GANHOS (linha 5 do Resumo)
   já tiver um valor escrito à mão, o log lista-a como **não
   alterada** — a função só preenche células vazias. Se quiseres
   que esse mês passe a somar a folha Ganhos, apaga o valor nessa
   célula e corre a função outra vez. Correr duas vezes é seguro.

## 5. Publicar o web app (a "ponte" para o telemóvel)

1. **Deploy → New deployment** → junto a "Select type", prime a
   engrenagem e escolhe **Web app**.
2. Description: `O meu dinheiro`
3. **Execute as:** `Me`
4. **Who has access:** `Anyone` — o telemóvel precisa de falar com
   o script sem login Google; quem protege a escrita é a tua
   palavra-passe do passo 3.
5. Prime **Deploy**. Se voltar o ecrã de autorizações, autoriza
   como no passo 4.
6. Copia o **Web app URL** — acaba em `/exec`. Este é o "Endereço
   da ligação" para o passo 6.

> Se um dia alterares o `Code.gs`, tens de fazer **Deploy → Manage
> deployments → Edit → New version**; sem isso, continua a servir a
> versão antiga.

## 6. Ligar no telemóvel

> **Instala primeiro a app no ecrã principal (passo 8)** e faz a
> ligação dentro da app instalada. No iPhone, o Safari e a app
> instalada podem guardar os dados em separado, por isso uma ligação
> feita no Safari pode não aparecer no ícone. Quando passares da cópia
> de teste para a Sheet verdadeira, apaga primeiro os registos de teste.

1. Abre a app pelo ícone no iPhone e toca na **engrenagem** no canto superior
   direito do Início (abre o ecrã **A tua Sheet**).
2. Em **Endereço da ligação**, cola o URL do passo 5 (acaba em
   `/exec`). Em **Palavra-passe**, escreve a frase do passo 3.
3. Toca em **Guardar ligação** e depois em **Testar ligação**. O
   teste só lê (não escreve nada na Sheet): confirma que o
   endereço responde e que a palavra-passe confere, e lê o ano da
   Definições para o aviso de ano.
4. Fica "Ligada!" — os registos que já estavam no telemóvel sobem
   também. Um registo só aparece como sincronizado quando a Sheet
   confirma esse registo; se algo falhar, a app diz porquê em
   linguagem simples e mostra **Tentar outra vez**.

## 7. Testar (na cópia de teste, e outra vez na verdadeira)

1. Abre o URL `/exec` no browser do computador: deve aparecer
   `{"ok":true,"service":"financas-joaninas","year":<o ano da B6>}`.
2. Na app: botão **＋** → escreve `1,00 €` no teclado → **Continuar**
   → deixa a categoria **Supermercado** → **Guardar gasto**.
   Em segundos, nas **Gastos** da Sheet aparece uma linha nova
   (com a Caixa certa na coluna E) e os totais do mês no **Início**
   incluem-na.
3. Repete com um ganho: **＋** → modo **Ganho** → `1,00 €` →
   **Continuar** → **Guardar ganho**. Deve aparecer nas **Ganhos**
   e somar aos GANHOS do mês no Resumo.
4. Apaga um desses registos da app: em **Histórico**, toca no
   caixote do lixo. Na Sheet, a linha correspondente fica com as
   células de entrada limpas (a linha e as fórmulas ficam). Toca
   em **Anular** logo a seguir: o registo volta e reaparece na
   Sheet.
5. Toca na pílula do mês (**Movimentos → mês**) e muda de mês:
   o cartão do mês e a lista mudam para esse mês.

## 8. Instalar no iPhone

1. No **Safari** do iPhone, abre o endereço da app
   (ctrlmarcio.github.io/financas-joaninas).
2. Toca no botão **Partilhar** (o quadrado com a seta para cima) →
   **Adicionar ao ecrã principal** → **Adicionar**.
3. Abre a app pelo ícone novo no ecrã principal — é aí que ela
   fica guardada e funciona como uma app normal. As atualizações
   chegam sozinhas quando a abrires outra vez (pode ser preciso
   fechá-la e abri-la uma segunda vez).

## No dia a dia

- **＋** (botão redondo do meio) abre a folha de adicionar: passo 1
  é o montante no teclado próprio; **Continuar**; passo 2 é a
  categoria, a descrição (opcional), a data e **Guardar**.
  Toca no montante no passo 2 para voltar atrás e corrigir o valor.
  Para um ganho, muda para o modo **Ganho** no topo da folha.
- Separadores em baixo: **Início** (mês e movimentos do mês),
  **Resumo** (poupança possível face ao objetivo, Tenhos e
  Queros contra os limites, gasto por categoria e fundos — por
  mês ou por ano; com a Sheet ligada, são os valores calculados
  pelo Resumo dela, incluindo os escritos à mão) e **Histórico**
  (todos os registos; é aqui que se apaga, com **Anular** para
  voltar atrás). A engrenagem no topo do Início e o separador
  **Ajustes** abrem o ecrã **A tua Sheet** (ligação e definições).
- Sem rede, a app guarda tudo no telemóvel e sincroniza quando a
  rede voltar.
- Se guardares um registo com um ano diferente do da Definições
  (B6) e a app já tiver lido esse ano da Sheet, ela avisa na folha
  — o registo fica guardado, mas não entra nos meses do Resumo.

## Se algo falhar

| O que vês | O que quer dizer / fazer |
| --- | --- |
| "a palavra-passe da ligação não confere" | A palavra-passe na app (ecrã da Sheet, pela engrenagem) ou a `SECRET` no script (passo 3) está diferente. Igualares as duas. |
| "respondeu com um erro" / erro ao testar | O endereço não é o do web app publicado, ou falta `/exec`, ou a publicação não está **Anyone/Me**. Volta ao passo 5. |
| "Não consegui chegar à tua Sheet" | Rede fraca/sem rede, ou o endereço está mal colado (sem espaços). Toca em **Tentar outra vez**. |
| Fica "a aguardar sincronização" | Vê a mensagem por baixo do cartão do mês no Início — diz a razão em linguagem simples. Nada fica marcado como sincronizado à falsa fé. |
| No Resumo: "o script publicado é antigo" | O web app publicado está com uma versão anterior do código. Cola o `appsscript/Code.gs` atual no editor e faz **Deploy → Manage deployments → Edit → New version** (passo 5). Até lá, o Resumo mostra os valores só dos registos do telemóvel. |
| Ganhos do Resumo não sobem | As células da linha 5 do Resumo têm valores escritos à mão (passo 4): apaga o valor nessas células e corre `ligarResumoAosGanhos()` outra vez. Seguido de **Deploy → New version** só se alterares o código. |

## Segurança, em curto

- Quem tiver o endereço `/exec` **e** a palavra-passe escreve na
  Sheet. Não partilhes nenhum dos dois; a palavra-passe pode ser
  trocada quando quiseres (passo 3 na Sheet + campo novo na app).
- Para desligar só o telemóvel: ecrã da **Sheet** (engrenagem no
  Início) → **Desligar esta Sheet**. Os registos já guardados no telemóvel ficam lá.
- A app guardada fica sem endereço nem palavra-passe nos ficheiros
  publicados — só existem neste telemóvel.

## O que o script faz (e não faz)

- Escreve só nas folhas **Gastos** e **Ganhos**, linhas 2–1000
  (os intervalos do Resumo): primeiro a linha com as células de
  entrada vazias. Nas Gastos escreve Data, Descrição, Categoria e
  Valor; a Caixa (coluna E) vem da fórmula habitual — o script só
  a escreve se a célula estiver vazia. Valida a categoria contra
  `Definições!A9:A20`; fora da lista, recusa.
- Cria a folha **Ganhos** com cabeçalhos `Data | Descrição |
  Valor (€) | _app_id` apenas se ela não existir; se já existir,
  não lhe toca.
- Guarda o id de cada registo da app numa coluna `_app_id`
  (F nas Gastos, D nos Ganhos) — é o que evita duplicados ao
  reenviar após uma falha e permite apagar **só a linha certa**
  (limpa as células de entrada dessa linha; linhas escritas à mão
  não têm `_app_id` e nunca são tocadas).
- Quando a app está ligada, o **Início** lê os totais do mês do
  **Resumo** (GANHOS, gastos e limites, sobra) e das percentagens
  da **Definições** — incluindo valores escritos à mão — somando
  apenas o que ainda não foi confirmado na Sheet. Sem ligação,
  usa os registos do telemóvel e esconde limites/sobra quando os
  ganhos são desconhecidos.
- Lê também o ano inteiro do Resumo para o ecrã **Resumo** da app
  (`action=resumo`, só leitura): os 12 meses, os totais do ano
  (coluna N), as categorias de "EM QUE GASTEI" e o fundo de
  emergência (objetivo, já guardado, falta) — sempre os valores
  já calculados pelas fórmulas da Sheet, nunca recalculados.
- Nunca apaga linhas nem mexe em fórmulas existentes, e nunca
  escreve depois da linha 1000 (o script recusa em vez de pôr
  linhas invisíveis nos totais).
