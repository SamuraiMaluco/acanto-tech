# Acanto Tech — primeira implementação (desenvolvimento)
Projeto exclusivo da loja, sem SaaS, sem multiempresa. Frontend original HTML/CSS/JS dentro de public, servido por Next.js. SQLite + Prisma, Better Auth, R2. Não publicar antes de homologar.

## Windows / PowerShell
Node.js 22. Na pasta do projeto:

```powershell
Copy-Item .env.example .env
npm install
npm run db:deploy
npm run db:seed
npm run dev
```

Antes de iniciar, preencher `.env`: gere BETTER_AUTH_SECRET com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. ADMIN_EMAIL deve ser o email verificado do proprietário; ADMIN_TOTP_SECRET deve ser uma chave Base32 gerada e provisionada em um autenticador confiável, nunca enviada ao Git. Gerar com `node -e "console.log(require('otplib').authenticator.generateSecret())"`. Não compartilhar a chave. O painel `/admin` requer email autorizado, verificação e TOTP.

O seed importa dados ilustrativos originais como não publicados. Para teste local apenas, configure SEED_PUBLISH=true **antes da primeira importação** (não modifica produtos já existentes). Revise todos os dados e preços antes de publicar. SHOW_PRICES=false conserva consulta via WhatsApp; true exibe preços, inclusive promocionais.

Google: criar cliente OAuth Web, configurar origem local e URI `http://localhost:3000/api/auth/callback/google`; em produção usar domínio HTTPS e callback correspondente. Resend: verificar domínio e preencher MAIL_FROM/API key. R2: bucket privado, credencial limitada ao bucket. Fotos são reprocessadas em WebP e servidas pela aplicação. Sem essas credenciais, as respectivas integrações não funcionam.

## Conteúdo
O painel inicial cadastra produtos, categorias, fotos e blocos (shelf, promotion, campaign, banner, video, popup). Campos de listas ainda usam JSON; `productIds` é uma lista de IDs, `discounts` mapeia ID para preço promocional em centavos. Datas em ISO UTC, ex. `2026-12-25T03:00:00.000Z` (meia-noite de Brasília). Ordem numérica, rascunho por published=false, YouTube por ID de 11 caracteres. Os blocos são inseridos após o carrossel original. Campanhas concorrentes usam o menor preço válido. Preço final revalidado no servidor ao iniciar WhatsApp; não há checkout. Vídeos próprios, Vimeo, editor visual refinado, prévia de rascunho, histórico/restauração, biblioteca avançada e personalização global ainda pendentes.

## Railway (somente depois de validar)
Criar projeto e conectar repositório privado. Montar volume em `/data` e configurar `DATABASE_URL=file:/data/acanto.db`. Uma réplica. Definir variáveis de produção no Railway, incluindo BETTER_AUTH_URL=https://dominio. A migration roda no start, não no build. Executar seed uma vez após montagem do volume. Configurar backups consistentes do SQLite (API de backup ou snapshot consistente), retenção e teste de restauração. Ativar DNS/HTTPS/proteções Cloudflare. Não há backup automatizado implementado nesta versão.

## Validação obrigatória
`npm run typecheck`, `npm run build`, `npm test`; testar visitante, cadastro, verificação, Google, recuperação de senha, autorização, 2FA, upload, promoções e expiração, catálogo original, mobile, restauração, segurança e reinício. Dependências não instaladas no ambiente de entrega (registro indisponível); build e integrações não validados. Não há lockfile ainda; gerar com npm install e revisar versões/auditoria antes do deploy. O painel atual é uma primeira versão técnica, não a interface final para o dono.

## Evolução visual (branch `dev/premium-frontend`)
Ver `DESIGN.md` (identidade, tokens, componentes e motion) e `REGRESSION.md` (checklist das funcionalidades originais).

- Nova migration `20261129020000_product_media` (apenas acrescenta `badge`, `gallery`, `videoId` em Product). Rodar `npm run db:deploy` antes de iniciar; nenhuma migration anterior foi alterada.
- Novas rotas administrativas: `GET /api/admin/media`, `GET /api/admin/audit`, `POST /api/admin/content/delete` (todas atrás da mesma proteção: e-mail autorizado + verificação + TOTP).
- A página inicial não depende mais de produtos publicados: hero, animação 3D, seções institucionais e rodapé aparecem sempre; o catálogo mostra estado vazio ou de erro.
- Ao mudar `name`, `headline` ou `region` em `public/js/config.js`, atualize também o `<h1 id="hero-title">` de `public/index.html` (o topo vem no HTML para pintar rápido e sem salto de layout).

### QA visual sem banco
`tests/mock-server.mjs` serve `public/` usando o código real do servidor (catálogo, construtor e promoções) sobre um banco em memória:

```powershell
node --import ./tests/ts-resolve.mjs tests/mock-server.mjs                                  # catálogo de exemplo na porta 4310
$env:MOCK_CATALOG="empty"; node --import ./tests/ts-resolve.mjs tests/mock-server.mjs       # catálogo vazio
$env:MOCK_ADMIN="true"; $env:MOCK_PRICES="true"; node --import ./tests/ts-resolve.mjs tests/mock-server.mjs   # painel liberado + preços
```
A sessão de administrador do simulador é falsa: não usar em produção.

## Autonomia administrativa (branch `dev/autonomia-admin`)
- **Login no Railway:** defina `BETTER_AUTH_URL=https://<domínio público>` (sem barra no fim). Sem ela, o servidor usa `RAILWAY_PUBLIC_DOMAIN`, que o Railway injeta. Com domínio próprio e domínio do Railway ao mesmo tempo, coloque o outro em `TRUSTED_ORIGINS`. No Google Cloud, a URI de redirecionamento autorizada deve ser `<BETTER_AUTH_URL>/api/auth/callback/google`.
- **Migration nova:** `20261129030000_site_builder` (tabelas `SiteSection`, `Promotion`, `ContentVersion` e colunas `kind`/`mime`/`size` em `Media`). Só acréscimos; roda com `npm run db:deploy` no start, como as anteriores.
- **Personalizar site** e **Promoções** ficam no painel. Os blocos do painel anterior continuam funcionando e aparecem como "Blocos antigos" enquanto existirem.
- **Vídeos próprios:** MP4 (H.264) ou WebM até 60 MB, guardados no R2 em `videos/`. A CSP agora inclui `media-src 'self'` e o player do Vimeo.
- **Testes:** `npm test` roda os testes estáticos e os de autenticação (Better Auth real com adaptador em memória), preços, construtor, promoções, API e mídia. Os testes trocam o cliente Prisma por `tests/fake-prisma.mjs`.
- **Dependências:** `zod` 4.6.7 (a mesma versão já usada pelo Better Auth), `sharp` 0.35.6 e `overrides` para `postcss`, `effect` e `deepmerge-ts`; `npm audit` sem vulnerabilidades. Next 15 e Prisma 6 mantidos.

## Usabilidade do painel (branch `dev/ux-admin`)
- **Migration nova:** `20261129040000_site_settings` (tabela `SiteSetting`, onde fica o rascunho do editor visual). Só acréscimo; roda com `npm run db:deploy`.
- **Rotas novas (todas exigem administrador e passam pela verificação de origem):** `GET/POST /api/admin/site/editor` (rascunho do editor), `POST /api/admin/site/publish` (publica a página inteira), `GET /api/admin/sections/version?id=` (conteúdo de uma versão), `POST /api/admin/products/quick` (preços e disponibilidade em lote).
- **Painel:** `public/js/admin-products.js` (início, produtos, preços e estoque, fotos e vídeos), `public/js/admin-site.js` (editor visual e promoções), `public/js/preview.js` (modo edição da pré-visualização).
- **Teste manual rápido:** `MOCK_ADMIN=true MOCK_PRICES=true PORT=4310 node --import ./tests/ts-resolve.mjs tests/mock-server.mjs` e abra `http://localhost:4310/admin.html` (sessão de administrador simulada; nunca use em produção).

## Evolução comercial multimarcas (branch `dev/evolucao-comercial`)
- **Migration nova:** `20261201120000_multimarcas` — colunas novas em `Product` (`brand`, `model`, `sku`, `priceVisibility`, `publishedAt`, `extra`) e `Category` (`parentId`, `position`), tabela `Favorite`. Só acréscimos com valores padrão; nada é apagado ou reescrito. Roda sozinha no start (`npm run db:deploy`), como as anteriores.
- **Sem variável nova.** `SHOW_PRICES` continua valendo enquanto o dono deixar “Preços na loja” em “Seguir o servidor” (padrão). Ele pode abrir ou fechar os preços em Preços e estoque › Como os preços aparecem.
- **Código novo:** `lib/commerce.ts` (configurações, ofertas, prateleiras automáticas, mensagem de pré-venda), `lib/commerce-admin.ts` (configurações, ações em massa, prateleiras), `public/js/intro-gate.js` + `intro.js` + `css/intro.css` (abertura).
- **Rotas novas:** `GET /api/favorites`, `POST /api/favorites` (conta logada); `GET/POST /api/admin/settings`, `POST /api/admin/products/bulk`, `GET /api/admin/shelves`, `POST /api/admin/shelves/add|remove` (administrador + TOTP + origem). `POST /api/purchase` aceita `qty`, `payment` e `seen` e responde 409 quando preço, oferta ou disponibilidade mudaram.
- **Homologar no Railway:** 1) criar um ambiente de teste com cópia do volume; 2) deploy da branch; 3) conferir login Google, abertura (aba anônima), cadastro de um produto de outra categoria, desconto no Pix e o WhatsApp de ponta a ponta; 4) só então mesclar em `main`.

## Correções e SEO (branch `dev/correcoes-galeria-preview`)
- **Galeria:** cada foto aparece uma vez (chave = id da mídia); foto de uma cor seleciona a cor, foto geral só troca a imagem.
- **Editor visual:** a pré-visualização era bloqueada pela CSP do painel (`frame-src` sem `'self'`). Agora o `admin.html` tem CSP própria que só permite emoldurar a própria origem; o painel continua sem poder ser emoldurado (`frame-ancestors 'none'`, `X-Frame-Options: DENY`).
- **SEO dinâmico:** páginas `/produtos/<id>`, `/categorias/<id>`, `/marcas/<marca>`, `sitemap.xml` e `robots.txt`. A indexação só liga com `SITE_URL=https://<domínio comercial>`. Tudo em **[SEO.md](SEO.md)** (domínio, Search Console, preços no Google).
- **Testes de navegador:** `tests/browser/gallery.py`, `editor.py`, `seo.py`, `seo_admin.py` (servidor de simulação, que agora aplica os mesmos cabeçalhos de segurança do `next.config.mjs`).

## Autonomia e multimídia (branch `dev/autonomia-multimidia`)
- **Produtos:** menu de três pontos na lista (editar, duplicar, ocultar/tornar visível, arquivar, restaurar, excluir) e filtros “Ocultos” e “Arquivados”. Arquivar é o caminho para quem parou de vender; excluir só funciona para arquivados sem dependências e exige digitar EXCLUIR. Migration `20261203120000_produtos_arquivados` só adiciona a coluna `Product.archivedAt` (vazia).
- **Vídeos:** título opcional; links do YouTube (comum, youtu.be, Shorts, ao vivo, embed) e Vimeo validados por domínio; o player só carrega no clique; “Assistir no YouTube/Vimeo” para vídeos que não permitem incorporação. CSP: só `img-src https://i.ytimg.com` foi acrescentado (miniaturas).
- **Carrossel de fotos e vídeos:** o componente “Galeria” virou “Carrossel de fotos e vídeos” (galerias antigas continuam iguais).
- **Topo da loja:** Meu site › Carrossel do topo (Conteúdo, Aparência, Agendamento). Sem slides, o topo continua mostrando os produtos em destaque.
- Teste de navegador: `tests/browser/multimidia.py` (reinicie o servidor de simulação antes, ele guarda estado em memória).
