# FURIA Helpdesk

Sistema web de abertura e gerenciamento de chamados de suporte interno da equipe FURIA, feito com **HTML, CSS, JavaScript, Node.js (Express)** e banco de dados **Supabase (PostgreSQL)** com fallback local em **SQLite**.

## Funcionalidades

- **Login e Cadastro** de colaboradores (com senha criptografada em SHA-256).
- **Perfis de acesso:** Funcionário, Técnico de Suporte e Administrador.
- **Abertura de chamados:** Problemas técnicos (com anexo de imagem) e Atendimento presencial.
- **Notificação no Telegram:** Aviso automático no grupo de suporte quando um chamado é aberto.
- **Painel Técnico e Painel Admin:** Acompanhamento, filtros, alteração de status e gestão de usuários.

## Como rodar localmente

1. Instale as dependências:
   ```bash
   npm install
   ```
2. *(Opcional)* Copie `.env.example` para `.env` e coloque sua `SUPABASE_URL` e `SUPABASE_KEY` para usar o banco na nuvem. Se não criar o `.env`, o projeto cria um banco SQLite local automaticamente.
3. Inicie o servidor:
   ```bash
   npm start
   ```
4. Acesse no navegador: `http://localhost:3000`

## Banco de dados na nuvem (Supabase + Vercel)

Para deixar o site sempre online na Vercel com dados salvos na nuvem:

1. No **SQL Editor** do Supabase, execute o script [`supabase_schema.sql`](supabase_schema.sql) para criar as tabelas `users` e `tickets`.
2. Nas configurações da **Vercel** (*Environment Variables*), adicione:
   - `SUPABASE_URL`
   - `SUPABASE_KEY` (ou `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY`)
3. Faça o deploy. O site ficará ativo usando o Supabase automaticamente.

## Contas padrão (para testes)

- **Admin:** `admin@furia.gg` / `VAG2026@`
- **Técnico:** `tecnico@furia.gg` / `TecFuria2026@`
