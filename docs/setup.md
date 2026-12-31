# Ligar a app à tua Google Sheet

A app funciona já sozinha (tudo fica guardado no telemóvel). Estes
passos fazem-na escrever também na tua Sheet **"O meu dinheiro"** e
ler de lá os totais do mês e do ano. São dois sítios: o computador
(uma só vez) e o iPhone (colar um código).

## No computador (uma vez)

1. **Cópia para experimentar.** Se o ficheiro ainda for um `.xlsx`:
   **File → Save as Google Sheets**. Depois **File → Make a copy** e
   faz tudo primeiro nessa cópia (nome, por exemplo,
   `O meu dinheiro (teste)`). Na folha **Definições**, confirma que
   a célula **B6 (Ano)** tem o ano que queres usar.
2. **Colar o script.** Na cópia: **Extensions → Apps Script**
   (Extensões → Apps Script). Apaga o `function myFunction()` que lá
   está. Abre este link, seleciona tudo (Ctrl+A), copia (Ctrl+C) e
   cola no editor, substituindo tudo:
   <https://raw.githubusercontent.com/ctrlMarcio/financas-joaninas/main/appsscript/Code.gs>
   Guarda com o ícone do disquete (ou Ctrl+S). O código já traz no
   topo a anotação `@OnlyCurrentDoc` — mantém-na.
3. **Publicar o web app.** **Deploy → New deployment** → junto a
   "Select type", prime a engrenagem e escolhe **Web app** →
   **Execute as: Me** → **Who has access: Anyone** → **Deploy**.
   Se aparecer o ecrã de autorizações do Google (um aviso a dizer
   que a app ainda não foi verificada — é normal em scripts teus):
   escolhe a tua conta → **Advanced** → **Go to the project** →
   **Allow**. Copia o **Web app URL** (acaba em `/exec`) — só
   precisas dele se o passo seguinte o pedir.
4. **Criar o código.** Recarrega a Sheet e abre o menu
   **O meu dinheiro → Ligar telemóvel**. (Se o Google mostrar o ecrã
   de permissões outra vez, autoriza como no passo 3.) Na janela,
   prime **Copiar código**. Se a janela disser que falta o endereço
   publicado, cola lá o `/exec` do passo 3 e prime **Usar este
   endereço**; o código aparece então.
5. **Enviar o código ao telemóvel**, de forma privada: por mensagem
   para ti própria ou email teu. Nunca em grupo nem público — o
   código é a tua palavra-passe de ligação.

## No iPhone

1. **Instala primeiro.** No Safari, abre
   <https://ctrlmarcio.github.io/financas-joaninas> → botão
   **Partilhar** → **Adicionar ao ecrã principal** → **Adicionar**.
   Abre a app pelo ícone novo (a ligação guardada no Safari pode não
   aparecer no ícone — por isso instala antes).
2. **Colar o código.** Separador **Ajustes** → cola o código no
   campo **Código de ligação** → **Ligar**. A app testa primeiro e
   só guarda se a Sheet responder: fica "Ligada ✓".
3. **Testar.** Botão **＋** → `1,00 €` → **Continuar** → categoria
   **Supermercado** → **Guardar gasto**. Em segundos aparece uma
   linha nas **Gastos** da Sheet. Repete com um ganho (modo
   **Ganho**): deve aparecer nas **Ganhos** e somar ao Resumo.

## Detalhe (só quando precisares)

### Passar da cópia de teste para a Sheet verdadeira

Repete os passos do computador na Sheet verdadeira (o script vive
dentro de cada folha, por isso cola-se em cada uma). Antes de
ligares a verdadeira, **apaga os registos de teste** que criaste na
app durante os testes. Cada Sheet tem o seu código: usa o da Sheet
que queres ligar.

### Criar código novo (revogar telemóveis)

Na Sheet: menu **O meu dinheiro → Criar código novo** → **Yes**.
Isto substitui a palavra-passe: os telemóveis ligados com o código
antigo deixam de sincronizar (a app diz "a palavra-passe da ligação
não confere") até colares o código novo em **Ajustes**. Usar se
perderes o telemóvel ou partilhares o código por engano.

### Ligar manualmente (sem código)

Em **Ajustes → Ligar manualmente**: endereço = o `/exec` do Deploy
(passso 3 do computador); palavra-passe = a property `SECRET`
(**Project settings → Script properties** na Sheet). Botões
**Guardar ligação** e **Testar ligação** funcionam como antes.

### Atualizar o script no futuro

Cola o Code.gs novo no editor e faz **Deploy → Manage deployments
→ Edit → New version**; sem isso continua a servir a versão antiga.
Depois, menu **Ligar telemóvel** outra vez: mostra o mesmo código
se a palavra-passe e o endereço já estiverem guardados. Se a app
mostrar "o script publicado é antigo" no Resumo, é isto que falta.

### No dia a dia

- **＋** (botão redondo do meio) abre a folha de adicionar: montante
  no teclado próprio → **Continuar** → categoria, descrição, data
  (toca na pílula da data para a mudar) → **Guardar**. Para um
  ganho, muda para o modo **Ganho**.
- Separadores: **Início** (mês e movimentos), **Resumo** (poupança
  possível face ao objetivo, Tenhos/Queros contra os limites,
  gasto por categoria e fundo de emergência — por mês ou por ano;
  com a Sheet ligada são os valores calculados pelo Resumo dela,
  incluindo os escritos à mão), **Histórico** (todos os registos;
  é aqui que se apaga, com **Anular** para voltar atrás) e
  **Ajustes** (ligação).
- Sem rede, a app guarda tudo no telemóvel e sincroniza quando a
  rede voltar. Um registo só aparece como sincronizado quando a
  Sheet confirma esse registo.

## Se algo falhar

| O que vês | O que quer dizer / fazer |
| --- | --- |
| "Não encontrei um código de ligação neste texto" | O texto colado não é o código da janela. Copia outra vez da janela **Ligar telemóvel** (começa por `JOANINAS1`). |
| "Este código não funciona" | Alguma letra falhou na cópia, ou o código é de outra Sheet. Copia de novo com calma, da janela certa. |
| "Este é um código de uma versão antiga" | O código foi criado por uma versão anterior do script. Corre outra vez o menu **Ligar telemóvel** e copia o código novo. |
| "a palavra-passe da ligação não confere" | O código/palavra-passe não é o atual desta Sheet (pode teres criado código novo). Pede um código novo no menu e cola-o em **Ajustes**. |
| "o script publicado é antigo" (ecrã Resumo) | O web app está com uma versão anterior do código. Atualiza como em "Atualizar o script no futuro". Até lá, o Resumo mostra os valores só dos registos do telemóvel. |
| A janela pede o endereço /exec | A publicação ainda não existe ou o endereço detetado é o de teste (`/dev`). Publica (passo 3), cola o endereço `/exec` na janela e prime **Usar este endereço**. |
| "Não consegui chegar à tua Sheet" | Rede fraca/sem rede. Toca em **Tentar outra vez**. |
| Ganhos do Resumo não sobem | As células da linha 5 do Resumo têm valores escritos à mão: a janela **Ligar telemóvel** lista-as. Para passarem a somar a folha Ganhos, apaga o valor da célula (no Resumo) e corre o menu outra vez (ou **Deploy → New version** só se alterares o código). |

## Segurança, em curto

- O código de ligação **é** a tua palavra-passe: quem o tiver,
  consegue escrever linhas na Sheet. Guarda-o como guardavas a
  palavra-passe; a app nunca o publica, nunca o mostra outra vez
  depois de ligares e nunca o escreve em endereços nem em registos.
- Para revogar um telemóvel: **Criar código novo** na Sheet (ver
  acima). Para desligar só o telemóvel: **Ajustes → Desligar esta
  Sheet** (em "Ligar manualmente" / zona de perigo). Os registos
  guardados no telemóvel ficam lá.
- A app publicada não traz nenhum endereço nem palavra-passe: só
  existem nas Script properties da tua Sheet e neste telemóvel.
- Ao autorizar, o Google pede acesso **só a esta spreadsheet**
  (a anotação `@OnlyCurrentDoc` limita o script a esta folha):
  ler e escrever nela, e mostrar menus/janelas nela. Nada de outros
  ficheiros teus.

## O que o script faz (e não faz)

- Menu **O meu dinheiro**: **Ligar telemóvel** cria a palavra-passe
  se não existir (forte e aleatória, guardada nas Script
  properties), corre a preparação dos Ganhos e mostra o código de
  ligação — sempre o mesmo enquanto a palavra-passe não mudar.
  **Criar código novo** substitui a palavra-passe (com confirmação).
- Escreve só nas folhas **Gastos** e **Ganhos**, linhas 2–1000
  (os intervalos do Resumo): primeiro a linha com as células de
  entrada vazias. Nas Gastos escreve Data, Descrição, Categoria e
  Valor; a Caixa (coluna E) vem da fórmula habitual — o script só
  a escreve se a célula estiver vazia. Valida a categoria contra
  `Definições!A9:A20`; fora da lista, recusa.
- Cria a folha **Ganhos** com cabeçalhos `Data | Descrição |
  Valor (€) | _app_id` apenas se ela não existir; se já existir,
  não lhe toca. Liga-a ao Resumo (células B5:M5 vazias) sem alterar
  valores escritos à mão — e lista-os na janela de ligação.
- Guarda o id de cada registo da app numa coluna `_app_id`
  (F nas Gastos, D nas Ganhos) — evita duplicados ao reenviar após
  uma falha e permite apagar **só a linha certa** (limpa as células
  de entrada dessa linha; linhas escritas à mão não têm `_app_id` e
  nunca são tocadas).
- Lê também o ano inteiro do Resumo para o ecrã **Resumo** da app
  (`action=resumo`, só leitura): os 12 meses, os totais do ano
  (coluna N), as categorias de "EM QUE GASTEI" e o fundo de
  emergência — sempre os valores já calculados pelas fórmulas da
  Sheet, nunca recalculados.
- Nunca apaga linhas nem mexe em fórmulas existentes, e nunca
  escreve depois da linha 1000 (o script recusa em vez de pôr
  linhas invisíveis nos totais).
