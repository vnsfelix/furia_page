/**
 * ==============================================================================
 * FURIA Helpdesk - Servidor Backend (Express + Supabase / SQLite)
 * ==============================================================================
 * Fornece a API REST para autenticação, chamados e gerenciamento de usuários,
 * além de servir os arquivos do site (HTML, CSS, JS e imagens).
 */

import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database, comparePassword, isUsingSupabase } from './src/db/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3000;

// Permite requisições do frontend e leitura de JSON (incluindo imagens em Base64)
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Servir arquivos estáticos do site (HTML, CSS, JS, Imagens)
app.use(express.static(rootDir));

// ==============================================================================
// VERIFICAÇÃO DE STATUS (/api/health)
// ==============================================================================

app.get('/api/health', async (req, res) => {
  try {
    await Database.checkConnection();
    return res.json({
      status: 'online',
      banco: isUsingSupabase ? 'Supabase PostgreSQL (Cloud)' : 'SQLite3 (Local)',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return res.status(503).json({
      status: 'erro',
      banco: isUsingSupabase ? 'Supabase PostgreSQL (Cloud)' : 'SQLite3 (Local)',
      error: err.message
    });
  }
});

// ==============================================================================
// AUTENTICAÇÃO (/api/auth)
// ==============================================================================

// POST /api/auth/login -> Valida e-mail e senha
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Informe seu e-mail e senha.' });
    }

    const user = await Database.findUserByEmail(email);
    if (!user || !comparePassword(password, user.senha)) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    }

    const { senha: _removed, ...safeUser } = user;
    return res.json({
      message: 'Login realizado com sucesso!',
      user: safeUser
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/register -> Cadastro de novo funcionário
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Preencha todos os campos.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres.' });
    }

    const newUser = await Database.createUser({
      name,
      email,
      password,
      role: 'funcionario',
      department: 'Geral'
    });

    return res.status(201).json({
      message: 'Usuário cadastrado com sucesso!',
      user: newUser
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// ==============================================================================
// CHAMADOS / TICKETS (/api/tickets)
// ==============================================================================

// GET /api/tickets -> Listar todos os chamados (com filtro opcional ?status=...)
app.get('/api/tickets', async (req, res) => {
  try {
    const tickets = await Database.findTickets({ status: req.query.status });
    return res.json(tickets);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/tickets/user/:userId -> Listar chamados de um usuário específico
app.get('/api/tickets/user/:userId', async (req, res) => {
  try {
    const tickets = await Database.findTickets({ userId: req.params.userId });
    return res.json(tickets);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/tickets/:id -> Buscar chamado pelo ID
app.get('/api/tickets/:id', async (req, res) => {
  try {
    const ticket = await Database.findTicketById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Chamado não encontrado.' });
    }
    return res.json(ticket);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/tickets -> Criar novo chamado
app.post('/api/tickets', async (req, res) => {
  try {
    const ticket = await Database.createTicket(req.body);
    return res.status(201).json({
      message: 'Chamado registrado com sucesso!',
      ticket
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// PUT /api/tickets/:id/status -> Atualizar status do chamado
app.put('/api/tickets/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const statusValidos = ['Recebido', 'Em andamento', 'Concluído'];
    if (!status || !statusValidos.includes(status)) {
      return res.status(400).json({
        error: 'Status inválido. Use: Recebido, Em andamento ou Concluído.'
      });
    }

    const updated = await Database.updateTicketStatus(req.params.id, status);
    return res.json({
      message: 'Status atualizado com sucesso!',
      ticket: updated
    });
  } catch (err) {
    const code = err.message.includes('não encontrado') ? 404 : 400;
    return res.status(code).json({ error: err.message });
  }
});

// PUT /api/tickets/:id -> Atualizar dados do chamado
app.put('/api/tickets/:id', async (req, res) => {
  try {
    const updated = await Database.updateTicket(req.params.id, req.body);
    return res.json({
      message: 'Chamado atualizado com sucesso!',
      ticket: updated
    });
  } catch (err) {
    const code = err.message.includes('não encontrado') ? 404 : 400;
    return res.status(code).json({ error: err.message });
  }
});

// DELETE /api/tickets/:id -> Excluir chamado
app.delete('/api/tickets/:id', async (req, res) => {
  try {
    await Database.deleteTicket(req.params.id);
    return res.json({ message: 'Chamado excluído com sucesso.' });
  } catch (err) {
    const code = err.message.includes('não encontrado') ? 404 : 400;
    return res.status(code).json({ error: err.message });
  }
});

// ==============================================================================
// USUÁRIOS (/api/users)
// ==============================================================================

// GET /api/users -> Listar todos os usuários (aceita filtro ?role=...)
app.get('/api/users', async (req, res) => {
  try {
    let users = await Database.findUsers();
    if (req.query.role) {
      const roleFilter = String(req.query.role).toLowerCase();
      users = users.filter((u) => (u.role || '').toLowerCase() === roleFilter);
    }
    return res.json(users);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/tecnicos -> Listar apenas técnicos
app.get('/api/tecnicos', async (req, res) => {
  try {
    const users = await Database.findUsers();
    return res.json(users.filter((u) => u.role === 'tecnico'));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/clientes -> Listar apenas funcionários/clientes
app.get('/api/clientes', async (req, res) => {
  try {
    const users = await Database.findUsers();
    return res.json(users.filter((u) => u.role === 'funcionario'));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:id -> Buscar usuário por ID
app.get('/api/users/:id', async (req, res) => {
  try {
    const user = await Database.findUserById(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
    return res.json(user);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/users -> Cadastrar novo colaborador pelo painel admin
app.post('/api/users', async (req, res) => {
  try {
    const user = await Database.createUser(req.body);
    return res.status(201).json({
      message: 'Colaborador cadastrado com sucesso!',
      user
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// PUT /api/users/:id -> Atualizar nome, setor ou perfil
app.put('/api/users/:id', async (req, res) => {
  try {
    const updated = await Database.updateUser(req.params.id, req.body);
    return res.json({
      message: 'Colaborador atualizado com sucesso!',
      user: updated
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// DELETE /api/users/:id -> Remover colaborador
app.delete('/api/users/:id', async (req, res) => {
  try {
    await Database.deleteUser(req.params.id);
    return res.json({ message: 'Usuário removido com sucesso.' });
  } catch (err) {
    const code = err.message.includes('não encontrado') ? 404 : 400;
    return res.status(code).json({ error: err.message });
  }
});

// Exporta o app Express para funcionar na Vercel (Serverless)
export default app;

// Inicia o servidor localmente quando executado com "npm start"
const isMain =
  process.argv[1] &&
  (fileURLToPath(import.meta.url) === path.resolve(process.argv[1]) ||
    process.argv[1].endsWith('server.js'));

if (!process.env.VERCEL && isMain) {
  app.listen(PORT, () => {
    console.log(`> Servidor FURIA Helpdesk rodando em http://localhost:${PORT}`);
    console.log(`> Banco ativo: ${isUsingSupabase ? 'Supabase PostgreSQL (Cloud)' : 'SQLite3 (Local)'}`);
  });
}
