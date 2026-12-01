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

## 6. Abertura cinematográfica (antiga animação 3D)

A animação 3D presa à rolagem (uma seção de 340vh entre o topo e o catálogo) virou uma **abertura curta e automática** (`public/js/intro.js` + `public/css/intro.css`). O aparelho, a luz, o brilho, a sombra no chão, o halo e as partículas são os mesmos; o roteiro é o mesmo, agora no tempo (~1,8 s) em vez da rolagem:

- **Ato 1 (0–0,62):** giro de −42° para frente, rotateX/Z zerando, escala de 0,86 a 1,04.
- **Ato 2 (0,62–0,88):** vira 164° e revela a tela com o logo; o halo se acende e o nome da loja aparece embaixo.
- **Ato 3 (0,88–1):** assentamento de +8°; a camada some em 450 ms revelando a loja já carregada.

Regras:
- Só toca **no primeiro acesso**. `js/intro-gate.js` (no `<head>`) decide antes da primeira pintura e só então carrega o CSS e o JS da abertura; nas visitas seguintes nenhum dos dois é baixado.
- Registro em `localStorage` (`acanto:abertura:v1` = `vista` ou `pulada` + data). Não volta ao atualizar, ao reabrir o navegador, em navegação interna, nem depois de login/logout. Apagar os dados de navegação mostra de novo.
- Não toca com `prefers-reduced-motion`, sem `localStorage` (modo restrito: evitaria repetir a cada página) e quando a pessoa chega direto num produto, numa busca ou nos favoritos.
- Qualquer toque, tecla, rolagem ou “Pular abertura” encerra na hora (o toque que pula não atravessa para o que está embaixo). Aba em segundo plano: pula direto.
- O dono liga ou desliga em **Meu site › Topo da loja** e pode assistir de novo na pré-visualização (“Ver abertura”), sem gravar nada.
- A abertura não fala de produto, marca ou categoria: é a assinatura da loja.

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
2. **Rolagem sempre nativa.** Sem scroll hijacking, snap obrigatório, seções presas ou trava de rolagem. A pessoa rola rápido, para, inverte e clica na hora (medido: rolagem de 4.000 px responde no mesmo quadro).
3. **Predefinições de movimento** (Meu site › Topo da loja): Desativado, Discreto (entradas de 10 px), Fluido (padrão: 18 px + paralaxe leve das imagens com `animation-timeline: view()` onde o navegador suporta) e Cinematográfico (34 px e paralaxe maior). Só imagens, cartões-foto, banners e galerias se movem; **textos, preços e botões ficam parados**.
4. Nada fica escondido à espera de animação: o que já está na tela ao chegar aparece na hora, e o restante é revelado antes de entrar (IntersectionObserver). Sem JavaScript, tudo aparece.
5. Movimento que responde à pessoa mostra o que mudou: amostra de cor troca a imagem com `swap`, filtro faz os cartões entrarem, diálogo sobe.
6. Nada anima fora da tela: o carrossel pausa via IntersectionObserver.
7. `prefers-reduced-motion`: sem abertura, sem revelação, sem paralaxe, sem autoplay.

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

## 10c. Loja multimarcas e pré-venda

- **Topo compacto:** “Acanto Tech.” + título editável, descrição de até duas linhas, busca e a barra de **navegação rápida** (uma só, horizontal, com ícones ou fotos; automática a partir das categorias, ofertas e condições, ou escolhida pelo dono). Logo abaixo, o carrossel de destaques e as prateleiras. No celular, produtos aparecem já na primeira tela.
- **Cartão de produto:** marca, condição, selo da oferta (com a condição, ex.: “10% OFF no Pix”), preço com o anterior riscado, linha “nas demais formas” quando o desconto depende do pagamento, parcelamento só quando o dono configurou, coração de favoritos. Sem preço público: “Consultar preço” (nunca R$ 0,00).
- **Prateleiras:** título com linha de apoio; seleção manual ou automática (categoria, marca, condição, disponíveis, novidades); exibição de preço por prateleira; desconto coletivo com faixa visível da condição e contagem regressiva opcional.
- **Vitrine filtrada** (`#explorar`): título, contagem, filtros como menus compactos (categoria, marca, condição, faixa de preço só com preços públicos, ordenação), interruptores (Em oferta, Disponíveis, Novidades) e **filtros aplicados** removíveis, como recomenda o Baymard.
- **Página do produto:** marca, condição e oferta no topo; opções esgotadas riscadas e anunciadas; **preferência de pagamento** (as formas que a loja aceita + “A definir”) muda o preço exibido; quantidade; condições comerciais do produto; “Sobre esta unidade” para seminovos (conservação, bateria, acessórios). Barra fixa no celular com um único chamado: “Tenho interesse”.
- **Pré-venda:** “Tenho interesse” → (login, se preciso, mantendo a escolha) → o servidor revalida e devolve a mensagem → a pessoa **revisa a mensagem** antes de abrir o WhatsApp. Preço mudado, oferta encerrada ou opção esgotada aparecem antes, com confirmação.

## 11. O que evitar (anti-padrões verificados)

Glifos Unicode como ícone (todos os ícones são SVG desenhados com o mesmo traço), barra lateral colorida em caixas arredondadas, rótulo acima de título em conteúdo novo (os rótulos de categoria do carrossel e do 3D são do site original e foram mantidos), gradientes roxo/azul, glassmorphism decorativo (o desfoque só existe no cabeçalho e na barra de compra, por legibilidade), sombra em todo cartão, raio único em tudo, rótulos em CAIXA ALTA, numeração sem sequência (os passos 1-2-3 são uma sequência real), ícones decorativos, setas “→” em botões, fade-in em cada seção.
