// Conexão com o banco de dados Supabase (PostgreSQL)

import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../../../.env');

// Carrega as variáveis do arquivo .env (ambiente local)
if (fs.existsSync(envPath)) {
  const linhas = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const linha of linhas) {
    const limpa = linha.trim();
    if (!limpa || limpa.startsWith('#') || !limpa.includes('=')) continue;
    const pos = limpa.indexOf('=');
    const chave = limpa.slice(0, pos).trim();
    const valor = limpa.slice(pos + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[chave]) process.env[chave] = valor;
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error('Configure SUPABASE_URL e SUPABASE_KEY no arquivo .env.');
}

// Compatibilidade com Node 18 (que não possui WebSocket nativo usado pelo Realtime)
const options = typeof globalThis.WebSocket === 'undefined'
  ? { realtime: { transport: class {} } }
  : {};

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, options);
console.log(`> Conectado ao Supabase: ${SUPABASE_URL}`);

// Gera hash SHA-256 da senha
export function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password).trim()).digest('hex');
}

// Compara a senha digitada com o hash salvo no banco (SHA-256 ou scrypt legado)
export function comparePassword(inputPassword, storedValue) {
  if (!inputPassword || !storedValue) return false;
  const digitada = String(inputPassword).trim();
  const salva = String(storedValue).trim();

  if (salva.startsWith('scrypt$')) {
    const [, salt, hash] = salva.split('$');
    return crypto.scryptSync(digitada, salt, 64).toString('hex') === hash;
  }

  return hashPassword(digitada) === salva || digitada === salva;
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
    created_at: row.created_at
  };
}

// Retorna apenas o resumo do anexo (sem o Base64 pesado) para a listagem ficar rápida
function summarizeAttachment(anexo) {
  if (!anexo) return null;
  let obj = anexo;

  if (typeof anexo === 'string') {
    const str = anexo.trim();
    if (!str) return null;
    if (str.startsWith('data:image')) {
      return { name: 'Imagem anexada', type: 'image/jpeg', isImage: true, hasData: true };
    }
    try {
      obj = JSON.parse(str);
    } catch {
      return { name: str, type: 'application/octet-stream', isImage: false, hasData: false };
    }
  }

  const url = obj.data || obj.url || '';
  const isImage = Boolean(obj.type && obj.type.startsWith('image/')) || String(url).startsWith('data:image');
  return {
    name: obj.name || 'Anexo',
    type: obj.type || (isImage ? 'image/jpeg' : 'application/octet-stream'),
    isImage,
    hasData: Boolean(url)
  };
}

function formatTicket(row, includeAttachmentData = true) {
  if (!row) return null;
  const resumo = summarizeAttachment(row.anexo);
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    tipo: row.tipo,
    titulo: row.titulo,
    categoria: row.categoria,
    local: row.local,
    tiposervico: row.tiposervico,
    descricao: row.descricao,
    urgencia: row.urgencia,
    anexo: includeAttachmentData ? row.anexo : resumo,
    status: row.status,
    created_at: row.created_at
  };
}

function handleError(error, contexto) {
  console.error(`[Supabase ${contexto}]`, error.code, error.message);
  if (error.code === '23505' || String(error.message).toLowerCase().includes('unique')) {
    throw new Error('Este e-mail já está cadastrado no sistema.');
  }
  throw new Error('Erro ao acessar o banco de dados.');
}

export const Database = {
  async checkConnection() {
    const { error } = await supabase.from('users').select('id').limit(1);
    if (error) handleError(error, 'health');
    return true;
  },

  // --- USUÁRIOS ---
  async findUsers() {
    const { data, error } = await supabase
      .from('users')
      .select('id, nome, email, role, department, created_at')
      .order('created_at', { ascending: false });
    if (error) handleError(error, 'findUsers');
    return (data || []).map(formatUser);
  },

  async findUserById(id) {
    const { data, error } = await supabase
      .from('users')
      .select('id, nome, email, role, department, created_at')
      .eq('id', id)
      .maybeSingle();
    if (error) handleError(error, 'findUserById');
    return formatUser(data);
  },

  async findUserByEmail(email) {
    const cleanEmail = String(email).trim().toLowerCase();
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .ilike('email', cleanEmail)
      .maybeSingle();
    if (error) handleError(error, 'findUserByEmail');
    if (!data) return null;
    return { ...formatUser(data), senha: data.senha };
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
    const { data, error } = await supabase
      .from('users')
      .insert({
        id,
        nome: finalName,
        email: cleanEmail,
        senha: hashPassword(rawPassword),
        role,
        department: department || 'Geral'
      })
      .select('id, nome, email, role, department, created_at')
      .single();

    if (error) handleError(error, 'createUser');
    return formatUser(data);
  },

  async updateUser(id, { name, nome, department, role }) {
    const current = await this.findUserById(id);
    if (!current) throw new Error('Usuário não encontrado.');

    const { data, error } = await supabase
      .from('users')
      .update({
        nome: String(name || nome || current.name).trim(),
        department: String(department || current.department || 'Geral').trim(),
        role: role || current.role
      })
      .eq('id', id)
      .select('id, nome, email, role, department, created_at')
      .single();

    if (error) handleError(error, 'updateUser');
    return formatUser(data);
  },

  async deleteUser(id) {
    const { data, error } = await supabase.from('users').delete().eq('id', id).select('id');
    if (error) handleError(error, 'deleteUser');
    if (!data || data.length === 0) throw new Error('Usuário não encontrado.');
    return true;
  },

  // --- CHAMADOS ---
  async findTickets(filter = {}) {
    let query = supabase.from('tickets').select('*');
    if (filter.userId) query = query.eq('user_id', filter.userId);
    if (filter.status) query = query.ilike('status', filter.status);
    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;
    if (error) handleError(error, 'findTickets');
    return (data || []).map((row) => formatTicket(row, false));
  },

  async findTicketById(id) {
    const { data, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) handleError(error, 'findTicketById');
    return formatTicket(data, true);
  },

  async createTicket(data) {
    const id = `TK-${Math.floor(10000 + Math.random() * 90000)}`;
    const anexo = data.anexo
      ? (typeof data.anexo === 'object' ? JSON.stringify(data.anexo) : String(data.anexo))
      : null;

    const { data: created, error } = await supabase
      .from('tickets')
      .insert({
        id,
        user_id: data.userId,
        user_name: data.userName || 'Usuário',
        user_email: data.userEmail || '',
        tipo: data.tipo || 'problemas',
        titulo: String(data.titulo || 'Chamado Técnico').trim(),
        categoria: data.categoria || 'Geral',
        local: data.local || '',
        tiposervico: data.tiposervico || '',
        descricao: String(data.descricao || '').trim(),
        urgencia: data.urgencia || 'media',
        anexo,
        status: 'Recebido'
      })
      .select()
      .single();

    if (error) handleError(error, 'createTicket');
    return formatTicket(created, true);
  },

  async updateTicketStatus(id, status) {
    const { data, error } = await supabase
      .from('tickets')
      .update({ status })
      .eq('id', id)
      .select()
      .single();
    if (error) handleError(error, 'updateTicketStatus');
    if (!data) throw new Error('Chamado não encontrado.');
    return formatTicket(data, false);
  },

  async deleteTicket(id) {
    const { data, error } = await supabase.from('tickets').delete().eq('id', id).select('id');
    if (error) handleError(error, 'deleteTicket');
    if (!data || data.length === 0) throw new Error('Chamado não encontrado.');
    return true;
  }
};
