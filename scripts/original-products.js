/* ============================================================
   CATÁLOGO — para adicionar um produto, copie um bloco e edite.
   Preços e modelos abaixo são EXEMPLOS: troque pelos seus.

   Campos de cada produto:
     id      identificador único (letras minúsculas e hífens) — vira o link
     cat     id de uma categoria de CATEGORIES
     name    nome exibido
     cond    condição: 'Lacrado', 'Seminovo', '0 km'... (vira filtro)
     price   preço no Pix da configuração mais barata
     colors  [[nome, cor hexadecimal, foto opcional]]
             foto opcional: 'img/arquivo.webp' — sem foto, o site desenha uma ilustração
     options grupos de escolha: { label, ask, values: [[nome, acréscimo em R$]] }
     specs   ficha do produto: [[campo, valor]]
     lenses  (celulares) quantidade de câmeras da ilustração

   Para criar outra categoria (ex.: patinetes), adicione uma linha em
   CATEGORIES e use o novo id no campo "cat" dos produtos.
   ============================================================ */
window.CATEGORIES = [
  { id: 'iphone',  name: 'iPhone',          type: 'phone'  },
  { id: 'ipad',    name: 'iPad',            type: 'tablet' },
  { id: 'mac',     name: 'Mac',             type: 'laptop' },
  { id: 'airpods', name: 'AirPods',         type: 'buds'   },
  { id: 'watch',   name: 'Watch',           type: 'watch'  },
  { id: 'motos',   name: 'Motos Elétricas', type: 'moto', short: 'Motos' }
];

(function () {
  var GB = function (list) {
    return [{ label: 'Armazenamento', ask: 'Quanto espaço você precisa?', values: list }];
  };
  var C = {
    azul: ['Azul', '#a9c1e4'], azulEsc: ['Azul', '#3c4a6e'], preto: ['Preto', '#2a2a2f'],
    vinho: ['Vinho', '#7b2f36'], prata: ['Prata', '#dcdce1'], laranja: ['Laranja', '#f28a2e'],
    cinza: ['Cinza', '#8e8e93'], verde: ['Verde', '#b9d8a0'], rosa: ['Rosa', '#f3c1cf'],
    branco: ['Branco', '#f4f4f2'], amarelo: ['Amarelo', '#f6e27a'], indigo: ['Índigo', '#5b62b8'],
    titanio: ['Titânio', '#b9b2a6'], vermelho: ['Vermelho', '#c8323c'], grafite: ['Grafite', '#4a4a4f']
  };
  var phone = function (id, name, price, colors, lenses, cond, sizes) {
    return {
      id: id, cat: 'iphone', name: name, cond: cond || 'Lacrado', price: price, colors: colors, lenses: lenses,
      options: GB(sizes || [['256GB', 0], ['512GB', 1300]]),
      specs: [['Categoria', 'Apple › iPhone'], ['Condição', cond || 'Lacrado'], ['Modelo', name],
              ['Garantia', (cond === 'Seminovo') ? 'Da loja' : 'Do fabricante'], ['Nota fiscal', 'Sim']]
    };
  };

  window.PRODUCTS = [
    // ---------- iPhone ----------
    phone('iphone-18-pro-max', 'iPhone 18 Pro Max', 11509, [C.azul, C.preto, C.vinho, C.prata], 3, 'Lacrado', [['256GB', 0], ['512GB', 1500], ['1TB', 3200]]),
    phone('iphone-18-pro',     'iPhone 18 Pro',     11399, [C.vinho, C.preto], 3, 'Lacrado', [['256GB', 0], ['512GB', 1500]]),
    phone('iphone-17-pro-max', 'iPhone 17 Pro Max',  7849, [C.azulEsc, C.laranja, C.prata], 3, 'Lacrado', [['256GB', 0], ['512GB', 1400], ['1TB', 2900]]),
    phone('iphone-17-pro',     'iPhone 17 Pro',      7399, [C.laranja, C.azulEsc, C.prata], 3),
    phone('iphone-17',         'iPhone 17',          5809, [C.verde, C.azul, C.preto, C.branco, C.rosa], 2),
    phone('iphone-17e',        'iPhone 17e',         4509, [C.branco, C.preto, C.rosa], 1),
    phone('iphone-16',         'iPhone 16',          4959, [C.azul, C.rosa, C.verde, C.preto], 2, 'Lacrado', [['128GB', 0], ['256GB', 700]]),
    phone('iphone-15-pro',     'iPhone 15 Pro',      5109, [C.titanio, C.preto, C.azulEsc], 3, 'Seminovo', [['128GB', 0], ['256GB', 500]]),
    phone('iphone-15',         'iPhone 15',          4459, [C.rosa, C.amarelo, C.verde, C.preto], 2, 'Seminovo', [['128GB', 0], ['256GB', 500]]),
    phone('iphone-14-pro-max', 'iPhone 14 Pro Max',  4709, [C.grafite, C.prata, C.titanio], 3, 'Seminovo', [['128GB', 0], ['256GB', 400]]),

    // ---------- iPad ----------
    { id: 'ipad-air-11', cat: 'ipad', name: 'iPad Air 11"', cond: 'Lacrado', price: 5299, colors: [C.azul, C.cinza, C.prata],
      options: GB([['128GB', 0], ['256GB', 800]]),
      specs: [['Categoria', 'Apple › iPad'], ['Condição', 'Lacrado'], ['Tela', '11 polegadas'], ['Conexão', 'Wi-Fi'], ['Garantia', 'Do fabricante']] },
    { id: 'ipad-11', cat: 'ipad', name: 'iPad 11"', cond: 'Lacrado', price: 3199, colors: [C.amarelo, C.rosa, C.azul, C.prata],
      options: GB([['128GB', 0], ['256GB', 700]]),
      specs: [['Categoria', 'Apple › iPad'], ['Condição', 'Lacrado'], ['Tela', '11 polegadas'], ['Conexão', 'Wi-Fi'], ['Garantia', 'Do fabricante']] },

    // ---------- Mac ----------
    { id: 'macbook-neo-13', cat: 'mac', name: 'MacBook Neo 13"', cond: 'Lacrado', price: 5459, colors: [C.amarelo, C.rosa, C.indigo],
      options: GB([['256GB', 0], ['512GB', 1200]]),
      specs: [['Categoria', 'Apple › Mac'], ['Condição', 'Lacrado'], ['Tela', '13 polegadas'], ['Garantia', 'Do fabricante'], ['Nota fiscal', 'Sim']] },
    { id: 'macbook-air-13', cat: 'mac', name: 'MacBook Air 13"', cond: 'Lacrado', price: 7899, colors: [C.azul, C.prata, C.grafite],
      options: GB([['256GB', 0], ['512GB', 1400]]),
      specs: [['Categoria', 'Apple › Mac'], ['Condição', 'Lacrado'], ['Tela', '13 polegadas'], ['Garantia', 'Do fabricante'], ['Nota fiscal', 'Sim']] },

    // ---------- AirPods ----------
    { id: 'airpods-4', cat: 'airpods', name: 'AirPods 4', cond: 'Lacrado', price: 1459, colors: [C.branco], options: [],
      specs: [['Categoria', 'Apple › AirPods'], ['Condição', 'Lacrado'], ['Garantia', 'Do fabricante']] },
    { id: 'airpods-4-anc', cat: 'airpods', name: 'AirPods 4 ANC', cond: 'Lacrado', price: 1659, colors: [C.branco], options: [],
      specs: [['Categoria', 'Apple › AirPods'], ['Condição', 'Lacrado'], ['Cancelamento de ruído', 'Sim'], ['Garantia', 'Do fabricante']] },
    { id: 'airpods-pro-3', cat: 'airpods', name: 'AirPods Pro 3', cond: 'Lacrado', price: 2109, colors: [C.branco], options: [],
      specs: [['Categoria', 'Apple › AirPods'], ['Condição', 'Lacrado'], ['Cancelamento de ruído', 'Sim'], ['Garantia', 'Do fabricante']] },
    { id: 'airpods-max-2', cat: 'airpods', name: 'AirPods Max 2', cond: 'Lacrado', price: 3859, colors: [C.azul, C.laranja, C.preto, C.branco], options: [],
      specs: [['Categoria', 'Apple › AirPods'], ['Condição', 'Lacrado'], ['Tipo', 'Over-ear'], ['Garantia', 'Do fabricante']] },

    // ---------- Watch ----------
    { id: 'watch-series-11', cat: 'watch', name: 'Apple Watch Series 11', cond: 'Lacrado', price: 3299, colors: [C.preto, C.prata, C.rosa],
      options: [{ label: 'Tamanho', ask: 'Qual veste melhor?', values: [['42 mm', 0], ['46 mm', 300]] }],
      specs: [['Categoria', 'Apple › Watch'], ['Condição', 'Lacrado'], ['Conexão', 'GPS'], ['Garantia', 'Do fabricante']] },
    { id: 'watch-se-3', cat: 'watch', name: 'Apple Watch SE 3', cond: 'Lacrado', price: 2099, colors: [C.preto, C.branco],
      options: [{ label: 'Tamanho', ask: 'Qual veste melhor?', values: [['40 mm', 0], ['44 mm', 250]] }],
      specs: [['Categoria', 'Apple › Watch'], ['Condição', 'Lacrado'], ['Conexão', 'GPS'], ['Garantia', 'Do fabricante']] },

    // ---------- Motos elétricas ----------
    // Nomes vistos no Instagram do fornecedor. Cores e ficha técnica ainda precisam ser confirmadas.
    moto('moto-tank', 'Moto Elétrica Tank', [C.preto, C.vermelho, C.branco], []),
    moto('moto-u2-premium', 'Scooter Elétrica U2 Premium', [C.branco, C.preto, C.vermelho], [['Motor', '1000 W'], ['Tipo', 'Autopropelido']]),
    moto('moto-bibi-premium', 'Scooter Elétrica Bibi Premium', [C.rosa, C.branco, C.preto], [])
  ];

  function moto(id, name, colors, extra) {
    return {
      id: id, cat: 'motos', name: name, cond: 'Nova ou seminova', price: 0, colors: colors,
      options: [{ label: 'Condição', ask: 'Nova ou seminova?', values: [['Nova (0 km)', 0], ['Seminova', 0]] }],
      specs: [['Categoria', 'Motos Elétricas']].concat(extra, [['Autonomia e bateria', 'Informadas no atendimento'],
              ['Documentação', 'Informada no atendimento'], ['Nota fiscal', 'Sim']])
    };
  }
})();
