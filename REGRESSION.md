# Checklist de regressão: funcionalidades originais

Inventário feito a partir do commit `4b56080` (estrutura inicial). Marque cada item ao homologar.
“Auto” = coberto pelos testes de QA desta entrega (Playwright sobre `tests/mock-server.cjs`); “Manual” = precisa de ambiente real (banco, Better Auth, Google, Resend, R2).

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
