# Backend - FURIA Helpdesk

Servidor **Node.js + Express** que serve o site e disponibiliza a API REST conectada ao **Supabase** (ou **SQLite** local como fallback).

## Estrutura

- `server.js`: configuração do Express e rotas da API REST.
- `src/db/database.js`: conexão com o Supabase (ou SQLite local) e operações CRUD nas tabelas `users` e `tickets`.

## Rotas da API

### Status
- `GET /api/health` — verifica se o servidor e o banco estão online.

### Autenticação
- `POST /api/auth/login` — login com e-mail e senha.
- `POST /api/auth/register` — cadastro de novo colaborador.

### Chamados
- `GET /api/tickets` — lista todos os chamados (aceita `?status=...`).
- `GET /api/tickets/user/:userId` — lista os chamados de um usuário.
- `GET /api/tickets/:id` — busca um chamado pelo ID.
- `POST /api/tickets` — registra um novo chamado.
- `PUT /api/tickets/:id/status` — altera o status (`Recebido`, `Em andamento`, `Concluído`).
- `PUT /api/tickets/:id` — atualiza dados de um chamado.
- `DELETE /api/tickets/:id` — exclui um chamado.

### Usuários
- `GET /api/users` — lista todos os usuários (aceita `?role=...`).
- `GET /api/tecnicos` — lista apenas técnicos.
- `GET /api/clientes` — lista apenas funcionários.
- `GET /api/users/:id` — busca um usuário pelo ID.
- `POST /api/users` — cadastra novo usuário pelo painel admin.
- `PUT /api/users/:id` — atualiza nome, setor ou perfil.
- `DELETE /api/users/:id` — remove um usuário.
