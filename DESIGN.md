# Acanto Tech — DESIGN.md

Direção de arte, tokens, componentes e regras de movimento da vitrine e do painel.
Fonte única dos valores: `public/css/styles.css` (`:root`). Este arquivo explica o porquê.

## 1. Identidade

Uma loja independente do Rio que vende tecnologia premium com atendimento humano pelo WhatsApp.
A personalidade vem de três elementos herdados do site original, que **não mudam**:

1. **Preto e amarelo.** Fundo quase preto, texto claro, amarelo `#f7d046` como única cor da marca.
2. **A manchete em duas vozes.** “**Acanto Tech.** iPhones lacrados…”: a primeira frase em branco, o resto em cinza. O mesmo padrão aparece em todos os títulos de seção (“**Todos os modelos.** Escolha o seu.”) e no configurador (“**Cor.** Escolha a sua favorita.”).
3. **O celular 3D controlado pela rolagem.** É o momento memorável do site. Todo o resto fica quieto para ele aparecer.

Regra de ouro: a ousadia fica concentrada na animação 3D. Fora dela, o design é disciplinado, com fotografia em destaque, muito espaço e pouco ornamento.

## 2. Cor

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#0b0b0d` | Fundo da página (original) |
| `--panel` / `--panel-2` | `#161618` / `#1f1f22` | Superfícies (busca, painel de compra, diálogos) |
| `--line` / `--line-2` | `#2a2a2e` / `#3d3d43` | Divisórias e bordas de campos |
| `--text` / `--text-2` / `--muted` | `#f5f5f7` / `#c7c7cc` / `#8e8e93` | Hierarquia de texto (contraste 17:1, 11.7:1, 6.0:1 sobre `--bg`) |
| `--accent` | `#f7d046` | Marca: CTA principal, logo, seleção ativa, selos promocionais, preço do 3D |
| `--accent-ink` | `#1a1500` | Texto sobre amarelo (12.2:1) |
| `--wa` | `#25d366` | Exclusivo do WhatsApp |
| `--stage` | `#f1f1f3` | Fundo claro do produto (fotografia em destaque) |
| `--danger` | `#ff6b5e` | Erros e ações destrutivas |

**Amarelo é estratégico.** Ele aparece no logo, no botão principal de cada tela, no estado selecionado e nos selos comerciais. A condição do produto (Lacrado/Seminovo) passou a ser uma etiqueta neutra com contorno, e o amarelo ficou reservado para o que é comercial (desconto, “Lançamento”).

**Campanhas** recebem `--campaign-accent`, aplicado apenas ao título, ao selo e ao contador daquele bloco. A identidade global não é alterada por campanha.

## 3. Tipografia

- Família: pilha do sistema (SF Pro em aparelhos Apple; Segoe/Roboto nos demais). Mantida do original por fidelidade à marca e porque custa zero bytes (bom para o LCP). A CSP `font-src 'self'` continua válida.
- Escala: `--fs-xs 12` · `--fs-sm 13` · `--fs-base 16` · `--fs-md 19` · `--fs-lg 24` · `--fs-xl clamp(28–46)` · `--fs-2xl clamp(32–56)` · `--fs-3xl clamp(44–84)`.
- Títulos: peso 700, tracking negativo (−0,025 a −0,045 em), `text-wrap: balance`.
- Números de preço e contadores: `font-variant-numeric: tabular-nums`.
- Linhas de texto corrido limitadas a 30–70 caracteres.

## 4. Forma e espaço

- Raio por hierarquia, não um raio único: `--r-xs 6` (etiquetas), `--r-sm 12` (campos, opções), `--r-md 20` (fotos de produto), `--r-lg 28` (palco do carrossel/galeria), `--r-pill` só em botões.
- Seções sem caixa: passos e garantias são colunas abertas com filete superior, não cartões.
- **Cartão de produto sem caixa:** a foto clara é o objeto, e o texto fica direto na página. O antigo botão “Ver detalhes” saiu porque o cartão inteiro é o link.
- Espaço vertical entre seções: 96px no desktop, 76px no mobile.

## 5. Componentes

| Componente | Onde | Notas |
|---|---|---|
| Cabeçalho | `renderHeader` | Logo, categorias com mega menu (desktop), busca, “Minha conta”. No mobile: busca em linha própria e menu em tela cheia |
| Busca | `#q` / `#results` | Acentos ignorados, setas ↑/↓, Enter abre o 1º resultado, sugestão de WhatsApp quando nada é encontrado |
| Carrossel | `renderCarousel` | Produtos em destaque ou, sem catálogo, destaques institucionais (`STORE.brandSlides`). Arrastar, setas do teclado, pausa ao passar o mouse/focar/sair da tela, barra de progresso |
| Animação 3D | `initShowcase` | Ver §6 |
| Cartão | `card()` | Foto/ilustração, condição, selo, desconto, nome, capacidade, cores, preço ou “Consultar preço”, estado indisponível |
| Prateleira | `track()` | Rolagem lateral com snap; setas no desktop só quando há conteúdo escondido |
| Filtros | `.chips` | `aria-pressed`, entrada suave dos cartões |
| Configurador | `renderProduct` | Modelo, cor (amostras), opções (capacidade/condição), resumo, CTA WhatsApp, ficha. O foco é preservado a cada escolha |
| Galeria | `.stage` / `.thumbs` | Foto por cor, fotos adicionais, vídeo carregado sob demanda |
| Blocos | `content.js` | Prateleira, promoção, campanha, banner, barra de anúncio, vídeo, pop-up |
| Diálogo de conta | `auth-ui.js` | Google primeiro; Entrar/Criar conta em abas; recuperação; resumo da escolha; no mobile vira painel inferior |
| Aviso (toast) | `AcantoToast` | Substitui `alert()`; `role=status` |
| Estados vazios | `.empty` | Catálogo vazio ou erro: explicam o que houve e oferecem WhatsApp ou “Tentar novamente” |

## 6. Animação 3D

- Tecnologia: **CSS 3D** (`perspective` + `preserve-3d`) e um único `requestAnimationFrame` por evento de rolagem. Sem GSAP, Three.js ou WebGL. O original já era CSS 3D e isso continua suficiente.
- Aparelho com volume real: face traseira (lentes e flash originais), **tela frontal** com o logo, quatro laterais com espessura e reflexo especular que atravessa a superfície conforme o ângulo.
- Roteiro, com `p` = progresso da rolagem dentro da seção (0–1):
  - **Ato 1 (0–0,62):** o giro original, de −42° para frente, com rotateX/Z zerando e escala de 0,86 a 1,04. Texto 1 (“Vai de…”) entre 0,08 e 0,5.
  - **Ato 2 (0,62–0,88):** o aparelho vira 164° e revela a tela; o halo da cor do produto se acende.
  - **Ato 3 (0,88–1):** assentamento de +8°. Texto 2 (preço/CTA) a partir de 0,74.
- Mapeamento **direto** da rolagem, sem atraso nem inércia: inverter a rolagem inverte o movimento exatamente. Não há scroll hijacking. A rolagem nativa é intocada (seção `sticky`).
- Desempenho: as medidas ficam em cache (`measure()` no resize/ResizeObserver) e cada quadro só lê `scrollY` e escreve `transform`/`opacity` em elementos específicos. As partículas ficam em canvas a 1×, só com a seção visível e a aba ativa, e em menor número em aparelhos modestos (`hardwareConcurrency ≤ 4` ou `saveData`).
- Movimento reduzido: cena estática (aparelho a −24°), textos visíveis, sem partículas.

## 7. Motion system

| Token | Valor | Uso |
|---|---|---|
| `--dur-instant` | 120ms | Pressionar (botões, opções) |
| `--dur-fast` | 180ms | Hover, cor, borda |
| `--dur-base` | 280ms | Menus, diálogos, chips, troca de imagem |
| `--dur-slow` | 520ms | Troca de slide, painel inferior |
| `--dur-scene` | 900ms | Entrada do texto do slide (escalonado em 40ms) |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | Padrão: tudo que entra ou responde |
| `--ease-in-out` | `cubic-bezier(.65,0,.35,1)` | Deslocamentos simétricos |
| `--ease-in` | `cubic-bezier(.55,0,1,.45)` | Saídas (toast) |
| `--lift` | −4px | Elevação de cartão/ícone no hover |
| `--nudge` | 12px | Deslocamento de entrada |
| `--press` | .97 | Escala ao pressionar |
| `--pop` | .96 | Escala inicial de imagens que entram |

Regras:

1. Só `transform` e `opacity` em animações contínuas. Cor e borda apenas em transições curtas de estado.
2. O único movimento não provocado pela pessoa é a animação 3D, mais o carrossel com progresso visível e botão de pausa. Não há fade-in de seção ao rolar.
3. Movimento que responde à pessoa mostra o que mudou: amostra de cor troca a imagem com `swap`, filtro faz os cartões entrarem, diálogo sobe.
4. Nada anima fora da tela: o carrossel pausa via IntersectionObserver e as partículas param.
5. `prefers-reduced-motion`: durações em 1ms, sem autoplay, sem shimmer e cena 3D estática.

## 8. Painel administrativo

Mesma paleta, densidade de ferramenta. Princípios:

- **Linguagem do dono, não do sistema:** “Publicar”, “Salvar rascunho”, “Despublicar”, “Agendar publicação”, “Excluir” (com desfazer). Nada de JSON, IDs técnicos ou HTML.
- Situação sempre visível em pílulas: Publicado, Rascunho, Agendado, No ar, Encerrado, Indisponível.
- Prévia ao lado de cada formulário (cartão do produto e bloco de conteúdo).
- A estrutura fixa da página (topo, 3D, catálogo, seções institucionais) não aparece como editável. Os blocos do dono entram depois do carrossel.
- Ações destrutivas pedem confirmação. A exclusão de conteúdo oferece “Desfazer”.

## 9. O que evitar (anti-padrões verificados)

Gradientes roxo/azul, glassmorphism decorativo (o desfoque só existe no cabeçalho e na barra de compra, por legibilidade), sombra em todo cartão, raio único em tudo, rótulos em CAIXA ALTA, numeração sem sequência (os passos 1-2-3 são uma sequência real), ícones decorativos, setas “→” em botões, fade-in em cada seção.
