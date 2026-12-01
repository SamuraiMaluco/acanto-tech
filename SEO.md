# SEO da Acanto Tech

Manutenção e configuração externa do SEO dinâmico. Nada aqui exige que o dono entenda SEO:
cada produto publicado ganha página, título, descrição, dados estruturados e entrada no sitemap sozinho.

## 1. O que existe

| Endereço | O que é | Indexável |
|---|---|---|
| `/` | Página inicial (título e descrição do "Topo da loja", links para todos os produtos, categorias e marcas) | Sim |
| `/produtos/<id>` | Página do produto. O `<id>` é o endereço criado no cadastro (ex.: `iphone-15`); não muda depois de criado | Sim, se publicado |
| `/categorias/<id>` | Categoria com produtos publicados (inclui subcategorias) | Sim, se tiver produto |
| `/marcas/<marca>` | Marca com produtos publicados (ex.: `/marcas/samsung`) | Sim, se tiver produto |
| `/trocas.html`, `/privacidade.html` | Páginas institucionais | Sim |
| `/sitemap.xml`, `/robots.txt` | Gerados na hora (`app/sitemap.ts`, `app/robots.ts`) | — |
| `/admin.html`, `/preview.html`, `/reset.html`, `/api/*` | Painel, pré-visualização, senha, APIs | Não (`noindex` + `Disallow`; o acesso continua protegido por login, TOTP e autorização) |

Endereços antigos continuam funcionando: `/index.html` responde 308 para `/`, e links com `#p-<id>` abrem o produto e passam para `/produtos/<id>`.
Filtros da vitrine (`#explorar?…`) ficam no `#`, que não vira página indexável: não há milhares de URLs de filtro.

**Como as páginas são montadas.** O servidor usa o mesmo `public/index.html` da loja como molde (`lib/seo-pages.ts`) e preenche:
título, descrição, canônica, Open Graph, JSON-LD e o conteúdo essencial (H1, trilha, ficha, opções, links relacionados).
O JavaScript da loja assume a página como sempre fez. Não existe uma segunda interface: o conteúdo do servidor usa as mesmas
classes da página interativa e é trocado por ela sem salto de layout (CLS medido 0 nas páginas de produto e categoria).

## 2. Geração automática (determinística, sem IA)

Fonte: `lib/seo.ts`. Só usa dados cadastrados e públicos.

- **Título:** marca (quando o nome não a traz) + nome + condição + configuração única, se houver, `| Acanto Tech`. Ex.: `Apple iPhone 15 Seminovo | Acanto Tech`, `Lenovo IdeaPad 5 Lacrado 16 GB | Acanto Tech`. Até 70 caracteres.
- **Descrição:** categoria/nome, primeira opção (ex.: "Armazenamento: 128 GB ou 256 GB"), cores, até duas especificações curtas, e sempre a frase final de disponibilidade e atendimento pelo WhatsApp. Até 160 caracteres. **Nunca inclui preço** (evita preço desatualizado ou privado em resultados).
- **Categorias e marcas:** `Notebooks | Acanto Tech`, `Produtos Samsung | Acanto Tech`, descrição com quantidade, marcas/categorias e condições reais.
- **Palavras-chave:** distribuídas naturalmente no título, H1, trilha, ficha, links e textos alternativos. Não há `meta keywords`, bloco de palavras-chave nem texto escondido.
- **Texto alternativo das fotos:** "iPhone 15 na cor Preto" (foto de uma cor) ou "iPhone 15, foto 2 de 5" (foto geral). A loja não sabe o ângulo de cada foto, então não o inventa.

### Personalização opcional ("Visibilidade no Google")
No cadastro do produto, passo **Revisar e publicar**, há a área recolhida **Visibilidade no Google** com prévia ilustrativa,
título e descrição opcionais e **Voltar ao automático**. Ficam em `Product.extra.seo` (JSON já existente; sem migration).
Duplicar um produto zera essa personalização. A prévia avisa que o Google pode mostrar outro texto e que ela não confirma indexação.

## 3. Dados estruturados (JSON-LD)

| Página | Tipos |
|---|---|
| Inicial | `Organization` (nome, Instagram, WhatsApp, CNPJ, cidade de `public/js/config.js`), `WebSite` |
| Produto | `Organization`, `BreadcrumbList`, `Product` (nome, marca, modelo, categoria, condição, fotos, especificações, `Offer`/`AggregateOffer` quando permitido) |
| Categoria/marca | `Organization`, `BreadcrumbList`, `CollectionPage` |

O que **não** é publicado, de propósito:
- **SKU:** é o "Código interno" do painel, descrito como "não aparece na loja".
- **GTIN/MPN:** não são cadastrados.
- **Avaliações e estrelas:** a loja não tem avaliações reais.
- **Endereço de rua:** `config.js` não tem endereço; só a cidade.
- **`LocalBusiness`:** atendimento presencial não confirmado.
- **Frete e política de devolução estruturados:** a loja não tem checkout, então os dados são de página informativa de produto, não de *merchant listing*.

**ProductGroup:** não usado. As variantes (cor, armazenamento) não têm endereço próprio. Os preços de configurações diferentes viram `AggregateOffer` (menor e maior preço), que é válido para resultados de produto. Se no futuro cada variante ganhar URL própria, dá para migrar para `ProductGroup` + `hasVariant`.

## 4. Preços e privacidade

O preço só entra no JSON-LD quando **todas** as condições valem:
1. Os preços da loja estão públicos e o produto não está como "consultar preço".
2. O produto tem preço.
3. O **"Texto ao lado do preço"** (Preços e estoque › Como os preços aparecem) está **vazio**.

Com "no Pix" nesse campo, o preço base só vale no Pix e não pode ser anunciado como preço geral. Para mostrar preço no Google, a configuração honesta é esta: preço base válido para qualquer forma de pagamento, texto vazio e o desconto do Pix cadastrado como desconto condicionado ao Pix. Esse desconto aparece na loja como "R$ X no Pix", mas não entra no JSON-LD.

O cálculo usa o motor central (`finalPrice`) sem forma de pagamento, então:
- **Descontos condicionados:** nunca entram.
- **Ofertas:** só as ativas e sem condição; a oferta vencedora com data de fim vira `priceValidUntil`.
- **Configurações esgotadas:** ficam fora.

Com preço privado, nenhum valor sai no HTML, nas metas, no Open Graph, no JSON-LD, no sitemap nem na API (tem teste para isso em `tests/seo.test.mts`). Não se usa preço zero nem valor fictício.

## 5. Domínio, indexação e Railway

A indexação **só liga** quando a variável `SITE_URL` existe com `https` e a página é pedida nesse mesmo domínio:
- **Sem `SITE_URL`** (homologação, Railway, localhost): `robots.txt` com `Disallow: /`, `noindex` em todas as páginas e canônicas no domínio atual. A loja funciona normalmente.
- **Com `SITE_URL=https://acantotech.com`:** `robots.txt` libera as páginas públicas e aponta o sitemap. Canônicas, sitemap, Open Graph e links do WhatsApp usam `https://acantotech.com`. Pedidos ao domínio `*.up.railway.app` para `/`, `/produtos`, `/categorias` e `/marcas` recebem 308 para o domínio comercial. `/api`, `/admin` e demais caminhos não são redirecionados.

Não foi possível confirmar daqui que `acantotech.com` já aponta para o Railway: o domínio não respondeu às consultas feitas deste ambiente. Confirme antes de definir `SITE_URL`.

### Passo a passo para ligar o domínio (feito pelo dono, nesta ordem)
1. **Railway** › serviço › *Settings* › *Networking* › *Custom Domain*: adicione `acantotech.com` (e `www.acantotech.com`, se quiser). Crie no DNS os registros que o Railway mostrar e espere o certificado HTTPS ficar ativo.
2. Abra `https://acantotech.com` e confira que a loja carrega.
3. **Variáveis no Railway**:
   - `BETTER_AUTH_URL=https://acantotech.com`
   - `TRUSTED_ORIGINS=https://<seu-app>.up.railway.app` (mantém o domínio técnico aceito)
   - `SITE_URL=https://acantotech.com`
4. **Google Cloud Console** › Credenciais › cliente OAuth: adicione a URI de redirecionamento `https://acantotech.com/api/auth/callback/google` e a origem `https://acantotech.com`. Mantenha a do Railway até confirmar o login no domínio novo.
5. Faça um novo deploy e teste: login com Google, código TOTP do painel, editor visual, e um pedido de pré-venda pelo WhatsApp (o link deve vir com `acantotech.com/produtos/...`).
6. Quem estava logado no domínio do Railway precisa entrar de novo no domínio novo, porque os cookies são por domínio. Isso é esperado.

Para **desligar** a indexação (ex.: manutenção longa), basta remover `SITE_URL`.

## 6. Google Search Console (feito pelo dono, com a conta Google da loja)
1. Acesse https://search.google.com/search-console e escolha **Adicionar propriedade › Domínio**, digitando `acantotech.com`.
2. O Google mostra um registro **TXT** (`google-site-verification=…`). Crie esse TXT na raiz do domínio no painel do provedor de DNS. Pode levar de minutos a algumas horas para valer; depois clique em **Verificar**.
3. Em **Sitemaps**, envie `https://acantotech.com/sitemap.xml`.
4. **Inspeção de URL**: cole o endereço de um produto (ex.: `https://acantotech.com/produtos/iphone-15`) para ver como o Google lê a página e use **Solicitar indexação** nas páginas mais importantes. Não há garantia de prazo nem de posição.
5. **Páginas** (relatório de indexação): acompanhe "por que as páginas não estão indexadas" (rastreada, mas não indexada; duplicada; bloqueada).
6. **Desempenho**: impressões, cliques, CTR e consultas de pesquisa.
7. **Melhorias / Snippets de produto e Navegação estrutural**: erros e avisos dos dados estruturados. Sem preço no JSON-LD (veja a seção 4), o Google aponta a ausência de `offers`. Isso é esperado e não impede a indexação da página.
8. **Configurações › Estatísticas de rastreamento**: erros de servidor, tempo de resposta e problemas de `robots.txt`.

A API de indexação do Google não é usada (ela serve a vagas e transmissões ao vivo, não a produtos).

**Google Business Profile:** se a loja tiver ponto de atendimento ao público ou área de entrega e quiser aparecer no Maps, o perfil é criado em https://business.google.com pelo dono. Nada no site precisa mudar. Se um dia houver endereço público, preencha `address` e `hours` em `public/js/config.js`; o `Organization` passa a usá-los.

## 7. Validação
- **Automático:** `npm test` (incluindo `tests/seo.test.mts`) e os testes de navegador em `tests/browser/` (`seo.py`, `seo_admin.py`), que rodam contra o servidor de simulação.
- **Depois de publicar no domínio:**
  - https://search.google.com/test/rich-results
  - https://validator.schema.org
  - PageSpeed Insights (Lighthouse) em `https://acantotech.com/` e numa página de produto
  - `curl -I https://acantotech.com/produtos/<id>` para conferir `200`, sem `X-Robots-Tag`
  - `https://acantotech.com/robots.txt` e `/sitemap.xml`
- Passar nesses validadores mostra que os dados estão corretos. **Não** significa que a página já está indexada; isso só o Search Console mostra.
