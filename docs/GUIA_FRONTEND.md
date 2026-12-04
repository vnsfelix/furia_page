# Guia Fácil do Frontend — FURIA Helpdesk

Este guia explica **todas as telas do site** usando linguagem simples, sem termos complicados, indo **do mais fácil ao mais difícil**. Em cada parte tem também **como explicar em 1 frase para o professor**.

---

## 🗺️ Como as 11 páginas do site se conectam

O site tem **3 tipos de usuário**: **Funcionário**, **Técnico** e **Admin**. Cada um entra na tela certa depois do login:

```mermaid
flowchart TD
    LOGIN[1. Login] -->|Não tem conta| CAD[2. Cadastro]
    CAD --> HOME[3. Tela Inicial]
    LOGIN -->|Funcionário| HOME
    LOGIN -->|Técnico| TEC[8. Painel Técnico]
    LOGIN -->|Admin| ADM[9. Painel Admin]

    HOME --> PROB[4. Relatar Problema]
    HOME --> PRES[5. Atendimento Presencial]
    HOME --> CHAM[6. Meus Chamados]
    HOME --> CONTA[7. Minha Conta]

    PROB -->|Enviou| ENV[10. Confirmação]
    PRES -->|Enviou| ENV
```

---

## 🟢 Nível 1 — O Mais Fácil: Telas de Entrada e Aviso (HTML básico)

Aqui é só estrutura básica de página: caixas de texto (`<input>`), botões (`<button>`) e links (`<a>`).

### 1. Tela de Login (`index.html`)
![Tela de Login](./prints/01-login.png)

- **O que tem na tela:** logo da FURIA, campo de e-mail, campo de senha (com olhinho para ver a senha), caixinha *"Lembrar de mim"*, botão *"Entrar na Conta"* e link para ir ao Cadastro.
- **Como funciona:** quando você clica em entrar, o `login.js` pega o e-mail e a senha digitados e manda para o servidor conferir. Se estiver certo, guarda os dados do usuário no navegador e abre a tela dele.
- **Lembrar de mim:** se marcar a caixinha, salva no `localStorage` (continua logado mesmo se fechar o navegador). Se não marcar, salva no `sessionStorage` (sai quando fechar a aba).

> 🗣️ **Como explicar pro professor:** *"A tela de login valida se o e-mail e a senha foram preenchidos, manda pro backend conferir e, se der certo, salva o usuário e redireciona conforme o cargo dele."*

### 2. Tela de Cadastro (`cadastro.html`)
![Tela de Cadastro](./prints/02-cadastro.png)

- **O que tem na tela:** Nome completo, E-mail, Senha e Confirmar senha.
- **Como funciona:** antes de enviar pro servidor, o `cadastro.js` confere 3 coisas simples:
  1. Se nenhum campo ficou vazio e se o e-mail tem `@` e `.`.
  2. Se a senha e a confirmação são iguais.
  3. Se a senha tem pelo menos 6 caracteres.
- Se passar, cria a conta no banco como **Funcionário** e já entra direto na Tela Inicial.

> 🗣️ **Como explicar pro professor:** *"O cadastro faz as validações básicas antes de enviar pro servidor, cria o usuário no banco e já faz o login automático."*

### 3. Tela de Confirmação (`enviados/index.html`) e Tela de Erro (`errado/index.html`)
![Tela de Confirmação](./prints/10-enviados.png)
![Tela de Erro](./prints/11-errado.png)

- **Confirmação:** quando um chamado é criado, o site abre `enviados/index.html?id=TK-12345`. O `enviados.js` lê esse `id` direto do endereço da página e mostra dentro da tag verde na tela.
- **Erro:** funciona igual — lê uma mensagem passada na URL (`?msg=...`) e mostra botões para voltar. Se a pessoa não estiver logada, esconde o ícone do avatar no canto superior direito.

> 🗣️ **Como explicar pro professor:** *"Essas duas telas leem parâmetros da URL (`id` ou `msg`) para dar um retorno claro pro usuário depois de enviar um chamado ou quando ocorre um erro."*

---

## 🟡 Nível 2 — O Visual do Site (Como o CSS foi organizado)

Para não ter que copiar e colar as mesmas cores em 11 arquivos diferentes, dividimos o CSS em **3 camadas**:

1. **`assets/css/base.css`** — É a "paleta de cores" do site. Aqui ficam guardadas as cores principais (fundo escuro, verde-limão `#d4ff3f`, vermelho de erro, verde de sucesso) e a fonte *Poppins*. Se quiser mudar a cor do site inteiro, muda num lugar só.
2. **`assets/css/components.css`** — É o visual de tudo que se repete em todas as páginas: o topo (logo + título + avatar), o menu suspenso do usuário, os botões, os campos de formulário, os alertas e as etiquetas coloridas de status.
3. **`assets/css/pages/...css`** — Só o visual exclusivo de cada tela.

### 4. Tela Inicial (`inicial/index.html`)
![Tela Inicial](./prints/03-inicial.png)

- **Saudação personalizada:** o `inicial.js` pega o nome salvo na sessão, recorta só o primeiro nome (`nome.split(' ')[0]`) e troca `"Colaborador"` pelo nome da pessoa.
- **Os 2 cards grandes:** ficam lado a lado no computador usando **CSS Grid** e um embaixo do outro no celular. Quando passa o mouse em cima, o card sobe um pouquinho e acende a borda verde.
- **Aviso de acesso negado:** se um funcionário tentar abrir a URL `/admin`, o site manda ele de volta pra cá com `?forbidden=1` e mostra um alerta vermelho avisando que ele não tem permissão.

> 🗣️ **Como explicar pro professor:** *"Dividimos o CSS em base, componentes compartilhados e estilo de cada página. A tela inicial personaliza o nome do usuário e usa CSS Grid para se adaptar ao celular."*

---

## 🟠 Nível 3 — JavaScript no Dia a Dia (Botões, Menus e Formulários)

### O arquivo `assets/js/app.js` (o "cérebro" compartilhado)
Em vez de repetir código em toda página, colocamos no `app.js` funções que **todas** as telas usam:
- **Menu do avatar (`initMenu`):** monta os links do menu conforme o cargo da pessoa (Admin vê *Painel Admin* e *Painel Técnico*; Técnico vê *Painel Técnico*; Funcionário vê só a área normal). Também fecha o menu se clicar fora ou apertar `ESC`.
- **Olhinho da senha (`setupPasswordToggle`):** quando clica no ícone de olho, muda o campo de `type="password"` (bolinhas) para `type="text"` (texto normal) e troca o desenho do olho.

### 5. Atendimento Presencial (`presencial/index.html`)
![Atendimento Presencial](./prints/05-presencial.png)

- **Como funciona:** o usuário escolhe o local (ex.: Estúdio, Recepção), o tipo de serviço, a urgência e escreve a descrição.
- Quando clica em enviar, o `presencial.js` impede a página de recarregar (`e.preventDefault()`), trava o botão para ninguém clicar 2 vezes, manda os dados para o backend e redireciona para a tela de confirmação.

> 🗣️ **Como explicar pro professor:** *"O formulário captura os selects e o texto, trava o botão durante o envio para evitar chamados duplicados e manda um JSON para a rota `POST /api/tickets`."*

### 6. Minha Conta (`conta/index.html`)
![Minha Conta](./prints/07-conta.png)

- **Avatar com a inicial:** pega a primeira letra do nome da pessoa e mostra dentro do círculo verde.
- **Modo leitura vs Modo edição:** os campos começam travados (`disabled`) para ninguém alterar sem querer. Ao clicar em *"Editar perfil"*, libera só **Nome** e **Departamento** (e-mail e cargo ficam travados por segurança).
- Ao clicar em *"Salvar Alterações"*, atualiza no banco, atualiza a sessão e já troca o nome no menu do topo na hora.

> 🗣️ **Como explicar pro professor:** *"A tela de perfil alterna os campos entre travado e editável, envia a atualização via `PUT /api/users/:id` e já atualiza o nome na sessão sem precisar recarregar."*

---

## 🔴 Nível 4 — Conversa com o Backend, Listas e Filtros

### Como o Frontend conversa com o Backend (`Furia.api`)
No `app.js`, criamos uma função `Furia.api(rota, metodo, dados)` que usa o `fetch()` do navegador. Ela faz 3 coisas automaticamente:
1. Coloca o **crachá (token)** do usuário logado no cabeçalho da requisição (`Authorization: Bearer ...`).
2. Transforma os dados em JSON e espera a resposta do servidor.
3. Se o servidor responder erro `401` (sessão vencida), desloga automaticamente e manda pro Login.

### 7. Meus Chamados (`chamados/index.html`)
![Meus Chamados](./prints/06-chamados.png)

- **Como funciona:** pede ao backend apenas os chamados daquele usuário (`GET /api/tickets/user/:id`) e desenha um card para cada chamado na tela.
- **Filtros (Todos / Recebidos / Em andamento / Concluídos):** os chamados já ficam guardados numa lista na memória. Quando você clica num filtro, o JS só filtra essa lista (`.filter()`) e redesenha na hora, sem precisar chamar o servidor de novo.

> 🗣️ **Como explicar pro professor:** *"Carregamos os chamados do usuário uma vez pela API e os botões de filtro filtram esse array em memória, deixando a troca de aba instantânea."*

### 8. Painel do Técnico (`tecnico/index.html`)
![Painel do Técnico](./prints/08-tecnico.png)

- **Quem entra:** só quem tem cargo `tecnico` ou `admin`.
- **Contadores no topo:** contam automaticamente quantos chamados existem no total, quantos estão abertos e quantos estão concluídos.
- **Busca + Filtro:** digitar na barra de pesquisa filtra na hora por título, nome do usuário, ID, local ou categoria — funcionando junto com os botões de status.
- **Mudar status:** cada linha tem um `<select>` colorido (amarelo = Recebido, azul = Em andamento, verde = Concluído). Quando o técnico troca o status, o site avisa o backend (`PUT /api/tickets/:id/status`) e atualiza os contadores na hora.

> 🗣️ **Como explicar pro professor:** *"O painel do técnico lista todos os chamados, permite buscar e filtrar por status e atualiza o status direto no banco pelo select da tabela."*

### 9. Painel Administrativo (`admin/index.html`)
![Painel Administrativo](./prints/09-admin.png)

- **Quem entra:** só quem tem cargo `admin`.
- **O que tem a mais que o Técnico:**
  1. Pode **excluir chamados** (com caixinha de confirmação antes de apagar).
  2. Tem o **cadastro de novos colaboradores** já escolhendo setor, cargo e senha inicial.
  3. Tem a **lista de todos os usuários**, onde pode mudar o setor, mudar o cargo ou remover alguém.
- **Trava de segurança:** na linha do próprio admin que está logado, o botão *Remover* não aparece e o cargo fica travado, para ele não se trancar pra fora do sistema sem querer.

> 🗣️ **Como explicar pro professor:** *"O painel admin reúne a gestão completa de chamados e o CRUD de usuários, com proteção para o administrador não excluir nem rebaixar a própria conta."*

---

## 🟣 Nível 5 — O Mais Difícil: Imagem Rápida no Upload e Segurança na Tela

### 10. Relatar Problema (`problemas/index.html`)
![Relatar Problema](./prints/04-problemas.png)

**Por que essa tela é a mais avançada?** Por causa do **envio de imagem**!
1. **Problema que tínhamos:** prints de tela em PNG podem ter 4 MB ou 5 MB. Enviar isso puro em texto (Base64) deixava o site super lento e estourava o limite do servidor.
2. **Como resolvemos no `problemas.js`:**
   - Quando o usuário escolhe uma imagem (clicando ou arrastando pra caixa), o código confere se tem no máximo 10 MB e **trava o botão de enviar** até terminar de preparar.
   - Ele carrega a imagem invisivelmente dentro de um `<canvas>` (uma "tela de desenho" do navegador), diminui o tamanho para no máximo `1280px` e salva em formato **JPEG** leve.
   - Assim, uma foto de **4 MB cai para ~120 KB** — envia em menos de 1 segundo!
   - Se for um **PDF**, não passa pelo canvas: mostra um ícone de pastinha na prévia e valida o tamanho.

### Ver Imagem sem travar a lista (`app.js`)
- Para a tela de *Meus Chamados*, *Técnico* e *Admin* abrir super rápido, a lista **não baixa as fotos inteiras** logo de cara — ela mostra só o botão **"🖼️ Ver Imagem"**.
- Só quando alguém **clica** nesse botão é que o site baixa a foto daquele chamado (`GET /api/tickets/:id`), guarda num cache na memória (`Furia.anexosCache`) e abre na janela grande (modal) com botão de baixar.

### Proteção contra código malicioso na tela (`Furia.escape`)
- Se alguém digitasse `<script>alert('hack')</script>` no título de um chamado, o navegador poderia executar isso.
- A função `Furia.escape()` troca `<` e `>` por texto comum antes de mostrar na tela, bloqueando esse tipo de ataque (chamado **XSS**).

> 🗣️ **Como explicar pro professor:** *"Para o anexo não deixar o site lento, comprimimos a imagem no navegador usando `<canvas>` antes de enviar e só baixamos a imagem completa quando alguém clica em Ver Imagem. E usamos `Furia.escape()` para impedir que alguém injete HTML ou script nos textos."*
