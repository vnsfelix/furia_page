/**
 * ==============================================================================
 * FURIA Helpdesk - Relatar Problema (assets/js/pages/problemas.js)
 * ==============================================================================
 * Lógica do formulário de relato de falhas e problemas técnicos:
 * 1. Verifica autenticação e inicializa menu do usuário.
 * 2. Comprime imagens rapidamente via Canvas + ObjectURL e valida tamanho/tipo.
 * 3. Envia o chamado e o anexo para a API (/api/tickets); a notificação ao
 *    Telegram é disparada pelo backend sem bloquear o usuário.
 * 4. Redireciona para a tela de confirmação (/enviados/index.html?id=...).
 */

document.addEventListener('DOMContentLoaded', () => {
  // Protege a página
  if (!Furia.requireAuth()) return;
  Furia.initMenu();

  const form = document.getElementById('form-problema');
  const messageEl = document.getElementById('formMessage');
  const fileInput = document.getElementById('arquivos');
  const fileBox = document.querySelector('.file-upload-box');
  const fileLabel = document.getElementById('fileLabel');
  const previewBox = document.getElementById('imagePreviewBox');
  const previewThumb = document.getElementById('imagePreviewThumb');
  const previewName = document.getElementById('imagePreviewName');
  const btnRemove = document.getElementById('btnRemoveAttachment');
  const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

  const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024; // 10 MB antes da compressão
  const MAX_FINAL_BASE64_BYTES = 3.5 * 1024 * 1024; // Respeita limite de 4.5 MB da Vercel

  let currentAttachment = null;
  let isProcessingAttachment = false;

  // Feedback visual ao arrastar arquivo sobre a área de upload
  if (fileBox) {
    ['dragenter', 'dragover'].forEach((evt) => {
      fileBox.addEventListener(evt, () => fileBox.classList.add('drag-over'));
    });
    ['dragleave', 'drop'].forEach((evt) => {
      fileBox.addEventListener(evt, () => fileBox.classList.remove('drag-over'));
    });
  }

  // Processa arquivo selecionado e converte/comprime para Base64
  if (fileInput) {
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) {
        limparAnexo();
        return;
      }

      esconderMensagem();

      if (file.size > MAX_ORIGINAL_BYTES) {
        mostrarMensagem('O arquivo selecionado ultrapassa o limite máximo de 10 MB.');
        limparAnexo();
        return;
      }

      const isImage = Boolean(file.type && file.type.startsWith('image/'));
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isImage && !isPdf) {
        mostrarMensagem('Formato não suportado. Envie uma imagem (PNG, JPG, WEBP) ou PDF.');
        limparAnexo();
        return;
      }

      isProcessingAttachment = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Processando anexo...';
      }
      if (fileLabel) {
        fileLabel.textContent = `Processando: ${file.name}...`;
      }

      try {
        const processed = await processarArquivo(file, isImage);

        if (processed.data.length > MAX_FINAL_BASE64_BYTES) {
          mostrarMensagem('O arquivo final ficou muito grande para envio (limite ~3 MB para PDF). Reduza o tamanho e tente novamente.');
          limparAnexo();
          return;
        }

        currentAttachment = {
          name: file.name,
          type: processed.type,
          data: processed.data
        };

        if (fileLabel) {
          fileLabel.textContent = `Arquivo anexado: ${file.name}`;
        }

        if (previewBox && previewThumb && previewName) {
          const finalKb = Math.max(1, Math.round((processed.data.length * 0.75) / 1024));
          if (isImage) {
            previewThumb.src = processed.data;
            previewThumb.style.display = 'block';
          } else {
            previewThumb.src = '../assets/img/icon_pasta.png';
            previewThumb.style.display = 'block';
          }
          previewName.textContent = `${file.name} (${finalKb} KB)`;
          previewBox.style.display = 'flex';
        }
      } catch {
        mostrarMensagem('Falha ao processar o anexo selecionado. Tente uma imagem em JPG, PNG ou PDF.');
        limparAnexo();
      } finally {
        isProcessingAttachment = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Enviar Solicitação';
        }
      }
    });
  }

  if (btnRemove) {
    btnRemove.addEventListener('click', () => {
      limparAnexo();
    });
  }

  function limparAnexo() {
    currentAttachment = null;
    if (fileInput) fileInput.value = '';
    if (fileLabel) fileLabel.textContent = 'Clique ou arraste um arquivo para anexar';
    if (previewBox) previewBox.style.display = 'none';
    if (previewThumb) previewThumb.src = '';
    if (previewName) previewName.textContent = '';
  }

  // Comprime imagens rapidamente via ObjectURL + Canvas (sempre otimiza para envio leve)
  function processarArquivo(file, isImage) {
    if (!isImage) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
        reader.onload = () => resolve({
          data: reader.result,
          type: file.type || 'application/pdf'
        });
        reader.readAsDataURL(file);
      });
    }

    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        // Fallback para DataURL original caso o navegador não decodifique no canvas
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Erro ao ler imagem'));
        reader.onload = () => resolve({ data: reader.result, type: file.type || 'image/png' });
        reader.readAsDataURL(file);
      };

      img.onload = () => {
        try {
          const maxDim = 1280;
          let { width, height } = img;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          URL.revokeObjectURL(objectUrl);
          resolve({ data: compressed, type: 'image/jpeg' });
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };

      img.src = objectUrl;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (isProcessingAttachment) {
      mostrarMensagem('Aguarde o processamento do anexo terminar antes de enviar.');
      return;
    }

    const currentUser = Furia.getUser();
    const categoria = document.getElementById('categoria').value;
    const urgencia = document.getElementById('urgencia').value;
    const titulo = document.getElementById('titulo').value.trim();
    const descricao = document.getElementById('descricao').value.trim();

    if (!categoria || !titulo || !descricao) {
      mostrarMensagem('Preencha a categoria, o título e a descrição do problema.');
      return;
    }

    try {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Enviando chamado...';
      }
      esconderMensagem();

      const ticketData = {
        userId: currentUser.id,
        userName: currentUser.name || currentUser.nome,
        userEmail: currentUser.email,
        tipo: 'problemas',
        titulo,
        categoria,
        urgencia,
        descricao,
        anexo: currentAttachment
      };

      const res = await Furia.api('/tickets', 'POST', ticketData);

      // Redireciona imediatamente para a tela de confirmação com o ID gerado
      window.location.href = `../enviados/index.html?id=${encodeURIComponent(res.ticket.id)}`;
    } catch (err) {
      mostrarMensagem(err.message || 'Erro ao registrar chamado de problema.');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar Solicitação';
      }
    }
  });

  function mostrarMensagem(texto) {
    messageEl.textContent = texto;
    messageEl.style.display = 'block';
  }

  function esconderMensagem() {
    messageEl.textContent = '';
    messageEl.style.display = 'none';
  }
});
