# Documentação do Projeto

Visão geral simples da estrutura de pastas, páginas e banco de dados.

## Estrutura das páginas

Cada tela tem seu HTML e seus respectivos arquivos de script e estilo em `assets/`:

| Página             | HTML                    | JavaScript                      | CSS                                |
| :---               | :---                    | :---                            | :---                               |
| Login              | `index.html`            | `assets/js/pages/login.js`      | `assets/css/pages/login.css`       |
| Cadastro           | `cadastro.html`         | `assets/js/pages/cadastro.js`   | `assets/css/pages/cadastro.css`    |
| Inicial            | `inicial/index.html`    | `assets/js/pages/inicial.js`    | `assets/css/pages/inicial.css`     |
| Painel Admin       | `admin/index.html`      | `assets/js/pages/admin.js`      | `assets/css/pages/admin.css`       |
| Painel Técnico     | `tecnico/index.html`    | `assets/js/pages/tecnico.js`    | `assets/css/pages/tecnico.css`     |
| Meus Chamados      | `chamados/index.html`   | `assets/js/pages/chamados.js`   | `assets/css/pages/chamados.css`    |
| Minha Conta        | `conta/index.html`      | `assets/js/pages/conta.js`      | `assets/css/pages/conta.css`       |
| Chamado Presencial | `presencial/index.html` | `assets/js/pages/presencial.js` | `assets/css/pages/presencial.css`  |
| Chamado Técnico    | `problemas/index.html`  | `assets/js/pages/problemas.js`  | `assets/css/pages/problemas.css`   |
| Sucesso / Enviado  | `enviados/index.html`   | `assets/js/pages/enviados.js`   | `assets/css/pages/enviados.css`    |
| Erro / Não Enviado | `errado/index.html`     | `assets/js/pages/errado.js`     | `assets/css/pages/errado.css`      |

Arquivos compartilhados por todas as telas:
- `assets/js/app.js`: sessão do usuário, menu do topo, chamadas da API (`fetch`) e visualização de imagens.
- `assets/css/base.css` e `assets/css/components.css`: cores, fontes e componentes visuais.

## Banco de dados e backend

O backend em `backend/` usa **Node.js + Express** e apenas **2 tabelas** definidas em `supabase_schema.sql`:

- **`users`**: `id`, `nome`, `email`, `senha` (hash SHA-256), `role` (`admin`, `tecnico` ou `funcionario`), `department`, `created_at`.
- **`tickets`**: `id`, `user_id`, `user_name`, `user_email`, `tipo`, `titulo`, `categoria`, `local`, `tiposervico`, `descricao`, `urgencia`, `anexo`, `status`, `created_at`.

Quando as variáveis `SUPABASE_URL` e `SUPABASE_KEY` estão configuradas (no `.env` ou na Vercel), os dados ficam salvos no **Supabase (PostgreSQL)**. Sem essas variáveis localmente, o sistema usa **SQLite** automaticamente para facilitar testes offline.
