(function () {
  'use strict';
  var form = document.querySelector('#reset-form'), input = document.querySelector('#password'), btn = document.querySelector('#reset'), status = document.querySelector('#status');
  var token = new URLSearchParams(location.search).get('token');
  if (!token) { status.textContent = 'Link inválido ou incompleto. Peça uma nova recuperação de senha na loja.'; btn.disabled = true; }
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!input.checkValidity()) { status.textContent = 'A senha precisa ter pelo menos 10 caracteres.'; input.focus(); return; }
    btn.disabled = true; btn.textContent = 'Salvando…'; status.textContent = '';
    try {
      await window.AcantoAuth.api('/api/auth/reset-password', { token: token, newPassword: input.value });
      form.querySelector('h1').textContent = 'Senha atualizada.';
      status.textContent = 'Pronto. Volte à loja e entre com a nova senha.';
      input.closest('label').remove(); btn.remove();
    } catch (err) { status.textContent = err.message; btn.disabled = false; btn.textContent = 'Salvar nova senha'; }
  });
})();
