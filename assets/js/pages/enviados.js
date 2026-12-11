// Página de confirmação de chamado enviado

document.addEventListener('DOMContentLoaded', () => {
  // Protege a página
  if (!Furia.requireAuth()) return;
  Furia.initMenu();

  // Obtém o ID do chamado gerado da URL
  const params = new URLSearchParams(window.location.search);
  const ticketId = params.get('id');
  const badge = document.getElementById('ticketBadge');

  if (ticketId && badge) {
    badge.textContent = `#${ticketId}`;
  }
});

