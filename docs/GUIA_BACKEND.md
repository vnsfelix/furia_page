# Guia Fácil do Backend — FURIA Helpdesk

Este guia explica **tudo o que acontece por trás dos panos (Backend)** do projeto **FURIA Helpdesk**, usando linguagem simples e analogias fáceis, indo **do mais fácil ao mais difícil**.

---

## 🗺️ Como o Backend funciona (Visão Geral)

Pense no site como um **restaurante**:
- O **Frontend (navegador)** é o **salão** onde o cliente vê o cardápio e faz pedidos.
- O **Backend (`server.js`)** é o **garçom** que leva o pedido, confere se a pessoa tem permissão e traz a resposta.
- O **Banco de Dados (`Supabase`)** é a **cozinha / despensa** onde tudo fica guardado de verdade.

```mermaid
flowchart LR
    F[Frontend<br/>Telas HTML/JS] -->|Pede dados em JSON| B[Backend<br/>backend/server.js]
    B -->|Confere login e cargo| S[Segurança<br/>Token + Permissões]
    S -->|Lê ou grava dados| DB[database.js]
    DB -->|Salva na nuvem| SUP[(Supabase<br/>PostgreSQL)]
    B -.->|Manda aviso| TG[Grupo do Telegram]
```

### Os poucos arquivos que formam o Backend
| Arquivo | O que ele faz (em português claro) |
| --- | --- |
| `package.json` | A lista de ferramentas instaladas (`express`, `cors`, `@supabase/supabase-js`) e o comando `npm start`. |
| `backend/server.js` | O servidor principal: recebe os pedidos do site, confere quem está logado e responde em JSON. |
| `backend/src/db/database.js` | Faz a ponte com o banco Supabase (buscar, criar, editar e apagar usuários e chamados). |
| `supabase_schema.sql` | O código SQL que cria as duas tabelas (`users` e `tickets`) lá no Supabase. |
| `.env` | Arquivo secreto com as senhas de conexão (fica só no seu computador ou na Vercel, nunca vai pro GitHub). |
| `vercel.json` | Ensina a Vercel a abrir as páginas HTML e mandar tudo que começa com `/api/` para o `server.js`. |

---

## 🟢 Nível 1 — O Mais Fácil: Subir o Servidor e Entregar o Site

No começo do `backend/server.js`, o **Express** (biblioteca do Node.js para criar servidores) faz 4 coisas simples:

1. **`app.use(cors())`** — Libera o frontend para conversar com o backend sem o navegador bloquear.
2. **`app.use(express.json({ limit: '15mb' }))`** — Ensina o servidor a entender mensagens em formato **JSON** (com espaço de até 15 MB para caber imagens anexadas).
3. **`app.use(express.static(rootDir))`** — Faz o servidor entregar os arquivos do site (`index.html`, CSS, JS e imagens) quando você acessa `http://localhost:3000`.
4. **Rota `GET /api/health`** — É o "teste de batimento cardíaco": faz uma consulta bem leve no Supabase e responde `{"status": "online"}` para provar que servidor e banco estão no ar.

> 🗣️ **Como explicar pro professor:** *"O Express serve os arquivos estáticos do site e expõe a nossa API em `/api/...` recebendo e devolvendo dados em JSON."*

---

## 🟡 Nível 2 — O Banco de Dados (Supabase)

Usamos o **Supabase** (um banco **PostgreSQL na nuvem**). Ele tem apenas **2 tabelas**:

1. **Tabela `users` (Usuários):** guarda `id`, `nome`, `email` (único, não deixa repetir), `senha` (embaralhada), `role` (`funcionario`, `tecnico` ou `admin`), `department` (setor) e data de criação.
2. **Tabela `tickets` (Chamados):** guarda `id` (ex.: `TK-48291`), quem abriu (`user_id`, `user_name`, `user_email`), `tipo` (`problemas` ou `presencial`), `titulo`, `categoria`, `local`, `tiposervico`, `descricao`, `urgencia`, `anexo`, `status` (`Recebido`, `Em andamento` ou `Concluído`) e data.

As duas tabelas são ligadas por **chave estrangeira** (`user_id` aponta para `users.id`) com `ON DELETE CASCADE` — isso significa que, se um usuário for removido, os chamados dele também são limpos automaticamente.

### Como o `database.js` trabalha
Ele lê as chaves `SUPABASE_URL` e `SUPABASE_KEY` do arquivo `.env`, conecta no Supabase e oferece funções prontas para o `server.js` usar:
- **Usuários:** `findUsers`, `findUserById`, `findUserByEmail`, `createUser`, `updateUser`, `deleteUser`.
- **Chamados:** `findTickets`, `findTicketById`, `createTicket`, `updateTicketStatus`, `deleteTicket`.

> 🗣️ **Como explicar pro professor:** *"Separamos o banco num arquivo próprio (`database.js`) conectado ao PostgreSQL no Supabase, com duas tabelas ligadas por chave estrangeira: `users` e `tickets`."*

---

## 🟠 Nível 3 — Todas as Rotas da API (O "Cardápio" do Servidor)

Cada botão do site chama uma dessas rotas em `backend/server.js`:

### Login e Cadastro (qualquer pessoa pode chamar)
- **`POST /api/auth/login`** — Confere e-mail e senha. Se bater, devolve os dados do usuário (sem a senha!) + um **token** (crachá de acesso).
- **`POST /api/auth/register`** — Cria uma conta nova de `funcionario` (exigindo e-mail válido e senha com 6+ caracteres) e já devolve o token.

### Chamados (precisa estar logado)
- **`POST /api/tickets`** — Cria um novo chamado no nome do usuário logado e avisa o grupo do Telegram.
- **`GET /api/tickets/user/:userId`** — Lista os chamados de um usuário (um funcionário só consegue ver os dele mesmo).
- **`GET /api/tickets`** *(só Técnico e Admin)* — Lista todos os chamados abertos no sistema.
- **`GET /api/tickets/:id`** — Busca **1 chamado completo** com o arquivo anexado (usado quando alguém clica em *"Ver Imagem"*).
- **`PUT /api/tickets/:id/status`** *(só Técnico e Admin)* — Troca o status entre `Recebido`, `Em andamento` e `Concluído`.
- **`DELETE /api/tickets/:id`** *(só Admin)* — Apaga um chamado do banco.

### Usuários (gerenciamento de conta e equipe)
- **`GET /api/users`** *(só Admin)* — Lista todos os colaboradores cadastrados.
- **`GET /api/users/:id`** — Pega os dados do perfil (só o próprio usuário ou o Admin).
- **`POST /api/users`** *(só Admin)* — Cadastra um novo funcionário, técnico ou admin pelo painel.
- **`PUT /api/users/:id`** — Atualiza nome e setor. Apenas o Admin pode mudar o `role` de outra pessoa (e o servidor bloqueia o Admin de rebaixar a si mesmo).
- **`DELETE /api/users/:id`** *(só Admin)* — Remove um colaborador (e bloqueia o Admin de apagar a própria conta).

> 🗣️ **Como explicar pro professor:** *"Seguimos o padrão REST: `GET` para buscar, `POST` para criar, `PUT` para atualizar e `DELETE` para apagar, separando rotas de autenticação, chamados e usuários."*

---

## 🔴 Nível 4 — Segurança (Senha Embaralhada, Crachá e Porteiro)

Esta parte impede que alguém invada o sistema ou burle as telas pelo F12 do navegador.

### 1. Senha nunca fica em texto puro (`hashPassword` / `comparePassword`)
- Antes de salvar no banco, a senha passa por **SHA-256**, que transforma `"123456"` num código embaralhado de 64 letras e números.
- Na hora do login, o servidor embaralha a senha digitada e vê se o código bate com o que está salvo no banco (também aceitando contas antigas salvas com `scrypt`).
- E antes de mandar os dados do usuário para o navegador, o campo `senha` é removido.

### 2. O "Crachá Assinado" (`createAuthToken` / `verifyAuthToken`)
Imagine que, quando você faz login, o servidor te entrega um **crachá** com seu ID, seu cargo e a data de validade (7 dias), **assinado com um carimbo secreto** que só o servidor conhece (`AUTH_SECRET`).
- Toda vez que o site faz um pedido (ex.: abrir a lista de chamados), ele mostra esse crachá no cabeçalho `Authorization: Bearer <token>`.
- Se alguém tentar falsificar o crachá mudando o cargo de `funcionario` para `admin`, a assinatura não bate e o servidor barra na hora!

### 3. Os dois "Porteiros" (Middlewares `requireAuth` e `requireRole`)
No Express, **middleware** é uma função que roda **antes** da rota principal:
- **`requireAuth` (Porteiro 1):** verifica se o crachá é válido e se o usuário existe no banco. Se não for, devolve erro **401 (Não autenticado)**.
- **`requireRole('admin')` (Porteiro 2):** verifica se o cargo do usuário tem permissão para entrar naquela rota. Se não tiver, devolve erro **403 (Proibido)**.

> 🗣️ **Como explicar pro professor:** *"As senhas são salvas com hash no banco, o login gera um token assinado com chave secreta, e dois middlewares (`requireAuth` e `requireRole`) protegem todas as rotas no servidor, retornando 401 se não estiver logado e 403 se não tiver permissão."*

---

## 🟣 Nível 5 — O Mais Avançado: Performance, Telegram e Vercel

### 1. Como deixamos a lista de chamados super rápida (`summarizeAttachment`)
- Se 30 chamados tivessem foto em Base64 e o backend mandasse todas as fotos juntas na lista (`GET /api/tickets`), a tela demoraria vários segundos para abrir.
- Por isso, na **listagem**, o `database.js` tira o Base64 pesado e manda só um aviso leve: *"este chamado tem uma imagem chamada print.jpg"*.
- Só quando alguém clica em **"Ver Imagem"** é que o site chama `GET /api/tickets/:id` e baixa a imagem daquele único chamado.

### 2. Aviso no Telegram sem travar o site (`notifyTelegramAsync`)
- O token do bot do Telegram fica escondido no `.env` do servidor (nunca no código do navegador, para ninguém roubar o bot).
- Quando um chamado é salvo, o servidor já responde **"Chamado criado!"** para o usuário e dispara a mensagem pro Telegram em segundo plano (sem fazer o usuário ficar esperando o Telegram responder).

### 3. Como funciona na Vercel (`vercel.json`)
- No seu computador, `npm start` abre a porta `3000` (`if (!process.env.VERCEL) app.listen(PORT)`).
- Na **Vercel**, o site roda sem precisar de um servidor ligado 24h (*Serverless*): o `vercel.json` entrega os HTMLs/CSS/JS direto da rede rápida da Vercel e só acorda o `backend/server.js` quando chega uma chamada em `/api/...`.

---

## 🎯 Colinha Rápida de Perguntas da Banca

| Se o professor perguntar... | Responda assim (curto e direto) |
| --- | --- |
| **"Por que vocês usam `.env`?"** | *"Para guardar chaves secretas (Supabase, Telegram e segredo do token) fora do código, sem subir senhas para o GitHub."* |
| **"Qual a diferença de erro 401 e 403?"** | *"401 é quando a pessoa não está logada ou o token venceu. 403 é quando está logada, mas o cargo dela não permite aquela ação."* |
| **"Se eu mudar meu cargo para `admin` no `localStorage`, consigo apagar usuários?"** | *"Não, porque o backend valida o token assinado e confere o cargo real direto no Supabase antes de deixar apagar."* |
| **"Por que a imagem não deixa a tela de chamados lenta?"** | *"Porque comprimimos no envio com `<canvas>` e, na listagem, o backend envia só o nome do anexo — a foto completa só baixa quando clicam para abrir."* |
| **"O que acontece se o Telegram cair na hora de abrir um chamado?"** | *"O chamado salva normalmente no Supabase e o usuário é redirecionado na hora, porque a notificação do Telegram roda em segundo plano."* |
