# Checklist de regressão: funcionalidades originais

Inventário feito a partir do commit `4b56080` (estrutura inicial). Marque cada item ao homologar.
“Auto” = coberto pelos testes de QA desta entrega (Playwright sobre `tests/mock-server.mjs`); “Manual” = precisa de ambiente real (banco, Better Auth, Google, Resend, R2).

## Vitrine

| # | Funcionalidade original | Situação | Verificação |
|---|---|---|---|
| 1 | Identidade preta e amarela, logo em texto “acanto **tech**” | Preservada | Auto (capturas) |
| 2 | Manchete em duas vozes (nome em branco + frase em cinza) | Preservada, agora no HTML estático | Auto |
| 3 | Carrossel de destaques (produtos `featured` ou 4 primeiros), pontos e pausa | Preservado + arrastar, teclado, pausa fora da tela | Auto |
| 4 | Atalhos de categoria com ilustração | Preservados (só categorias com produto) | Auto |
| 5 | Animação 3D do celular controlada pela rolagem (CSS 3D) | Preservada e aprimorada (volume, tela, luz) | Auto (ida e volta, 5 resoluções) |
| 6 | Partículas douradas no fundo do 3D | Preservadas (canvas otimizado) | Auto |
| 7 | Textos “Lançamento” e “Preço na hora / A partir de” no 3D | Preservados | Auto |
| 8 | Versão estática do 3D com movimento reduzido | Preservada | Auto |
| 9 | Catálogo por categoria com prateleiras horizontais | Preservado | Auto |
| 10 | Filtro por condição (Todos/Lacrado/Seminovo) | Preservado + `aria-pressed` | Auto |
| 11 | Cartão: ilustração/foto, nome, capacidade, nº de cores, condição, preço ou “Consultar preço”, bolinhas de cor | Preservado (sem o botão redundante “Ver detalhes”, pois o cartão inteiro é link) | Auto |
| 12 | Ilustrações SVG geradas por tipo (celular, tablet, notebook, fones, relógio, moto) | Preservadas sem alteração | Auto |
| 13 | Mega menu por categoria (desktop) | Preservado | Auto |
| 14 | Menu mobile (hambúrguer) | Preservado, agora em tela cheia com transição | Auto |
| 15 | Busca com acentos ignorados, até 6 resultados, Enter abre o 1º, “Perguntar no WhatsApp” | Preservada + setas do teclado | Auto |
| 16 | Página de produto: migalhas, modelo, cor, opções (capacidade/condição), resumo, ficha, “Veja também” | Preservada | Auto |
| 17 | Seleção de cor troca a imagem; miniaturas por cor | Preservada (foco mantido) | Auto |
| 18 | Barra de compra fixa no mobile | Preservada | Auto |
| 19 | Mensagem do WhatsApp montada no servidor com preço revalidado | Preservada (rota `/api/purchase` intacta) | Manual |
| 20 | Botão flutuante do WhatsApp | Preservado | Auto |
| 21 | Seções “Simples assim”, “Sobre” (garantias), “Dúvidas” (FAQ), CTA “Falar com a loja” | Preservadas | Auto |
| 22 | Rodapé com endereço, categorias, atendimento, páginas legais, CNPJ e aviso de marcas | Preservado | Auto |
| 23 | Rotas por hash `#p-`, `#c-`, `#s-`, `#inicio` | Preservadas + página “produto indisponível” | Auto |
| 24 | `SHOW_PRICES` (preço oculto ou visível, parcelas, Pix) | Preservado + preço promocional riscado | Auto (`MOCK_PRICES=true`) |
| 25 | Páginas legais (privacidade, trocas) | Preservadas; texto de privacidade atualizado para refletir contas | Manual (revisão jurídica) |

## Conta e compra

| # | Funcionalidade | Situação | Verificação |
|---|---|---|---|
| 26 | Navegar sem login; login só ao iniciar compra | Preservado | Auto |
| 27 | Seleção guardada e retomada após login (inclusive volta do Google/verificação) | Preservada; agora expira em 1h e é limpa se o diálogo for fechado sem entrar | Auto (parcial) / Manual (Google) |
| 28 | Entrar, criar conta, recuperar senha, Google | Preservados com nova interface | Auto (interface) / Manual (integração) |
| 29 | Redefinir senha (`reset.html`) | Preservada com nova interface | Manual |
| 30 | Minha conta / sair / atalho para administração | Preservados | Manual |

## Administração e backend

| # | Funcionalidade | Situação | Verificação |
|---|---|---|---|
| 31 | Acesso: e-mail autorizado + e-mail verificado + TOTP com proteção contra reuso | Preservado sem alteração | Manual |
| 32 | Cadastro de produtos, categorias, blocos de conteúdo, upload de imagens | Preservado com formulários estruturados | Auto (mock) / Manual |
| 33 | Ocultar produto (arquivar) | Preservado como “Despublicar” | Auto (mock) |
| 34 | Promoções concorrentes usam o menor preço válido; preço revalidado no servidor | Preservado | Manual |
| 35 | Agendamento por início/fim; contagem regressiva; recarregar ao expirar | Preservado (recarrega só o catálogo, sem perder a página) | Auto |
| 36 | Pop-up de vídeo uma vez por sessão | Preservado + pop-up de imagem | Auto (código) / Manual |
| 37 | CSP, cabeçalhos de segurança, verificação de origem, rate limit, auditoria, validação Zod, WebP via sharp | Preservados; rate limit agora limpa registros vencidos | Manual |
| 38 | Seed com dados ilustrativos **não publicados** por padrão | Preservado | Auto (teste estático) |

## Entrega 3: autonomia administrativa

| # | Funcionalidade | Situação | Verificação |
|---|---|---|---|
| 39 | Login sem "Invalid callbackURL" no domínio do Railway (Google, e-mail, verificação, recuperação) | Corrigido: origem canônica única + destinos relativos internos | Auto (`tests/auth.test.mts`, Better Auth real) / Manual (Google real) |
| 40 | Open redirect, CSRF e bloqueio de e-mail não verificado | Preservados | Auto |
| 41 | Seleção preservada no login e preço/disponibilidade revalidados no servidor | Preservado; mensagem inclui a promoção vencedora | Auto (interface) / Manual |
| 42 | Personalizar site: criar, editar, duplicar, reordenar (arrastar, botões, teclado), ocultar, publicar, agendar, excluir, desfazer | Novo | Auto (Playwright + `tests/site.test.mts`) |
| 43 | Rascunho não aparece na loja; publicado não muda ao editar o rascunho | Novo | Auto |
| 44 | Histórico e restauração de versões (inclusive itens excluídos) | Novo | Auto |
| 45 | Pré-visualização computador/celular com os mesmos componentes da loja | Novo | Auto (Playwright) |
| 46 | Promoções com nome livre, selo, cor, variantes, período, sem prazo, temporizador, prateleira e pop-up | Novo | Auto |
| 47 | Regras de sobreposição e fim automático das promoções | Novo | Auto (`tests/pricing.test.mts`, paridade 2.000 casos) |
| 48 | Vídeos próprios (MP4/WebM até 60 MB, validados pelo conteúdo, com Range para iOS) | Novo | Auto (detecção) / Manual (R2 real) |
| 49 | Catálogo público sem rascunhos; rotas administrativas recusam visitantes | Novo | Auto (`tests/api.test.mts`, handler real) |
| 50 | Dependências: 0 vulnerabilidades no `npm audit` | Corrigido sem `--force` | Auto |

## Entrega 4: reestruturação de usabilidade do painel

| # | Funcionalidade | Situação | Verificação |
|---|---|---|---|
| 51 | Início orientado por tarefas, primeiros passos dispensáveis, "precisa da sua atenção" | Novo | Auto (Playwright) |
| 52 | Cadastro de produto em 5 etapas; cores por amostra, capacidades por chips, envio arrastando; duplicar produto | Novo (todos os campos antigos continuam em "Mais opções") | Auto (Playwright) |
| 53 | Condição do produto digitável (texto livre) | Alterado a pedido | Auto |
| 54 | Preços e estoque em uma tela, gravação em lote validada no servidor | Novo | Auto (Playwright; rota protegida em `tests/api.test.mts`) |
| 55 | Editor visual sobre a página real: selecionar, adicionar entre seções, reordenar (arrastar, botões, Alt+setas), duplicar, ocultar, excluir, desfazer/refazer, computador/celular | Novo | Auto (Playwright) |
| 56 | Cópia de trabalho salva sozinha, nunca pública; publicação valida tudo e aponta o item incompleto | Novo | Auto (`tests/site.test.mts`, `tests/api.test.mts`) |
| 57 | Biblioteca visual de componentes e modelos prontos de seção | Novo | Auto (Playwright) |
| 58 | Promoção em assistente; modelos Black Friday, Natal, Queima de estoque, Lançamento, Evento personalizado | Novo | Auto (Playwright) |
| 59 | Rotas antigas de espaços (salvar, publicar, ocultar, reordenar, versões, restaurar) | Preservadas | Auto (`tests/site.test.mts`) |
| 60 | Vitrine pública, animação 3D, catálogo, WhatsApp e login | Sem alteração visual; marcações de edição só existem em `preview.html?edit=1` | Auto (estático + Playwright) |

## Entrega 5: evolução comercial multimarcas

| # | Funcionalidade | Situação | Verificação |
|---|---|---|---|
| 61 | Abertura 3D curta só no primeiro acesso; pular; não volta (atualizar, reabrir, navegação interna); sem abertura com movimento reduzido, sem localStorage ou em link direto | Novo | Auto (Playwright `tests/browser/intro.py`) |
| 62 | Rolagem nativa sem sequestro; página 340vh mais curta | Alterado | Auto (Playwright) |
| 63 | Topo compacto multimarcas, busca no topo, navegação rápida editável | Novo | Auto (Playwright) |
| 64 | Categorias livres, subcategorias, marca, modelo e código (SKU) | Novo | Auto (`tests/commerce-admin.test.mts`, Playwright) |
| 65 | Desconto do produto, desconto da prateleira, promoções: sem acúmulo, condição de pagamento, agendamento e fim automático | Novo | Auto (`tests/commerce.test.mts`) |
| 66 | Preço privado (loja ou produto) nunca sai do servidor | Novo | Auto (`tests/commerce.test.mts`) |
| 67 | Pré-venda: mensagem dinâmica, revalidação, aviso de mudança, revisão antes do WhatsApp | Novo | Auto (unitário + Playwright) / Manual (WhatsApp real) |
| 68 | Busca com acentos, marcas, categorias, capacidades e “até R$” (só com preço público); vitrine filtrada | Novo | Auto (Playwright) |
| 69 | Favoritos (aparelho + conta) e vistos recentemente | Novo | Auto (Playwright; rota protegida em `tests/api.test.mts`) |
| 70 | Cadastro rápido adaptado à categoria, condições pré-marcadas, prateleiras desejadas, prévia da página | Novo | Auto (Playwright `tests/browser/admin1.py`) |
| 71 | Editor em três áreas, topo da loja no rascunho, ações rápidas no produto da prateleira, modelos de prateleira | Novo | Auto (Playwright `tests/browser/admin2.py`, `tests/commerce-admin.test.mts`) |
| 72 | Ações em massa com prévia | Novo | Auto (`tests/commerce-admin.test.mts`, Playwright) |
| 73 | Login obrigatório só na intenção de compra; Google OAuth; TOTP do painel | Preservados | Auto (`tests/auth.test.mts`) / Manual (Google real) |
| 74 | Galeria do produto sem fotos repetidas, sincronizada com a cor | Corrigido | Auto (Playwright `tests/browser/gallery.py`) |
| 75 | Pré-visualização do "Meu site" carrega com a CSP real; aviso de falha, sessão expirada e nova tentativa | Corrigido | Auto (Playwright `tests/browser/editor.py`, `tests/static.test.cjs`) |
| 76 | Nenhuma página da loja pode ser emoldurada por outro site (painel, loja, pré-visualização) | Preservado | Auto (`tests/static.test.cjs`) / Manual (`curl -I` no Railway) |
| 77 | Páginas de produto, categoria e marca com HTML do servidor, canônica, Open Graph e JSON-LD | Novo | Auto (`tests/seo.test.mts`, `tests/browser/seo.py`) |
| 78 | Preço privado, “consultar preço” e preço rotulado por forma de pagamento fora dos dados estruturados | Novo | Auto (`tests/seo.test.mts`) |
| 79 | sitemap.xml e robots.txt dinâmicos; indexação só com SITE_URL; domínio Railway → domínio comercial | Novo | Auto (`tests/seo.test.mts`) / Manual (Railway + Search Console) |
| 80 | Links antigos (`/index.html`, `#p-…`) continuam funcionando; navegação por endereço real sem recarregar | Alterado | Auto (Playwright `tests/browser/seo.py`) |
| 81 | “Visibilidade no Google” no cadastro: automático, personalização opcional, voltar ao automático | Novo | Auto (Playwright `tests/browser/seo_admin.py`, `tests/seo.test.mts`) |
| 82 | Topo da página inicial sem salto ao carregar (texto e navegação rápida) | Corrigido | Auto (Playwright, medição de CLS) |
| 83 | Vídeo do YouTube publicado aparece na loja (computador e celular); título opcional; Shorts, youtu.be, live, embed | Corrigido | Auto (Playwright `tests/browser/multimidia.py`, `tests/static.test.cjs`) |
| 84 | Publicação bloqueada fica escrita na barra (“Não publicado. …”) e a prévia marca o que não vai para a loja | Corrigido | Auto (Playwright `tests/browser/multimidia.py`) |
| 85 | Player externo só carrega no clique; miniatura; “Assistir no YouTube” quando a incorporação falha | Novo | Auto (Playwright) / Manual (vídeo privado ou com incorporação desativada, no Railway) |
| 86 | Carrossel com fotos e vídeos: adicionar, duplicar, ocultar, reorganizar, avanço automático que pausa com vídeo | Novo | Auto (Playwright `tests/browser/multimidia.py`, `tests/lifecycle.test.mts`) |
| 87 | Topo híbrido: produto, prateleira, promoção, categoria, marca, foto, vídeo, livre; aparência e agendamento | Novo | Auto (Playwright `tests/browser/multimidia.py`, `tests/lifecycle.test.mts`) |
| 88 | Produto ocultar / tornar visível / arquivar / restaurar pelo menu de três pontos e em massa | Novo | Auto (`tests/lifecycle.test.mts`, Playwright) |
| 89 | Exclusão definitiva só de arquivados, com dependências, confirmação digitada; 410 ou 308 para substituto | Novo | Auto (`tests/lifecycle.test.mts`, Playwright) |
| 90 | Página inicial no celular sem rolagem lateral (navegação rápida) | Corrigido | Auto (Playwright) |
