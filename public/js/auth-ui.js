/* Conta do cliente (Better Auth). Navegar não exige login; ele só é pedido quando a pessoa
   inicia a negociação de um produto. A seleção fica guardada e é retomada após entrar,
   inclusive na volta do Google ou do link de verificação por e-mail. */
(function () {
  'use strict';
  var PENDING = 'acanto-pending';
  var MESSAGES = {
    INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
    EMAIL_NOT_VERIFIED: 'Confirme seu e-mail antes de entrar. Enviamos um link para a sua caixa de entrada.',
    USER_ALREADY_EXISTS: 'Já existe uma conta com este e-mail. Use “Entrar” ou recupere a senha.',
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Já existe uma conta com este e-mail. Use “Entrar” ou recupere a senha.',
    PASSWORD_TOO_SHORT: 'A senha precisa ter pelo menos 10 caracteres.',
    PASSWORD_TOO_LONG: 'A senha pode ter no máximo 128 caracteres.',
    INVALID_EMAIL: 'Confira o e-mail digitado.',
    INVALID_TOKEN: 'Este link expirou. Peça um novo.',
    INVALID_CALLBACK_URL: 'Não foi possível concluir o acesso por aqui. Atualize a página e tente de novo.',
    INVALID_ORIGIN: 'Não foi possível concluir o acesso por aqui. Atualize a página e tente de novo.',
    TOO_MANY_REQUESTS: 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'
  };
  function message(data, status) {
    if (status === 429) return MESSAGES.TOO_MANY_REQUESTS;
    var code = data && (data.code || (data.error && data.error.code));
    if (code && MESSAGES[code]) return MESSAGES[code];
    var m = data && ((data.error && data.error.message) || data.message || (typeof data.error === 'string' && data.error));
    return m || 'Não foi possível concluir. Tente novamente.';
  }
  async function api(url, body) {
    var r;
    try {
      r = await fetch(url, { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) { throw new Error('Sem conexão. Verifique a internet e tente de novo.'); }
    var data = null; try { data = await r.json(); } catch (e) { /* resposta vazia */ }
    if (!r.ok) { var err = new Error(message(data, r.status)); err.data = data; err.status = r.status; throw err; }
    return data || {};
  }
  // Destinos pós-login sempre internos e relativos (o Better Auth valida contra open redirect).
  function callback() {
    var m = location.hash.match(/^#([pcs]-[a-z0-9-]{1,80})$/), pm = location.pathname.match(/^\/produtos\/([a-z0-9-]{1,80})$/);
    return location.pathname.indexOf('admin') > -1 ? '/admin.html' : '/index.html' + (m ? '#' + m[1] : pm ? '#p-' + pm[1] : '');
  }
  function errorCallback() { return location.pathname.indexOf('admin') > -1 ? '/admin.html?login=erro' : '/index.html?login=erro'; }
  function h(tag, attrs, children) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (children || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  var GOOGLE = '<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8l3-2.3z"/><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.5 1.4l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z"/></svg>';

  var dialog = null, opener = null, keepPending = false;
  function busy(btn, on, label) {
    btn.disabled = on; btn.setAttribute('aria-busy', String(on));
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || 'Aguarde…'; } else if (btn.dataset.label) btn.textContent = btn.dataset.label;
  }

  async function open(ctx) {
    ctx = ctx || {};
    if (dialog && dialog.open) return;
    opener = ctx.opener || document.activeElement;
    var me;
    try { me = await api('/api/me'); } catch (e) { (window.AcantoToast || alert)(e.message, 'error'); return; }
    dialog = h('dialog', { class: 'acanto-dialog auth', 'aria-labelledby': 'auth-title' });
    var close = h('button', { type: 'button', class: 'dialog-close', 'aria-label': 'Fechar', text: '×' });
    close.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', function () { if (ctx.reason === 'purchase' && !keepPending) { try { sessionStorage.removeItem(PENDING); } catch (e) { /* ignore */ } } keepPending = false; dialog.remove(); dialog = null; if (opener && opener.focus) opener.focus({ preventScroll: true }); });
    var status = h('p', { class: 'auth-status', role: 'alert' });
    dialog.append(close);

    if (me.user) {
      dialog.append(h('h2', { id: 'auth-title', text: 'Sua conta' }), h('p', { class: 'muted', text: (me.user.name ? me.user.name + ' · ' : '') + me.user.email }), status);
      var actions = h('div', { class: 'auth-actions' });
      if (me.admin) { var adm = h('a', { class: 'btn ghost full', href: '/admin', text: 'Abrir administração' }); actions.append(adm); }
      var out = h('button', { type: 'button', class: 'btn ghost full', text: 'Sair da conta' });
      out.addEventListener('click', async function () {
        busy(out, true, 'Saindo…');
        try { await api('/api/auth/sign-out', {}); dialog.close(); (window.AcantoToast || function () {})('Você saiu da conta.'); if (location.pathname.indexOf('admin') > -1) location.reload(); }
        catch (e) { busy(out, false); status.textContent = e.message; }
      });
      actions.append(out); dialog.append(actions);
      document.body.append(dialog); dialog.showModal(); out.focus();
      return;
    }

    var purchase = ctx.reason === 'purchase';
    dialog.append(h('h2', { id: 'auth-title', text: purchase ? 'Entre para enviar sua escolha' : 'Entrar na Acanto Tech' }));
    if (purchase && ctx.summary) {
      dialog.append(h('div', { class: 'auth-summary' }, [h('b', { text: ctx.summary.title }), h('span', { text: ctx.summary.detail }), ctx.summary.price ? h('span', { text: ctx.summary.price }) : null]));
    }
    dialog.append(h('p', { class: 'muted auth-lead', text: purchase ? 'Depois de entrar, você segue direto para o WhatsApp com esta configuração.' : 'Entre ou crie sua conta. Navegar e consultar produtos continua livre, sem cadastro.' }));

    if (me.google) {
      var g = h('button', { type: 'button', class: 'btn google full' }); g.innerHTML = GOOGLE + '<span>Continuar com Google</span>';
      g.addEventListener('click', async function () {
        busy(g, true, 'Abrindo o Google…'); status.textContent = '';
        try {
          var d = await api('/api/auth/sign-in/social', { provider: 'google', callbackURL: callback(), errorCallbackURL: errorCallback(), newUserCallbackURL: callback() });
          var url = new URL(d.url);
          if (url.protocol !== 'https:' || url.hostname !== 'accounts.google.com') throw new Error('Redirecionamento inválido');
          keepPending = true; location.assign(url.href);
        } catch (e) { busy(g, false); g.innerHTML = GOOGLE + '<span>Continuar com Google</span>'; status.textContent = e.message; }
      });
      dialog.append(g, h('p', { class: 'auth-or' }, [h('span', { text: 'ou com e-mail' })]));
    }

    var tabs = h('div', { class: 'auth-tabs', role: 'tablist', 'aria-label': 'Forma de acesso' });
    var views = {};
    function field(label, type, name, extra) {
      var id = 'auth-' + name, input = h('input', Object.assign({ id: id, name: name, type: type, required: '' }, extra || {}));
      var box = h('div', { class: 'input-wrap' }, [input]), wrap = h('div', { class: 'field' }, [h('label', { for: id, text: label }), box]);
      if (type === 'password') {
        var t = h('button', { type: 'button', class: 'reveal', 'aria-label': 'Mostrar senha', 'aria-pressed': 'false', text: 'Mostrar' });
        t.addEventListener('click', function () { var on = input.type === 'password'; input.type = on ? 'text' : 'password'; t.textContent = on ? 'Ocultar' : 'Mostrar'; t.setAttribute('aria-pressed', String(on)); t.setAttribute('aria-label', on ? 'Ocultar senha' : 'Mostrar senha'); });
        box.append(t); wrap.classList.add('has-reveal');
      }
      return { wrap: wrap, input: input };
    }
    function form(name, fields, submitLabel, busyLabel, run, foot) {
      var f = h('form', { class: 'auth-form', id: 'auth-view-' + name, role: 'tabpanel', 'aria-labelledby': 'auth-tab-' + name, novalidate: '' });
      fields.forEach(function (x) { f.append(x.wrap); });
      var submit = h('button', { type: 'submit', class: 'btn full', text: submitLabel });
      f.append(submit); if (foot) f.append(foot);
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); status.textContent = '';
        var bad = fields.filter(function (x) { return !x.input.checkValidity(); })[0];
        if (bad) { status.textContent = bad.input.validationMessage || 'Confira os campos.'; bad.input.focus(); return; }
        busy(submit, true, busyLabel);
        try { await run(); } catch (err) { status.textContent = err.message; } finally { if (submit.isConnected) busy(submit, false); }
      });
      views[name] = f; return f;
    }
    function show(name, focus) {
      Object.keys(views).forEach(function (k) {
        var on = k === name; views[k].hidden = !on;
        var tab = document.getElementById('auth-tab-' + k); if (tab) { tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1; }
      });
      status.textContent = '';
      if (focus !== false) { var i = views[name].querySelector('input'); if (i) i.focus(); }
    }
    var email1 = field('E-mail', 'email', 'email', { autocomplete: 'email', inputmode: 'email' });
    var pass1 = field('Senha', 'password', 'password', { autocomplete: 'current-password' });
    var forgot = h('button', { type: 'button', class: 'link-btn', text: 'Esqueci minha senha' });
    forgot.addEventListener('click', function () { email3.input.value = email1.input.value; show('reset'); });
    form('signin', [email1, pass1], 'Entrar', 'Entrando…', async function () {
      await api('/api/auth/sign-in/email', { email: email1.input.value.trim(), password: pass1.input.value, callbackURL: callback() });
      keepPending = true; dialog.close();
      if (location.pathname.indexOf('admin') > -1) location.reload(); else { (window.AcantoToast || function () {})('Você entrou na sua conta.'); await resume(); }
    }, forgot);

    var name2 = field('Como podemos te chamar?', 'text', 'name', { autocomplete: 'given-name', maxlength: '80' });
    var email2 = field('E-mail', 'email', 'email2', { autocomplete: 'email', inputmode: 'email' });
    var pass2 = field('Crie uma senha', 'password', 'password2', { autocomplete: 'new-password', minlength: '10', maxlength: '128', 'aria-describedby': 'pw-hint' });
    pass2.wrap.append(h('small', { id: 'pw-hint', class: 'hint', text: 'Pelo menos 10 caracteres.' }));
    form('signup', [name2, email2, pass2], 'Criar conta', 'Criando…', async function () {
      await api('/api/auth/sign-up/email', { name: name2.input.value.trim(), email: email2.input.value.trim(), password: pass2.input.value, callbackURL: callback() });
      keepPending = true;
      views.signup.replaceChildren(h('div', { class: 'auth-done' }, [h('h3', { text: 'Confira seu e-mail.' }), h('p', { text: 'Enviamos um link para ' + email2.input.value.trim() + '. Ao confirmar, você volta para cá com sua escolha preservada.' })]));
    });

    var email3 = field('E-mail da conta', 'email', 'email3', { autocomplete: 'email', inputmode: 'email' });
    var back = h('button', { type: 'button', class: 'link-btn', text: 'Voltar para entrar' });
    back.addEventListener('click', function () { show('signin'); });
    form('reset', [email3], 'Enviar link de recuperação', 'Enviando…', async function () {
      await api('/api/auth/request-password-reset', { email: email3.input.value.trim(), redirectTo: '/reset.html' });
      status.textContent = '';
      views.reset.replaceChildren(h('div', { class: 'auth-done' }, [h('h3', { text: 'Verifique sua caixa de entrada.' }), h('p', { text: 'Se houver uma conta com este e-mail, enviamos as instruções para criar uma nova senha.' })]), back);
    }, back);

    [['signin', 'Entrar'], ['signup', 'Criar conta']].forEach(function (t) {
      var b = h('button', { type: 'button', role: 'tab', id: 'auth-tab-' + t[0], 'aria-controls': 'auth-view-' + t[0], text: t[1] });
      b.addEventListener('click', function () { show(t[0]); });
      tabs.append(b);
    });
    tabs.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var next = document.activeElement.id === 'auth-tab-signin' ? 'signup' : 'signin';
      show(next, false); document.getElementById('auth-tab-' + next).focus();
    });
    dialog.append(tabs, views.signin, views.signup, views.reset, status);
    if (purchase && ctx.waUrl) {
      var direct = h('a', { class: 'auth-direct', href: ctx.waUrl, target: '_blank', rel: 'noopener', text: 'Prefere não entrar agora? Fale direto no WhatsApp' });
      dialog.append(direct);
    }
    document.body.append(dialog);
    show('signin', false);
    dialog.showModal();
    (dialog.querySelector('.btn.google') || email1.input).focus();
  }

  function waDirect(summary) {
    var S = window.STORE || {};
    if (!S.whatsapp || !summary) return '';
    return 'https://wa.me/' + String(S.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent('Olá! Vim pelo site da ' + (S.name || 'loja') + ' e tenho interesse em: ' + summary.title + ' (' + summary.detail + '). Gostaria de confirmar valor e disponibilidade.');
  }

  async function purchase(selection, summary) {
    try { sessionStorage.setItem(PENDING, JSON.stringify({ selection: selection, summary: summary || null, at: Date.now() })); } catch (e) { /* sem armazenamento: segue sem retomar */ }
    var toast = window.AcantoToast || function (m) { alert(m); };
    try {
      var me = await api('/api/me');
      if (!me.user) { await open({ reason: 'purchase', summary: summary, waUrl: waDirect(summary) }); return; }
      if (!selection) return;
      // O servidor revalida produto, variante, disponibilidade, oferta e preço e devolve a mensagem pronta.
      var d = await api('/api/purchase', selection);
      try { sessionStorage.removeItem(PENDING); } catch (e) { /* ignore */ }
      review(d, summary);
    } catch (e) {
      try { sessionStorage.removeItem(PENDING); } catch (x) { /* ignore */ }
      // Preço mudou, oferta terminou ou opção esgotou: a página do produto mostra e pede confirmação.
      if (e.data && /^(changed|unavailable|missing)$/.test(e.data.code || '')) { window.dispatchEvent(new CustomEvent('acanto:purchase-issue', { detail: e.data })); return; }
      toast(e.message, 'error');
    }
  }
  // Revisão compacta antes de sair do site: a pessoa vê exatamente o que vai para o WhatsApp e ainda pode editar lá.
  function review(d, summary) {
    var dlg = h('dialog', { class: 'acanto-dialog review', 'aria-labelledby': 'rv-title' });
    var msg = h('pre', { class: 'rv-msg', text: d.message || '' });
    var go = h('a', { class: 'btn wa full', href: d.url, target: '_blank', rel: 'noopener' }); go.textContent = 'Abrir o WhatsApp';
    var back = h('button', { type: 'button', class: 'btn ghost full', text: 'Voltar e mudar a escolha' });
    dlg.append(h('h2', { id: 'rv-title', text: 'Confira sua mensagem' }), h('p', { class: 'muted', text: 'É isto que vai para o vendedor. No WhatsApp você ainda pode editar antes de enviar.' }), msg, h('div', { class: 'rv-actions' }, [go, back]));
    go.addEventListener('click', function () { setTimeout(function () { dlg.close(); }, 300); });
    back.addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('close', function () { dlg.remove(); });
    document.body.append(dlg); dlg.showModal(); go.focus();
  }
  async function resume() {
    var raw = null; try { raw = JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch (e) { raw = null; }
    if (!raw) return;
    var sel = raw.selection || raw; // compatível com o formato anterior
    if (raw.at && Date.now() - raw.at > 3600000) { try { sessionStorage.removeItem(PENDING); } catch (e) { /* ignore */ } return; }
    try {
      var me = await api('/api/me');
      if (!me.user) return;
      if (window.restoreAcantoSelection) window.restoreAcantoSelection(sel);
      await purchase(sel, raw.summary);
    } catch (e) { console.warn('Seleção pendente não recuperada'); }
  }
  // Volta do Google com erro (cancelado, conta recusada…): avisa e limpa a URL.
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('login') === 'erro' || qs.get('error')) {
      history.replaceState(null, '', location.pathname + location.hash);
      setTimeout(function () { (window.AcantoToast || function () {})('O acesso com Google não foi concluído. Tente de novo ou entre com e-mail.', 'error'); }, 600);
    }
  } catch (e) { /* ignore */ }
  window.AcantoAuth = { open: open, purchase: purchase, resume: resume, api: api };
})();
