// Página Inicial (saudação e aviso de permissão)

document.addEventListener('DOMContentLoaded', () => {
  // Protege a página: só entra quem estiver logado
  if (!Furia.requireAuth()) return;

  // Ativa o menu de perfil no topo
  Furia.initMenu();

  // Personaliza o cumprimento com o primeiro nome do usuário
  const user = Furia.getUser();
  const userNameEl = document.getElementById('userName');

  if (userNameEl && user && (user.name || user.nome)) {
    const firstName = (user.name || user.nome).trim().split(' ')[0];
    userNameEl.textContent = firstName;
  }

  // Exibe aviso caso o usuário tenha tentado acessar área restrita
  const params = new URLSearchParams(window.location.search);
  const homeAlert = document.getElementById('homeAlert');
  if (params.get('forbidden') && homeAlert) {
    homeAlert.textContent = 'Você não tem permissão para acessar aquela área.';
    homeAlert.style.display = 'flex';
  }
});

