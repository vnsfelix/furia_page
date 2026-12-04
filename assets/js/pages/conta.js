/**
 * ==============================================================================
 * FURIA Helpdesk - Minha Conta / Perfil (assets/js/pages/conta.js)
 * ==============================================================================
 * Lógica da tela de perfil do colaborador:
 * 1. Verifica autenticação e inicializa menu do usuário.
 * 2. Carrega os dados atualizados do colaborador vindos do Supabase (/api/users/:id).
 * 3. Permite alternar modo de edição (nome e setor).
 * 4. Salva as alterações no banco Supabase e atualiza a sessão local.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Protege a página
  if (!Furia.requireAuth()) return;
  Furia.initMenu();

  const user = Furia.getUser();

  const form = document.getElementById('perfilForm');
  const editarBtn = document.getElementById('editarBtn');
  const cancelarBtn = document.getElementById('cancelarBtn');
  const acoesDiv = document.getElementById('acoes');
  const messageEl = document.getElementById('mensagem');

  const nomeInput = document.getElementById('nome');
  const emailInput = document.getElementById('email');
  const departmentInput = document.getElementById('department');
  const roleInput = document.getElementById('role');

  const nomeExibido = document.getElementById('nomeExibido');
  const emailExibido = document.getElementById('emailExibido');
  const cargoExibido = document.getElementById('cargoExibido');
  const avatarEl = document.getElementById('avatar');

  // Preenche a tela com os dados do usuário
  function exibirDados(dados) {
    if (nomeInput) nomeInput.value = dados.name || dados.nome || '';
    if (emailInput) emailInput.value = dados.email || '';
    if (departmentInput) departmentInput.value = dados.department || 'Geral';
    const roleLabel = dados.role === 'admin'
      ? 'Administrador'
      : (dados.role === 'tecnico' ? 'Técnico de Suporte' : 'Funcionário');
    if (roleInput) roleInput.value = roleLabel;

    if (nomeExibido) nomeExibido.textContent = dados.name || dados.nome || 'Colaborador';
    if (emailExibido) emailExibido.textContent = dados.email || '';
    if (cargoExibido) cargoExibido.textContent = roleLabel;

    if (avatarEl) {
      const letra = (dados.name || dados.nome || 'U').trim().charAt(0).toUpperCase();
      avatarEl.textContent = letra;
    }
  }

  // Busca dados mais recentes do banco de dados Supabase
  async function carregarDados() {
    exibirDados(user);
    try {
      const atualizado = await Furia.api(`/users/${encodeURIComponent(user.id)}`);
      if (atualizado) {
        exibirDados(atualizado);
        Furia.setUser({ ...user, ...atualizado });
      }
    } catch {
      // Se não conseguir buscar, mantém os dados da sessão
    }
  }

  // Alterna o modo de edição dos campos
  function setModoEdicao(ativo) {
    if (nomeInput) nomeInput.disabled = !ativo;
    if (departmentInput) departmentInput.disabled = !ativo;
    if (editarBtn) editarBtn.hidden = ativo;
    if (acoesDiv) acoesDiv.hidden = !ativo;
    messageEl.textContent = '';
  }

  if (editarBtn) {
    editarBtn.addEventListener('click', () => {
      setModoEdicao(true);
      if (nomeInput) nomeInput.focus();
    });
  }

  if (cancelarBtn) {
    cancelarBtn.addEventListener('click', () => {
      carregarDados();
      setModoEdicao(false);
    });
  }

  // Salva as alterações
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const novoNome = nomeInput.value.trim();
    const novoDept = departmentInput.value.trim() || 'Geral';
    const submitBtn = form.querySelector('button[type="submit"]');

    if (!novoNome || novoNome.length < 3) {
      mostrarMensagem('O nome deve ter no mínimo 3 caracteres.', true);
      return;
    }

    try {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Salvando...';
      }

      // Atualiza o registro no banco
      const res = await Furia.api(`/users/${encodeURIComponent(user.id)}`, 'PUT', {
        name: novoNome,
        department: novoDept
      });

      const currentSession = Furia.getUser() || user;
      const usuarioAtualizado = {
        ...currentSession,
        ...(res && res.user ? res.user : {}),
        name: novoNome,
        nome: novoNome,
        department: novoDept
      };
      Furia.setUser(usuarioAtualizado);

      // Atualiza também o nome exibido no menu dropdown sem precisar recarregar
      const menuNameEl = document.querySelector('.user-menu-name');
      if (menuNameEl) menuNameEl.textContent = novoNome;

      exibirDados(usuarioAtualizado);
      setModoEdicao(false);
      mostrarMensagem('Dados atualizados com sucesso no banco de dados!', false);
    } catch (err) {
      mostrarMensagem(err.message || 'Erro ao salvar alterações.', true);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Salvar Alterações';
      }
    }
  });

  function mostrarMensagem(texto, isError) {
    messageEl.textContent = texto;
    messageEl.className = isError ? 'alert alert-error' : 'alert alert-success';
    messageEl.style.display = 'block';
  }

  carregarDados();
});

