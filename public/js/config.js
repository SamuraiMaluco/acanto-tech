/* ============================================================
   DADOS DA LOJA — edite só este arquivo para personalizar.
   Campos deixados vazios ('') simplesmente não aparecem no site.
   ============================================================ */
window.STORE = {
  name: 'Acanto Tech',
  logo: ['Acanto', 'Tech'],         // logo em texto: [parte clara, parte amarela]
  // Título e descrição do topo agora são editados no painel (Meu site › Topo da loja). Este é só o texto de reserva
  // usado antes do catálogo carregar; mantenha igual ao <h1 id="hero-title"> de index.html (primeira pintura).
  headline: 'Seu próximo nível de tecnologia começa aqui.',
  region: 'todo o Rio',
  city: 'Rio de Janeiro - RJ',
  address: '',                      // ex.: 'Rua Exemplo, 123 — Bairro, Rio de Janeiro/RJ'
  hours: '',                        // ex.: 'Seg a Sáb, 9h às 19h'

  // WhatsApp com DDI + DDD, só números
  whatsapp: '5521991685763',
  instagram: 'https://www.instagram.com/acantotechrj/',
  email: '',
  cnpj: '68.599.536/0001-09',
  razaoSocial: '',

  // false = o site não mostra preços; o cliente pergunta o valor pelo WhatsApp.
  // true  = mostra o preço de cada produto (campo "price" em products.js).
  showPrices: false,

  // Só usados quando showPrices é true: total no cartão = preço Pix x cardFactor
  installments: 18,
  cardFactor: 1.187,

  // Produtos do carrossel do topo e da animação 3D (ids de products.js)
  heroIds: ['iphone-17-pro-max', 'macbook-neo-13', 'moto-u2-premium', 'airpods-pro-3'],
  showcaseId: 'iphone-18-pro',

  // Animação 3D quando ainda não há produto publicado (cor e texto institucionais).
  showcaseFallback: { color: '#7b2f36', title: 'Escolha a cor. A gente confirma na hora.' },

  // Destaques institucionais do topo, usados enquanto não houver produtos publicados.
  // Não são produtos: levam ao WhatsApp. [rótulo, título, texto, cor da ilustração]
  brandSlides: [
    ['Pronta entrega', 'iPhones lacrados e seminovos.', 'Diga o modelo que procura e receba disponibilidade e preço do dia.', '#3c4a6e'],
    ['Compra segura', 'Nota fiscal e garantia.', 'Lacrados com garantia do fabricante; seminovos revisados com garantia da loja.', '#7b2f36'],
    ['Entrega', 'Em todo o Rio.', 'Combinamos a entrega pelo WhatsApp, com atendimento humano do início ao pós-venda.', '#b9b2a6']
  ],

  // Só mantenha aqui o que a loja realmente cumpre.
  trust: [
    ['Nota fiscal', 'Todo pedido sai com nota fiscal em seu nome.'],
    ['Garantia', 'Lacrados com garantia do fabricante; seminovos com garantia da loja.'],
    ['Produto conferido', 'Você confere o produto e o estado dele antes de fechar a compra.'],
    ['Atendimento humano', 'Você fala com uma pessoa de verdade no WhatsApp, do início ao pós-venda.']
  ],

  faq: [
    ['Como funciona a compra?', 'Escolha o modelo, a cor e a configuração no site e toque em “Consultar preço no WhatsApp”. A mensagem já chega pronta e nosso time responde com o valor do dia, a disponibilidade e as formas de pagamento.'],
    ['Por que o preço não aparece no site?', 'Os valores mudam com frequência conforme estoque e câmbio. Pelo WhatsApp você recebe sempre o preço atualizado e as condições em vigor.'],
    ['Qual a diferença entre lacrado e seminovo?', 'Lacrado é o produto novo, na caixa fechada. Seminovo é um produto usado, revisado e testado pela loja antes da venda.'],
    ['Vocês entregam?', 'Sim, entregamos em todo o Rio. Combinamos a entrega pelo WhatsApp.'],
    ['As motos elétricas precisam de emplacamento?', 'Depende do modelo (potência e velocidade máxima). Informamos a categoria de cada moto e a documentação necessária antes da compra.']
  ]
};
