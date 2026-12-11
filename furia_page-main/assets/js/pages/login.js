// Página de Login

document.addEventListener('DOMContentLoaded', () => {
  // Ativa o olho para mostrar/esconder senha
  Furia.setupPasswordToggle();

  function getRedirectUrl(role) {
    if (role === 'admin') return './admin/index.html';
    if (role === 'tecnico') return './tecnico/index.html';
    return './inicial/index.html';
  }

  // Se já estiver logado, redireciona imediatamente
  const user = Furia.getUser();
  if (user) {
    window.location.replace(getRedirectUrl(user.role));
    return;
  }

  const form = document.getElementById('loginForm');
  const messageEl = document.getElementById('loginMessage');
  const esqueciSenhaLink = document.getElementById('esqueciSenha');

  // Mostra aviso se o usuário foi deslogado ou tentou acessar página restrita
  const params = new URLSearchParams(window.location.search);
  if (params.get('unauthorized')) {
    mostrarMensagem('Faça login com seu e-mail e senha para continuar.');
  }

  // Quando o usuário clica em "Entrar na Conta"
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const remember = document.getElementById('rememberMe').checked;
    const submitBtn = form.querySelector('button[type="submit"]');

    if (!email || !password) {
      mostrarMensagem('Por favor, informe seu e-mail e senha.');
      return;
    }

    if (!Furia.isValidEmail(email)) {
      mostrarMensagem('Informe um endereço de e-mail válido.');
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Entrando...';
      esconderMensagem();

      // Envia os dados para a API do backend
      const res = await Furia.api('/auth/login', 'POST', { email, password, remember });

      // Salva os dados do usuário autenticado e o token na sessão
      Furia.setUser({ ...res.user, token: res.token }, remember);

      // Redireciona de acordo com o nível de acesso
      window.location.href = getRedirectUrl(res.user.role);
    } catch (err) {
      mostrarMensagem(err.message || 'E-mail ou senha incorretos.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Entrar na Conta';
    }
  });

  // Link "Esqueci minha senha"
  if (esqueciSenhaLink) {
    esqueciSenhaLink.addEventListener('click', (e) => {
      e.preventDefault();
      alert('Para redefinir sua senha, solicite ao suporte de TI da FURIA');
    });
  }

  function mostrarMensagem(texto) {
    messageEl.textContent = texto;
    messageEl.style.display = 'block';
  }

  function esconderMensagem() {
    messageEl.textContent = '';
    messageEl.style.display = 'none';
  }
});

