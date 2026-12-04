// Servidor Express do FURIA Helpdesk (API REST + arquivos estáticos)

import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Database, comparePassword } from './src/db/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3000;
const AUTH_SECRET = process.env.AUTH_SECRET || 'furia-helpdesk-local-dev-secret-key';
const STATUS_VALIDOS = ['Recebido', 'Em andamento', 'Concluído'];
const ROLES_VALIDOS = ['funcionario', 'tecnico', 'admin'];

// Cria um token simples assinado com a chave secreta do servidor
function createAuthToken(user) {
  const dados = JSON.stringify({
    id: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000 // vale por 7 dias
  });
  const payload = Buffer.from(dados).toString('base64');
  const assinatura = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('hex');
  return `${payload}.${assinatura}`;
}

// Verifica se o token foi gerado pelo servidor e ainda não expirou
function verifyAuthToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, assinatura] = token.split('.');
  const esperada = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('hex');
  if (assinatura !== esperada) return null;

  try {
    const dados = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
    if (!dados.id || Date.now() > dados.exp) return null;
    return dados;
  } catch {
    return null;
  }
}

// Middleware: exige usuário logado (token válido no header Authorization)
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyAuthToken(token);

  if (!payload) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
  }

  try {
    const user = await Database.findUserById(payload.id);
    if (!user) return res.status(401).json({ error: 'Usuário não encontrado.' });
    req.user = user;
    return next();
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

// Middleware: restringe a rota para determinados perfis (ex: admin, tecnico)
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Você não tem permissão para realizar esta ação.' });
    }
    return next();
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Envia aviso no Telegram em segundo plano (se o .env tiver o token configurado)
function notifyTelegramAsync(ticket) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  const urgencia = escapeHtml((ticket.urgencia || 'media').toUpperCase());
  const msg = ticket.tipo === 'presencial'
    ? `🏃‍♂️ <b>NOVO CHAMADO PRESENCIAL</b>\n\n🎫 <b>Chamado:</b> #${escapeHtml(ticket.id)}\n👤 <b>Usuário:</b> ${escapeHtml(ticket.userName)}\n📍 <b>Local:</b> ${escapeHtml(ticket.local)}\n🛠️ <b>Serviço:</b> ${escapeHtml(ticket.tiposervico)}\n⚠️ <b>Urgência:</b> ${urgencia}`
    : `🚨 <b>NOVO PROBLEMA RELATADO</b>\n\n🎫 <b>Chamado:</b> #${escapeHtml(ticket.id)}\n👤 <b>Usuário:</b> ${escapeHtml(ticket.userName)}\n📌 <b>Assunto:</b> ${escapeHtml(ticket.titulo)}\n📂 <b>Categoria:</b> ${escapeHtml(ticket.categoria)}\n⚠️ <b>Urgência:</b> ${urgencia}`;

  fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text: msg, parse_mode: 'HTML' })
  }).catch((err) => console.error('[Telegram] Erro ao notificar:', err.message));
}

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
      banco: 'Supabase PostgreSQL (Cloud)',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return res.status(503).json({
      status: 'erro',
      banco: 'Supabase PostgreSQL (Cloud)',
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
    const token = createAuthToken(safeUser);
    return res.json({
      message: 'Login realizado com sucesso!',
      user: safeUser,
      token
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

    const token = createAuthToken(newUser);
    return res.status(201).json({
      message: 'Usuário cadastrado com sucesso!',
      user: newUser,
      token
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// ==============================================================================
// CHAMADOS / TICKETS (/api/tickets)
// ==============================================================================

// GET /api/tickets -> Listar todos os chamados (apenas técnico e admin)
app.get('/api/tickets', requireAuth, requireRole('admin', 'tecnico'), async (req, res) => {
  try {
    const tickets = await Database.findTickets({ status: req.query.status });
    return res.json(tickets);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/tickets/user/:userId -> Listar chamados de um usuário específico
app.get('/api/tickets/user/:userId', requireAuth, async (req, res) => {
  try {
    const isStaff = req.user.role === 'admin' || req.user.role === 'tecnico';
    if (!isStaff && req.user.id !== req.params.userId) {
      return res.status(403).json({ error: 'Acesso negado aos chamados de outro usuário.' });
    }
    const tickets = await Database.findTickets({ userId: req.params.userId });
    return res.json(tickets);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/tickets/:id -> Buscar chamado completo pelo ID (inclui anexo em Base64)
app.get('/api/tickets/:id', requireAuth, async (req, res) => {
  try {
    const ticket = await Database.findTicketById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Chamado não encontrado.' });
    }
    const isStaff = req.user.role === 'admin' || req.user.role === 'tecnico';
    if (!isStaff && ticket.userId !== req.user.id) {
      return res.status(403).json({ error: 'Acesso negado a este chamado.' });
    }
    return res.json(ticket);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/tickets -> Criar novo chamado
app.post('/api/tickets', requireAuth, async (req, res) => {
  try {
    const ticketPayload = {
      ...req.body,
      userId: req.user.id,
      userName: req.user.name || req.user.nome,
      userEmail: req.user.email
    };
    const ticket = await Database.createTicket(ticketPayload);

    // Dispara notificação ao Telegram sem bloquear a resposta ao usuário
    notifyTelegramAsync(ticket);

    return res.status(201).json({
      message: 'Chamado registrado com sucesso!',
      ticket
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// PUT /api/tickets/:id/status -> Atualizar status do chamado (apenas técnico e admin)
app.put('/api/tickets/:id/status', requireAuth, requireRole('admin', 'tecnico'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!status || !STATUS_VALIDOS.includes(status)) {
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

// DELETE /api/tickets/:id -> Excluir chamado (apenas admin)
app.delete('/api/tickets/:id', requireAuth, requireRole('admin'), async (req, res) => {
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

// GET /api/users -> Listar todos os usuários (apenas admin)
app.get('/api/users', requireAuth, requireRole('admin'), async (req, res) => {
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

// GET /api/users/:id -> Buscar usuário por ID (próprio usuário ou admin)
app.get('/api/users/:id', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'admin' && req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Acesso negado aos dados de outro usuário.' });
    }
    const user = await Database.findUserById(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
    return res.json(user);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/users -> Cadastrar novo colaborador pelo painel admin
app.post('/api/users', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (req.body.role && !ROLES_VALIDOS.includes(req.body.role)) {
      return res.status(400).json({ error: 'Perfil inválido.' });
    }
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
app.put('/api/users/:id', requireAuth, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const isSelf = req.user.id === req.params.id;
    if (!isAdmin && !isSelf) {
      return res.status(403).json({ error: 'Você não tem permissão para editar este usuário.' });
    }

    const updates = {
      name: req.body.name ?? req.body.nome,
      department: req.body.department
    };

    if (isAdmin && req.body.role !== undefined) {
      if (!ROLES_VALIDOS.includes(req.body.role)) {
        return res.status(400).json({ error: 'Perfil inválido.' });
      }
      if (isSelf && req.body.role !== req.user.role) {
        return res.status(400).json({ error: 'Você não pode alterar o seu próprio perfil de acesso.' });
      }
      updates.role = req.body.role;
    }

    const updated = await Database.updateUser(req.params.id, updates);
    return res.json({
      message: 'Colaborador atualizado com sucesso!',
      user: updated
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// DELETE /api/users/:id -> Remover colaborador (apenas admin)
app.delete('/api/users/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    if (req.user.id === req.params.id) {
      return res.status(400).json({ error: 'Você não pode remover a própria conta.' });
    }
    await Database.deleteUser(req.params.id);
    return res.json({ message: 'Usuário removido com sucesso.' });
  } catch (err) {
    const code = err.message.includes('não encontrado') ? 404 : 400;
    return res.status(code).json({ error: err.message });
  }
});

// Exporta o app Express para a Vercel e inicia localmente quando fora dela
export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`> Servidor FURIA Helpdesk rodando em http://localhost:${PORT}`);
    console.log('> Banco ativo: Supabase PostgreSQL (Cloud)');
  });
}
