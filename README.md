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
`tests/mock-server.cjs` serve `public/` e imita as rotas públicas (e, opcionalmente, as administrativas em memória) para testes com Playwright:

```powershell
$env:MOCK_CATALOG="full"; $env:PORT="4310"; node tests/mock-server.cjs   # catálogo de exemplo
$env:MOCK_CATALOG="empty"; node tests/mock-server.cjs                     # catálogo vazio
$env:MOCK_PRICES="true"; node tests/mock-server.cjs                       # preços visíveis + promoção
$env:MOCK_ADMIN="true"; node tests/mock-server.cjs                        # painel com dados em memória
```
Não usar em produção.
