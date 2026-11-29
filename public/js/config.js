/* ============================================================
   DADOS DA LOJA — edite só este arquivo para personalizar.
   Campos deixados vazios ('') simplesmente não aparecem no site.
   ============================================================ */
window.STORE = {
  name: 'Acanto Tech',
  logo: ['acanto', 'tech'],         // logo em texto: [parte clara, parte amarela]
  headline: 'iPhones lacrados e seminovos, a pronta entrega para',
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
