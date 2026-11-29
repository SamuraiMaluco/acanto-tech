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

## 8. Painel administrativo (modo Operate)

Mesma paleta, densidade de ferramenta. Princípios:

- **Linguagem do dono, não do sistema:** “Publicar”, “Salvar rascunho”, “Despublicar”, “Agendar publicação”, “Excluir” (com desfazer). Nada de JSON, IDs técnicos ou HTML.
- Situação sempre visível em pílulas: Publicado, Rascunho, Agendado, No ar, Encerrado, Indisponível.
- Prévia ao lado de cada formulário (cartão do produto e bloco de conteúdo).
- A estrutura fixa da página (topo, 3D, catálogo, seções institucionais) não aparece como editável. Os blocos do dono entram depois do carrossel.
- Ações destrutivas pedem confirmação. A exclusão de conteúdo oferece “Desfazer”.

## 9. Personalizar site (construtor modular)

O dono cria quantos **espaços** quiser (limite técnico de segurança: 300). Cada espaço combina até 40 **componentes** numa grade de 12 colunas (largura por componente: linha inteira, 2/3, metade, 1/3; no celular tudo vira linha inteira, e 1/3 vira metade no tablet).

**Encaixes (slots)** — os espaços só entram entre as partes fixas, que ficam protegidas e não aparecem como editáveis:

| Encaixe | Posição |
|---|---|
| `topo` | depois da manchete e do carrossel original |
| `meio` | depois da animação 3D, antes do catálogo |
| `catalogo` | depois do catálogo completo |
| `final` | depois de "Sobre a loja", antes das dúvidas |

**Componentes (24 entradas no painel, 22 tipos no schema):** título e subtítulo, texto formatado, descrição profissional, lista, especificações técnicas, benefícios, comparativo, depoimentos, perguntas frequentes, prateleira / carrossel / grade de produtos, produto em destaque, fotografia, galeria, mosaico, vídeo (próprio, YouTube ou Vimeo), banner, botão de ação, temporizador, divisor, barra de anúncio e pop-up.

**Presets em vez de estilo livre:** fundo (sem fundo, grafite, escuro com brilho, claro, amarelo da marca), espaçamento (compacto/normal/amplo), largura (padrão/larga), tom do banner (escuro/claro/amarelo), proporção de foto, animação (nenhuma/surgir/subir), visibilidade (todos/computador/celular). As cores de promoção vêm de uma paleta autorizada (`PALETTE` em `lib/site-schema.ts`). Não existe campo de HTML, CSS, JavaScript ou URL livre: links só apontam para produto, categoria, espaço, promoção, página da loja ou WhatsApp.

**Texto formatado:** linha em branco separa parágrafos; `**negrito**`, `*itálico*`; linhas com `- ` viram lista e com `1. ` lista numerada. É interpretado como nós de DOM no navegador, nunca como HTML.

**Rascunho × publicado:** cada espaço e promoção guarda `draft` e `live` separados. Salvar mexe só no rascunho; publicar copia o rascunho para o ar. Toda gravação vira uma versão (até 60 por item) e pode ser restaurada como rascunho. Ocultar e reordenar valem na hora; o resto só depois de publicar.

**Pré-visualização:** `preview.html` é a vitrine real (mesmos `app.js`, `sections.js` e `styles.css`) recebendo o rascunho do painel por `postMessage` (mesma origem verificada). Alterna entre 1280 px e 390 px de largura reais (as media queries funcionam de verdade).

## 10. Promoções

Promoções independentes com nome, descrição, selo, cor autorizada, banner, vídeo, temporizador, período (ou sem prazo), prateleira promocional e pop-up opcionais. Desconto por produto em **percentual** (até 90%), **valor em R$** ou **preço promocional**; opcionalmente só para algumas opções (ex.: só 512GB).

Regras de sobreposição (`lib/pricing.ts`, espelhadas em `public/js/pricing.js` e cobertas por teste de paridade):

1. Promoções não se somam: para cada configuração vale o **menor** preço entre o normal, cada promoção ativa e os descontos de blocos antigos.
2. Empate: vence a que começou por último (depois, nome em ordem alfabética).
3. O selo exibido é o da promoção vencedora, na cor dela.
4. Fora do período ou despublicada, a promoção deixa de participar e o preço normal volta sozinho; a vitrine recarrega o catálogo no horário de término.
5. O preço é sempre recalculado no servidor ao gerar a mensagem do WhatsApp. Com preços ocultos (`SHOW_PRICES=false`), os valores do desconto não são enviados ao navegador; só o selo.

## 10b. Usabilidade do painel (reestruturação)

Público: um dono de loja sem formação técnica, usando o painel entre um atendimento e outro, muitas vezes no celular. Tudo parte de **o que ele quer fazer**, não de como o sistema guarda os dados.

- **Início por tarefas:** nove atalhos (Cadastrar produto, Editar produto, Criar promoção, Criar evento, Personalizar meu site, Adicionar fotos e vídeos, Atualizar preços, Atualizar estoque, Ver minha loja). "Cadastrar produto" é o único em amarelo. Abaixo, só o que precisa de atenção (rascunhos, indisponíveis, promoções acabando, site com alterações não publicadas) e as últimas alterações.
- **Primeiros passos:** lista curta de três tarefas, dispensável, que some sozinha quando as três estão feitas. Dicas contextuais aparecem uma vez (ex.: no editor, "a loja só muda quando você publicar") e ficam guardadas no navegador.
- **Assistentes em etapas** para cadastrar produto (O produto · Fotos e vídeo · Cores e capacidades · Preço e estoque · Revisar e publicar) e criar promoção (Nome e cor · Produtos · Desconto · Período · Na vitrine · Pré-visualizar · Publicar). As etapas são clicáveis; "Salvar rascunho" existe em todas.
- **Divulgação progressiva:** o essencial aparece; o resto fica em grupos recolhidos com nomes de tarefa: Organização, Animação, Agendamento, Avançado, "Mais opções". Os padrões já são os profissionais (fundo sem cor, espaçamento normal, sem animação, visível em computador e celular).
- **Escolha visual em vez de digitação:** cores por amostras, capacidades por chips, produtos por cartões com foto, fundos e arranjos por miniaturas. A **condição do produto é texto livre** (o dono escreve como quiser que apareça, ex.: "Seminovo — bateria 92%").
- **Editor visual "Meu site":** a página real no centro, em modo edição. Clicar numa parte abre a edição no painel lateral; cada espaço tem barra própria (Subir, Descer, Duplicar, Ocultar, Excluir) e cada encaixe tem "+ Adicionar conteúdo aqui". As partes fixas mostram um selo "parte fixa" e não são editáveis. Desfazer/refazer (botões e Ctrl+Z / Ctrl+Shift+Z), computador/celular, reordenar arrastando, com botões ou com Alt + setas.
- **Cópia de trabalho:** tudo o que é feito no editor vai para um rascunho único da página (`SiteSetting home.editor.working`), salvo sozinho a cada pausa. A loja só muda em "Publicar alterações (N)", que valida cada espaço com o schema completo e, se algo estiver incompleto, abre exatamente o espaço e o item com problema. "Descartar alterações não publicadas" volta ao que está no ar.
- **Biblioteca visual:** cada componente tem miniatura esquemática, descrição em uma linha e exemplo. Modelos prontos: Lançamento, Vitrine de produtos, Produto em destaque, Banner com botão, Galeria com texto, Por que comprar aqui, Comparativo de modelos, Perguntas frequentes.
- **Modelos de campanha:** Black Friday, Natal, Queima de estoque, Lançamento, Evento personalizado e Promoção simples já trazem nome, selo, cor, datas sugeridas, temporizador e pop-up adequados.
- **Preços e estoque numa tela:** tabela com todos os produtos, preço e disponível; as linhas alteradas ficam destacadas e um único "Salvar N alterações" grava tudo de uma vez.
- **Mensagens:** confirmações dizem o que aconteceu e o que não aconteceu ("Rascunho salvo. A loja ainda não mudou."); erros dizem o que falta ("Falta: escreva o título."); estados vazios convidam a agir ("Cadastre o primeiro").

## 11. O que evitar (anti-padrões verificados)

Glifos Unicode como ícone (todos os ícones são SVG desenhados com o mesmo traço), barra lateral colorida em caixas arredondadas, rótulo acima de título em conteúdo novo (os rótulos de categoria do carrossel e do 3D são do site original e foram mantidos), gradientes roxo/azul, glassmorphism decorativo (o desfoque só existe no cabeçalho e na barra de compra, por legibilidade), sombra em todo cartão, raio único em tudo, rótulos em CAIXA ALTA, numeração sem sequência (os passos 1-2-3 são uma sequência real), ícones decorativos, setas “→” em botões, fade-in em cada seção.
