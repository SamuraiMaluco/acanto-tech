/* Conteúdo institucional: "Como comprar", "Sobre a loja" e rodapé.
   Valores iniciais usados pela loja enquanto o dono não personalizou e pelo painel na primeira edição (assim o
   ponto de partida é exatamente o que a loja já mostra). Nada aqui é HTML vindo do painel. */
(function () {
  'use strict';
  function store() { return window.STORE || { name: 'Acanto Tech' }; }

  // Fluxo atual: sem cadastro. A pessoa escolhe no site e segue direto para o WhatsApp.
  function howDefault() {
    return { title: 'Como comprar', subtitle: '', description: '', marker: 'number', columns: 'auto', button: null, steps: [
      { id: 'escolha', title: 'Escolha seu produto', text: 'Selecione o modelo e as configurações desejadas diretamente na loja.', icon: 'search' },
      { id: 'fale', title: 'Fale conosco', text: 'Envie sua escolha pelo WhatsApp e confirme as condições comerciais com nossa equipe.', icon: 'chat' },
      { id: 'receba', title: 'Receba seu produto', text: 'Combine a entrega diretamente com nossa equipe.', icon: 'box' }
    ] };
  }
  /** Diferenciais iniciais = as condições comerciais que a loja já publicava (nota fiscal, garantia…). */
  function aboutDefault(terms) {
    var S = store(), list = (terms && terms.length ? terms.map(function (t) { return [t.id || t.label, t.label, t.text]; }) : (S.trust || []).map(function (t) { return [t[0], t[0], t[1]]; }));
    var slug = function (v, i) { return String(v || 'item').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'item-' + i; };
    return { title: 'Sobre a ' + (S.name || 'loja'), subtitle: '', description: '', marker: 'icon', columns: 'auto', image: '', imageAlt: '', showContact: true, button: null,
      items: list.slice(0, 12).map(function (t, i) { return { id: slug(t[0], i), title: String(t[1] || '').slice(0, 60), text: String(t[2] || '').slice(0, 280), icon: 'check' }; }).filter(function (x) { return x.title; }) };
  }
  var LEGAL = 'Loja independente e multimarcas. As marcas citadas pertencem aos respectivos fabricantes e aparecem apenas para identificar os produtos vendidos. Preços, ofertas e estoque são confirmados no atendimento.';
  /** Rodapé inicial = o que a loja mostra hoje, montado com os dados de config.js. Campos vazios não aparecem. */
  function footerDefault() {
    var S = store();
    return { name: '', showLogo: true, description: '', location: S.address ? '' : (S.city || ''), address: S.address || '', hours: S.hours || '',
      delivery: S.region ? 'Entrega em ' + S.region : '', warranty: '',
      shopTitle: 'Comprar', showCategories: true, contactTitle: 'Atendimento', whatsapp: true, email: S.email || '',
      socials: S.instagram ? [{ network: 'instagram', url: S.instagram }] : [], columns: [],
      legal: LEGAL, copyright: '', background: 'none', align: 'start', divider: true, columnsLayout: 'auto' };
  }
  // Desenhos fixos (20×20, traço) para os ícones das etapas e diferenciais.
  var ICON_PATHS = {
    check: 'M4 10.5l4 4 8-9', receipt: 'M5 2.5h10v15l-2.5-1.5-2.5 1.5-2.5-1.5L5 17.5zM8 7h4M8 10h4M8 13h2',
    shield: 'M10 2.5l6 2.5v4.5c0 4-2.6 6.9-6 8-3.4-1.1-6-4-6-8V5zM7.5 10l2 2 3.5-4', search: 'M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM13 13l3.5 3.5',
    chat: 'M4 4.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z', truck: 'M2.5 5.5h9v8h-9zM11.5 8.5h3.5l2.5 2.5v2.5h-6zM6 15.5a1.5 1.5 0 1 0 0-.01zM14.5 15.5a1.5 1.5 0 1 0 0-.01z',
    box: 'M3.5 6.5L10 3l6.5 3.5v7L10 17l-6.5-3.5zM3.5 6.5L10 10l6.5-3.5M10 10v7', star: 'M10 3l2.2 4.5 4.8.7-3.5 3.4.8 4.8L10 14.1 5.7 16.4l.8-4.8L3 8.2l4.8-.7z',
    clock: 'M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM10 6.5V10l2.5 2', tag: 'M10.5 3H17v6.5l-8 8L3 11.5zM13.5 6.5h.01', bolt: 'M11 2.5L4.5 11H10l-1 6.5L15.5 9H10z',
    phone: 'M6.5 2.5h7a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM9 15h2', refresh: 'M15.5 8A6 6 0 0 0 4.6 6.5M4.5 3v3.5H8M4.5 12a6 6 0 0 0 10.9 1.5M15.5 17v-3.5H12',
    heart: 'M10 16.5s-6.5-3.8-6.5-8.3A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 6.5 2.2c0 4.5-6.5 8.3-6.5 8.3z'
  };
  // Ícones extras dos benefícios comerciais (parcelamento, retirada, loja, presente, selo).
  ICON_PATHS.card = 'M3 5.5h14v9H3zM3 8.5h14M6 12h3'; ICON_PATHS.pin = 'M10 17.5s-5.5-5-5.5-9a5.5 5.5 0 0 1 11 0c0 4-5.5 9-5.5 9zM10 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z';
  ICON_PATHS.store = 'M3.5 8l1.2-4.5h10.6L16.5 8M3.5 8h13M3.5 8a2.2 2.2 0 0 0 4.3 0 2.2 2.2 0 0 0 4.4 0 2.2 2.2 0 0 0 4.3 0M4.5 10v6.5h11V10M8.5 16.5v-4h3v4';
  ICON_PATHS.gift = 'M3.5 8h13v3h-13zM4.5 11h11v6h-11zM10 8v9M10 8c-1.5-3.5-5-3.5-5-1.5S8 8 10 8zM10 8c1.5-3.5 5-3.5 5-1.5S12 8 10 8z';
  ICON_PATHS.seal = 'M10 2.5l1.8 1.3 2.2-.2.7 2.1 1.9 1.1-.6 2.1.6 2.1-1.9 1.1-.7 2.1-2.2-.2L10 15.3l-1.8-1.3-2.2.2-.7-2.1-1.9-1.1.6-2.1-.6-2.1 1.9-1.1.7-2.1 2.2.2zM7.5 9l1.8 1.8 3.2-3.3';
  var ICON_LABELS = { check: 'Visto', receipt: 'Nota fiscal', shield: 'Garantia', seal: 'Selo de procedência', search: 'Lupa', chat: 'Conversa', truck: 'Entrega', pin: 'Local / retirada', store: 'Loja', box: 'Caixa', card: 'Cartão / parcelamento', star: 'Estrela', clock: 'Relógio', tag: 'Etiqueta', bolt: 'Raio', phone: 'Celular', refresh: 'Troca', heart: 'Coração', gift: 'Presente' };
  // Redes sociais do rodapé: ícones simples do próprio código; o link é só https://.
  var SOCIAL = {
    instagram: ['Instagram', 'M6.5 3h7A3.5 3.5 0 0 1 17 6.5v7a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 3 13.5v-7A3.5 3.5 0 0 1 6.5 3zM10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM14 5.8h.01'],
    facebook: ['Facebook', 'M11.5 17v-6h2l.5-2.5h-2.5V7c0-.8.3-1.3 1.4-1.3H14V3.4c-.3 0-1.1-.1-2-.1-2 0-3.3 1.2-3.3 3.4v1.8H6.5V11h2.2v6'],
    youtube: ['YouTube', 'M3 6.5c.2-1.3 1.1-2 2.4-2.1C7 4.2 8.5 4.2 10 4.2s3 0 4.6.2c1.3.1 2.2.8 2.4 2.1.2 1.2.2 2.3.2 3.5s0 2.3-.2 3.5c-.2 1.3-1.1 2-2.4 2.1-1.6.2-3.1.2-4.6.2s-3 0-4.6-.2C4.1 15.5 3.2 14.8 3 13.5c-.2-1.2-.2-2.3-.2-3.5s0-2.3.2-3.5zM8.5 7.5v5l4.3-2.5z'],
    tiktok: ['TikTok', 'M11.5 3v9.2a2.8 2.8 0 1 1-2.8-2.8M11.5 3c.3 2 1.8 3.5 4 3.7'],
    x: ['X', 'M4 3.5l12 13M16 3.5l-12 13'],
    linkedin: ['LinkedIn', 'M4.5 7.5v8M4.5 4.5h.01M8.5 15.5v-8M8.5 11c0-2 1.3-3.5 3.3-3.5s3.2 1.5 3.2 3.5v4.5']
  };
  function svg(d) {
    return '<svg viewBox="0 0 20 20" class="ico" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  window.AcantoInstitutional = { howDefault: howDefault, aboutDefault: aboutDefault, footerDefault: footerDefault, LEGAL: LEGAL, ICON_PATHS: ICON_PATHS, ICON_LABELS: ICON_LABELS, SOCIAL: SOCIAL, svg: svg,
    icon: function (name) { return svg(ICON_PATHS[name] || ICON_PATHS.check); } };
})();
