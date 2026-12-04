/**
 * ==============================================================================
 * FURIA Helpdesk - Banco de Dados (Supabase Cloud + Fallback SQLite Local)
 * ==============================================================================
 * 1. Nuvem (Supabase): Quando SUPABASE_URL e a chave do Supabase estiverem
 *    configurados (.env local ou variáveis da Vercel), o site usa o PostgreSQL
 *    do Supabase (tabelas `users` e `tickets`), mantendo os dados sempre ativos.
 * 2. Local (SQLite): Se não houver configuração do Supabase, o sistema cria
 *    automaticamente um banco SQLite local em backend/database.sqlite.
 */

import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../..');

// Carrega variáveis do arquivo .env da raiz (quando rodar localmente)
const envPath = path.resolve(rootDir, '.env');
if (fs.existsSync(envPath)) {
  const envFile = fs.readFileSync(envPath, 'utf8');
  for (const line of envFile.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [keyPart, ...valueParts] = trimmed.split('=');
      const key = keyPart.trim();
      if (!process.env[key]) {
        process.env[key] = valueParts.join('=').trim().replace(/^['"]|['"]$/g, '');
      }
    }
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY;

const hasRealSupabaseUrl = Boolean(
  SUPABASE_URL &&
  SUPABASE_URL.startsWith('https://') &&
  !SUPABASE_URL.includes('SEU-PROJETO')
);
const hasRealSupabaseKey = Boolean(
  SUPABASE_KEY &&
  !SUPABASE_KEY.includes('sua-chave')
);

export const isUsingSupabase = hasRealSupabaseUrl && hasRealSupabaseKey;

let supabase = null;
let db = null;

// Criptografia de senha com SHA-256 (compatível com supabase_schema.sql)
export function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password).trim()).digest('hex');
}

// Compara a senha digitada com a senha salva no banco
export function comparePassword(inputPassword, storedValue) {
  if (!inputPassword || !storedValue) return false;
  const cleanInput = String(inputPassword).trim();
  const cleanStored = String(storedValue).trim();

  // Compatibilidade caso alguma senha já tenha sido salva com scrypt
  if (cleanStored.startsWith('scrypt$')) {
    const parts = cleanStored.split('$');
    if (parts.length === 3) {
      const derived = crypto.scryptSync(cleanInput, parts[1], 64);
      const saved = Buffer.from(parts[2], 'hex');
      if (derived.length === saved.length) {
        return crypto.timingSafeEqual(derived, saved);
      }
    }
    return false;
  }

  const inputHash = hashPassword(cleanInput);
  if (cleanStored.length === 64 && /^[0-9a-f]+$/i.test(cleanStored)) {
    return inputHash.toLowerCase() === cleanStored.toLowerCase();
  }

  return cleanInput === cleanStored;
}

if (isUsingSupabase) {
  const supabaseOptions = typeof globalThis.WebSocket === 'undefined'
    ? { realtime: { transport: class NoopWebSocket {} } }
    : {};
  supabase = createClient(SUPABASE_URL, SUPABASE_KEY, supabaseOptions);
  console.log(`> Conectado ao Supabase: ${SUPABASE_URL}`);
} else {
  // Fallback automático para SQLite nativo do Node.js
  const { DatabaseSync } = await import('node:sqlite');
  let dbPath = path.resolve(__dirname, '../../database.sqlite');

  if (process.env.VERCEL) {
    dbPath = path.join(os.tmpdir(), 'furia_database.sqlite');
  }

  db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(50) PRIMARY KEY,
      nome VARCHAR(100) NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      senha VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'funcionario',
      department VARCHAR(50) DEFAULT 'Geral',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id VARCHAR(50) PRIMARY KEY,
      user_id VARCHAR(50) NOT NULL,
      user_name VARCHAR(100) NOT NULL,
      user_email VARCHAR(100) NOT NULL,
      tipo VARCHAR(30) NOT NULL,
      titulo VARCHAR(150) NOT NULL,
      categoria VARCHAR(50),
      local VARCHAR(50),
      tiposervico VARCHAR(50),
      descricao TEXT NOT NULL,
      urgencia VARCHAR(20) DEFAULT 'media',
      anexo TEXT,
      status VARCHAR(30) DEFAULT 'Recebido',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Cria administrador padrão se não existir
  const hasAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@furia.gg');
  if (!hasAdmin) {
    db.prepare(`
      INSERT INTO users (id, nome, email, senha, role, department)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'usr_admin',
      'Administrador FURIA',
      'admin@furia.gg',
      hashPassword('VAG2026@'),
      'admin',
      'Tecnologia & Operações'
    );
  }

  // Cria técnico padrão se não existir
  const hasTecnico = db.prepare('SELECT id FROM users WHERE email = ?').get('tecnico@furia.gg');
  if (!hasTecnico) {
    db.prepare(`
      INSERT INTO users (id, nome, email, senha, role, department)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'usr_tecnico',
      'Técnico Suporte FURIA',
      'tecnico@furia.gg',
      hashPassword('TecFuria2026@'),
      'tecnico',
      'Suporte Técnico & TI'
    );
  }
}

function formatUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.nome,
    nome: row.nome,
    email: row.email,
    role: row.role,
    department: row.department,
    createdAt: row.created_at,
    created_at: row.created_at
  };
}

function summarizeAttachment(anexo) {
  if (!anexo) return null;
  if (typeof anexo === 'object') {
    const url = anexo.data || anexo.url || '';
    const isImage = !!(anexo.type && anexo.type.startsWith('image/')) || String(url).startsWith('data:image');
    return {
      name: anexo.name || 'Anexo',
      type: anexo.type || (isImage ? 'image/jpeg' : 'application/octet-stream'),
      isImage,
      hasData: Boolean(url)
    };
  }
  const str = String(anexo).trim();
  if (!str) return null;
  if (str.startsWith('{')) {
    try {
      const obj = JSON.parse(str);
      const url = obj.data || obj.url || '';
      const isImage = !!(obj.type && obj.type.startsWith('image/')) || String(url).startsWith('data:image');
      return {
        name: obj.name || 'Anexo',
        type: obj.type || (isImage ? 'image/jpeg' : 'application/octet-stream'),
        isImage,
        hasData: Boolean(url)
      };
    } catch {
      return { name: 'Anexo', type: 'application/octet-stream', isImage: false, hasData: false };
    }
  }
  if (str.startsWith('data:image')) {
    return { name: 'Imagem anexada', type: 'image/jpeg', isImage: true, hasData: true };
  }
  return { name: str, type: 'application/octet-stream', isImage: false, hasData: false };
}

function formatTicket(row, { includeAttachmentData = true } = {}) {
  if (!row) return null;
  const attachmentMeta = summarizeAttachment(row.anexo);
  return {
    id: row.id,
    userId: row.user_id,
    user_id: row.user_id,
    userName: row.user_name,
    user_name: row.user_name,
    userEmail: row.user_email,
    user_email: row.user_email,
    tipo: row.tipo,
    titulo: row.titulo,
    categoria: row.categoria,
    local: row.local,
    tiposervico: row.tiposervico,
    descricao: row.descricao,
    urgencia: row.urgencia,
    anexo: includeAttachmentData ? row.anexo : attachmentMeta,
    hasAttachment: Boolean(attachmentMeta && attachmentMeta.hasData),
    status: row.status,
    data: row.created_at,
    created_at: row.created_at
  };
}

function handleSupabaseError(error, context) {
  console.error(`[Supabase ${context}]`, error.code, error.message);
  if (error.code === '23505' || String(error.message).toLowerCase().includes('unique')) {
    throw new Error('Este e-mail já está cadastrado no sistema.');
  }
  throw new Error('Erro ao acessar o banco de dados. Verifique a conexão com o Supabase.');
}

export const Database = {
  // --- VERIFICAÇÃO DE CONEXÃO ---
  async checkConnection() {
    if (isUsingSupabase) {
      const { error } = await supabase.from('users').select('id').limit(1);
      if (error) handleSupabaseError(error, 'health');
      return true;
    }
    db.prepare('SELECT 1').get();
    return true;
  },

  // --- USUÁRIOS ---
  async findUsers() {
    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('users')
        .select('id, nome, email, role, department, created_at')
        .order('created_at', { ascending: false });
      if (error) handleSupabaseError(error, 'findUsers');
      return (data || []).map(formatUser);
    }
    const rows = db
      .prepare('SELECT id, nome, email, role, department, created_at FROM users ORDER BY created_at DESC')
      .all();
    return rows.map(formatUser);
  },

  async findUserById(id) {
    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('users')
        .select('id, nome, email, role, department, created_at')
        .eq('id', id)
        .maybeSingle();
      if (error) handleSupabaseError(error, 'findUserById');
      return formatUser(data);
    }
    const row = db
      .prepare('SELECT id, nome, email, role, department, created_at FROM users WHERE id = ?')
      .get(id);
    return formatUser(row);
  },

  async findUserByEmail(email) {
    const cleanEmail = String(email).trim().toLowerCase();
    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .ilike('email', cleanEmail)
        .maybeSingle();
      if (error) handleSupabaseError(error, 'findUserByEmail');
      if (!data) return null;
      return { ...formatUser(data), senha: data.senha };
    }
    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
      .get(cleanEmail);
    if (!row) return null;
    return { ...formatUser(row), senha: row.senha };
  },

  async createUser({ name, nome, email, password, senha, role = 'funcionario', department = 'Geral' }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const finalName = String(name || nome || '').trim();
    const rawPassword = String(password || senha || '123456').trim();

    if (!finalName || !cleanEmail) {
      throw new Error('Nome e e-mail são obrigatórios.');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Informe um endereço de e-mail válido.');
    }

    const id = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const hashedPassword = hashPassword(rawPassword);

    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('users')
        .insert({
          id,
          nome: finalName,
          email: cleanEmail,
          senha: hashedPassword,
          role,
          department: department || 'Geral'
        })
        .select('id, nome, email, role, department, created_at')
        .single();

      if (error) handleSupabaseError(error, 'createUser');
      return formatUser(data);
    }

    try {
      db.prepare(`
        INSERT INTO users (id, nome, email, senha, role, department)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, finalName, cleanEmail, hashedPassword, role, department || 'Geral');

      return this.findUserById(id);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        throw new Error('Este e-mail já está cadastrado no sistema.');
      }
      throw err;
    }
  },

  async updateUser(id, { name, nome, department, role }) {
    const current = await this.findUserById(id);
    if (!current) throw new Error('Usuário não encontrado.');

    const newName = String(name || nome || current.name).trim();
    const newDept = String(department || current.department || 'Geral').trim();
    const newRole = role || current.role;

    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('users')
        .update({ nome: newName, department: newDept, role: newRole })
        .eq('id', id)
        .select('id, nome, email, role, department, created_at')
        .single();
      if (error) handleSupabaseError(error, 'updateUser');
      return formatUser(data);
    }

    db.prepare('UPDATE users SET nome = ?, department = ?, role = ? WHERE id = ?')
      .run(newName, newDept, newRole, id);
    return this.findUserById(id);
  },

  async deleteUser(id) {
    if (isUsingSupabase) {
      const { data, error } = await supabase.from('users').delete().eq('id', id).select('id');
      if (error) handleSupabaseError(error, 'deleteUser');
      if (!data || data.length === 0) throw new Error('Usuário não encontrado.');
      return true;
    }
    const res = db.prepare('DELETE FROM users WHERE id = ?').run(id);
    if (res.changes === 0) throw new Error('Usuário não encontrado.');
    return true;
  },

  // --- CHAMADOS / TICKETS ---
  async findTickets(filter = {}) {
    const includeAttachmentData = Boolean(filter.includeAttachmentData);
    if (isUsingSupabase) {
      let query = supabase.from('tickets').select('*');
      if (filter.userId) query = query.eq('user_id', filter.userId);
      if (filter.status) query = query.ilike('status', filter.status);
      query = query.order('created_at', { ascending: false });

      const { data, error } = await query;
      if (error) handleSupabaseError(error, 'findTickets');
      return (data || []).map((row) => formatTicket(row, { includeAttachmentData }));
    }

    let sql = 'SELECT * FROM tickets';
    const clauses = [];
    const params = [];

    if (filter.userId) {
      clauses.push('user_id = ?');
      params.push(filter.userId);
    }
    if (filter.status) {
      clauses.push('LOWER(status) = LOWER(?)');
      params.push(filter.status);
    }
    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    sql += ' ORDER BY created_at DESC';

    const rows = db.prepare(sql).all(...params);
    return rows.map((row) => formatTicket(row, { includeAttachmentData }));
  },

  async findTicketById(id) {
    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) handleSupabaseError(error, 'findTicketById');
      return formatTicket(data);
    }
    const row = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
    return formatTicket(row);
  },

  async createTicket(data) {
    const id = `TK-${Math.floor(10000 + Math.random() * 90000)}`;
    const userId = data.userId || data.user_id || 'usr_admin';
    const userName = data.userName || data.user_name || 'Usuário';
    const userEmail = data.userEmail || data.user_email || 'usuario@furia.gg';
    const tipo = data.tipo || 'problemas';
    const titulo = String(data.titulo || 'Chamado Técnico').trim();
    const categoria = data.categoria || 'Geral';
    const local = data.local || '';
    const tiposervico = data.tiposervico || '';
    const descricao = String(data.descricao || '').trim();
    const urgencia = data.urgencia || 'media';
    const anexo = data.anexo
      ? (typeof data.anexo === 'object' ? JSON.stringify(data.anexo) : String(data.anexo))
      : null;
    const status = 'Recebido';

    if (isUsingSupabase) {
      const { data: created, error } = await supabase
        .from('tickets')
        .insert({
          id,
          user_id: userId,
          user_name: userName,
          user_email: userEmail,
          tipo,
          titulo,
          categoria,
          local,
          tiposervico,
          descricao,
          urgencia,
          anexo,
          status
        })
        .select()
        .single();
      if (error) handleSupabaseError(error, 'createTicket');
      return formatTicket(created);
    }

    db.prepare(`
      INSERT INTO tickets (
        id, user_id, user_name, user_email, tipo, titulo,
        categoria, local, tiposervico, descricao, urgencia, anexo, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, userId, userName, userEmail, tipo, titulo,
      categoria, local, tiposervico, descricao, urgencia, anexo, status
    );

    return this.findTicketById(id);
  },

  async updateTicketStatus(id, status) {
    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('tickets')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) handleSupabaseError(error, 'updateTicketStatus');
      if (!data) throw new Error('Chamado não encontrado.');
      return formatTicket(data);
    }

    const res = db.prepare('UPDATE tickets SET status = ? WHERE id = ?').run(status, id);
    if (res.changes === 0) throw new Error('Chamado não encontrado.');
    return this.findTicketById(id);
  },

  async updateTicket(id, updates) {
    const current = await this.findTicketById(id);
    if (!current) throw new Error('Chamado não encontrado.');

    const patch = {
      titulo: updates.titulo || current.titulo,
      descricao: updates.descricao || current.descricao,
      urgencia: updates.urgencia || current.urgencia,
      status: updates.status || current.status,
      categoria: updates.categoria ?? current.categoria,
      local: updates.local ?? current.local,
      tiposervico: updates.tiposervico ?? current.tiposervico
    };

    if (isUsingSupabase) {
      const { data, error } = await supabase
        .from('tickets')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) handleSupabaseError(error, 'updateTicket');
      return formatTicket(data);
    }

    db.prepare(`
      UPDATE tickets
      SET titulo = ?, descricao = ?, urgencia = ?, status = ?, categoria = ?, local = ?, tiposervico = ?
      WHERE id = ?
    `).run(
      patch.titulo, patch.descricao, patch.urgencia, patch.status,
      patch.categoria, patch.local, patch.tiposervico, id
    );

    return this.findTicketById(id);
  },

  async deleteTicket(id) {
    if (isUsingSupabase) {
      const { data, error } = await supabase.from('tickets').delete().eq('id', id).select('id');
      if (error) handleSupabaseError(error, 'deleteTicket');
      if (!data || data.length === 0) throw new Error('Chamado não encontrado.');
      return true;
    }
    const res = db.prepare('DELETE FROM tickets WHERE id = ?').run(id);
    if (res.changes === 0) throw new Error('Chamado não encontrado.');
    return true;
  }
};
