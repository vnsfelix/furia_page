// Página de aviso/erro do sistema

document.addEventListener('DOMContentLoaded', () => {
  // Inicializa o menu caso o usuário esteja logado; caso contrário, oculta o botão de perfil
  if (Furia.getUser()) {
    Furia.initMenu();
  } else {
    const userContainer = document.querySelector('.user-container');
    if (userContainer) userContainer.style.display = 'none';
  }

  // Se houver mensagem customizada passada por parâmetro, exibe na tela
  const params = new URLSearchParams(window.location.search);
  const msg = params.get('msg');
  const descEl = document.getElementById('errorDescription');

  if (msg && descEl) {
    descEl.textContent = msg;
  }
});

