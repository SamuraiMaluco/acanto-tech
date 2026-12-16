import {NextRequest,NextResponse} from 'next/server';
import {auth} from '../../../lib/auth';
import {db} from '../../../lib/db';
import {categorySchema,productSchema,decode,publicProduct,parseExtra} from '../../../lib/catalog';
import {loadCommerce,publicOffers,publicSettings,resolveShelf,buildPurchase,loadSettings} from '../../../lib/commerce';
import {appOrigin} from '../../../lib/origin';
import {commerceAdmin} from '../../../lib/commerce-admin';
import {upload,uploadVideo,readMedia,storeImage,mediaEtag,imageCache,VIDEO_MAX} from '../../../lib/storage';
import {cleanName} from '../../../lib/media-meta';
import {versionMediaUrls} from '../../../lib/media-urls';
import {themesSchema,activeThemeIdentity} from '../../../lib/site-schema';
import {THEMES_KEY} from '../../../lib/site-routes';
// Campanha de tema ativa agora troca a identidade publicada só enquanto durar (sem gravar nada: no fim, volta sozinha).
async function loadThemes(){try{const r=await db.siteSetting.findUnique({where:{key:THEMES_KEY}});return r?themesSchema.parse(JSON.parse(r.value)):null}catch{return null}}
function withCampaignTheme(t:any,settings:any){const id=activeThemeIdentity(t);return id?{...settings,identity:id,identityCampaign:true}:settings}
import {publicPromotions} from '../../../lib/site';
import {siteRoute} from '../../../lib/site-routes';
import {activeBlocks,blockSchema,offerPrice} from '../../../lib/content';
import {authenticator} from 'otplib';
import {createHash} from 'node:crypto';
import {isTrustedOrigin} from '../../../lib/origin';
import {productTitle,productDescription,storeInfo,siteOrigin,indexing,requestHost} from '../../../lib/seo';
import {forgetRemoved} from '../../../lib/product-lifecycle';
import {forgetRemovedCategory} from '../../../lib/category-lifecycle';
import {mediaRoute} from '../../../lib/media-tools';
import {cutoutMap,cutoutsOf} from '../../../lib/product-photos';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=(status:number,message:string)=>json({error:message},status);
const uuid=/^[a-f0-9-]{36}$/;
const allowed=(s:any)=>Boolean(s?.user.emailVerified&&process.env.ADMIN_EMAIL&&s.user.email.toLowerCase()===process.env.ADMIN_EMAIL.toLowerCase());
async function rate(key:string,max:number,seconds=60){if(Math.random()<0.02)await db.rateBucket.deleteMany({where:{expiresAt:{lt:new Date()}}}).catch(()=>{});const now=Date.now(),slot=Math.floor(now/(seconds*1000)),id=createHash('sha256').update(key+':'+slot).digest('hex');const b=await db.rateBucket.upsert({where:{id},create:{id,count:1,expiresAt:new Date((slot+1)*seconds*1000)},update:{count:{increment:1}}});return b.count<=max}
async function admin(s:any){if(!allowed(s))return false;const grant=await db.adminGrant.findUnique({where:{sessionId:s.session.id}});return !!grant&&grant.expiresAt>new Date()}
async function audit(actor:string,action:string,resource:string){await db.audit.create({data:{actor,action,resource}})}
async function handle(req:NextRequest,context:{params:Promise<{path:string[]}>}){
 const p=(await context.params).path.join('/'),method=req.method;
 try{
  if(method!=='GET'){
   if(!isTrustedOrigin(req.headers.get('origin')))return fail(403,'Origem inválida');
   if(Number(req.headers.get('content-length')||0)>(p==='admin/upload-video'?VIDEO_MAX+1024*1024:9*1024*1024))return fail(413,'Arquivo muito grande');
  }
  if(p==='catalog'&&method==='GET'){
   const c=await loadCommerce(),blocks=await activeBlocks(),show=c.show,cuts=await cutoutMap(c.products);
   // price = preço base com desconto de blocos antigos; basePrice = preço normal. Produto com preço privado (geral ou dele) sai sem nenhum valor.
   const products=c.products.map(x=>{const pub=publicProduct({...x,priceCents:offerPrice(x.priceCents,x.id,blocks)},show);return {...pub,cutouts:cutoutsOf(x,cuts),seoTitle:productTitle(decode(x),storeInfo().name).title,originalPrice:pub.priceHidden?0:x.priceCents/100,basePrice:pub.priceHidden?0:x.priceCents/100};});
   const priced=new Set(products.filter(x=>!x.priceHidden).map(x=>x.id)),pubList=products.map(x=>({id:x.id,cat:x.cat,brand:x.brand,cond:x.cond,available:x.available,publishedAt:x.publishedAt}));
   // Prateleiras chegam com a lista final de produtos; a configuração do desconto não sai (as ofertas já trazem o resultado).
   const sections=(c.sections as any[]).map(s=>({...s,components:s.components.map((k:any)=>k.type!=='products'?k:{id:k.id,type:k.type,span:k.span,align:k.align,animation:k.animation,visibility:k.visibility,startsAt:k.startsAt,endsAt:k.endsAt,title:k.title,subtitle:k.subtitle,layout:k.layout,priceDisplay:k.priceDisplay,photoBg:k.photoBg??null,photo:k.photo??null,productIds:resolveShelf(k,pubList,c.cats).filter(id=>!k.hidden.includes(id)),offerId:k.discount?.enabled?'prateleira-'+s.id+'-'+k.id:''})}));
   const promotions=publicPromotions(c.promos as any,show).map((pr:any)=>({...pr,items:pr.items.map((i:any)=>priced.has(i.productId)||i.mode==='percent'?i:{...i,value:0})}));
   return json(await versionMediaUrls({categories:c.cats,serverTime:Date.now(),blocks:blocks.map(b=>({...b,discounts:{}})),sections,promotions,offers:publicOffers(c.offers,priced),products,showPrices:show,settings:withCampaignTheme(await loadThemes(),publicSettings(c.settings,show,{products:new Set(products.map((x:any)=>x.id)),sections:new Set(sections.map((x:any)=>x.id)),promotions:new Set(promotions.map((x:any)=>x.id)),cats:new Set(c.cats.map((x:any)=>x.id)),brands:new Set(products.map((x:any)=>String(x.brand||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')).filter(Boolean))}))}));
  }
  if(p.startsWith('media/')&&method==='GET'){
   const id=p.split('/')[1];if(!uuid.test(id))return fail(404,'Mídia não encontrada');
   // ETag = conteúdo + revisão: depois de "Substituir imagem tratada" o navegador revalida e pega a nova
   // (o endereço é o mesmo); sem mudança, responde 304 sem ler o R2.
   // ?v=<revisão> vem do catálogo público (lib/media-urls): o arquivo de cada revisão é imutável.
   const v=new URL(req.url).searchParams.get('v');
   const inm=req.headers.get('if-none-match'),tag=inm?await mediaEtag(id):null;
   if(tag&&inm===tag){const rev=Number(tag.slice(tag.lastIndexOf('-')+1,-1))||0;return new NextResponse(null,{status:304,headers:{ETag:tag,'Cache-Control':imageCache(rev,v)}});}
   const m=await readMedia(id,req.headers.get('range'));if(!m)return fail(404,'Mídia não encontrada');
   const headers:Record<string,string>={'Content-Type':m.mime,'Cache-Control':m.video?'public, max-age=86400':imageCache(m.rev,v),'X-Content-Type-Options':'nosniff','Content-Length':String(m.body.length)};
   if(m.etag)headers.ETag=m.etag;
   if(m.video){headers['Accept-Ranges']='bytes';if(m.partial&&m.contentRange)headers['Content-Range']=m.contentRange;}
   return new NextResponse(new Uint8Array(m.body),{status:m.partial?206:200,headers});
  }
  const s=await auth.api.getSession({headers:req.headers});
  if(p==='me'&&method==='GET')return json({user:s?{name:s.user.name,email:s.user.email}:null,admin:allowed(s),unlocked:await admin(s),google:!!(process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET)});
  // Pré-venda aberta a visitantes: sem conta, sem formulário e sem dado pessoal na mensagem. Tudo revalidado aqui
  // (produto publicado, variante, disponibilidade, preço público, oferta vigente). Não registra venda nem envio:
  // só devolve o texto e o link do WhatsApp. Limite por conta, ou por IP para quem não entrou.
  if(p==='purchase'&&method==='POST'){
   const ip=(req.headers.get('x-forwarded-for')||'').split(',')[0].trim()||req.headers.get('x-real-ip')||'sem-ip';
   if(!await rate(s?'purchase:user:'+s.user.id:'purchase:ip:'+ip,30))return fail(429,'Muitas solicitações seguidas. Aguarde um minuto.');
   const b=await req.json();if(typeof b.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(b.id))return fail(400,'Seleção inválida');
   const [c,blocksNow,product]=await Promise.all([loadCommerce(),activeBlocks(),db.product.findUnique({where:{id:b.id}})]);
   const legacy=product?offerPrice(product.priceCents,product.id,blocksNow):undefined;
   const seen=b.seen&&typeof b.seen==='object'?{total:typeof b.seen.total==='number'?b.seen.total:null,offer:typeof b.seen.offer==='string'?b.seen.offer:null}:undefined;
   // Preço, oferta, variante e disponibilidade revalidados agora, no servidor (podem ter mudado enquanto o cliente entrava).
   const r=buildPurchase({id:b.id,color:b.color,opts:b.opts,qty:b.qty===undefined?1:b.qty,payment:typeof b.payment==='string'?b.payment:'',seen},{product,others:c.products,settings:c.settings,show:c.show,offers:c.offers,legacy:product&&legacy!==undefined&&legacy<product.priceCents?legacy:undefined,catName:c.cats.find(x=>x.id===product?.cat)?.name||'',origin:siteOrigin()});
   if(!r.ok){const {ok:_o,status,...rest}=r;return json(rest,status);}
   const phone=(process.env.STORE_WHATSAPP||'5521991685763').replace(/\D/g,'');const text=r.lines.join('\n');
   return json({url:`https://wa.me/${phone}?text=${encodeURIComponent(text)}`,message:text,total:r.total,offer:r.offer});
  }
  if(!s)return fail(401,'Entre para continuar');
  if(!await rate('user:'+s.user.id,100))return fail(429,'Muitas solicitações');
  if(p==='favorites'){
   // Favoritos da conta: só ids públicos de produto, para sincronizar entre aparelhos.
   if(method==='GET')return json({ids:(await db.favorite.findMany({where:{userId:s.user.id},orderBy:{createdAt:'desc'},take:200})).map((f:any)=>f.productId)});
   if(method==='POST'){const b=await req.json(),ok=(a:unknown)=>Array.isArray(a)&&a.length<=200&&a.every(x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/.test(x));const add=b.add??[],remove=b.remove??[];if(!ok(add)||!ok(remove))return fail(400,'Lista inválida');
    if(remove.length)await db.favorite.deleteMany({where:{userId:s.user.id,productId:{in:remove}}});
    const have=new Set((await db.favorite.findMany({where:{userId:s.user.id}})).map((f:any)=>f.productId));const exist=new Set((await db.product.findMany({where:{id:{in:add}},select:{id:true}})).map((x:any)=>x.id));
    for(const id of add){if(have.size>=200)break;if(!have.has(id)&&exist.has(id)){await db.favorite.create({data:{userId:s.user.id,productId:id}});have.add(id);}}
    return json({ids:[...have]});}
  }
  if(p==='admin/unlock'&&method==='POST'){
   if(!allowed(s))return fail(403,'Acesso negado');if(!await rate('otp:'+s.user.id,5,300))return fail(429,'Aguarde cinco minutos');
   const {code}=await req.json(),secret=process.env.ADMIN_TOTP_SECRET;if(!secret||typeof code!=='string'||!/^\d{6}$/.test(code)||!authenticator.check(code,secret))return fail(403,'Código inválido');
   const step=Math.floor(Date.now()/30000);await db.$transaction(async tx=>{const last=await tx.adminOtp.findUnique({where:{userId:s.user.id}});if(last&&last.step>=step)throw new Error('Código já usado');await tx.adminOtp.upsert({where:{userId:s.user.id},create:{userId:s.user.id,step},update:{step}});await tx.adminGrant.upsert({where:{sessionId:s.session.id},create:{sessionId:s.session.id,expiresAt:new Date(Date.now()+2*3600000)},update:{expiresAt:new Date(Date.now()+2*3600000)}})});await audit(s.user.id,'admin.unlock','session');return json({ok:true});
  }
  if(!p.startsWith('admin/')||!await admin(s))return fail(403,'Acesso administrativo negado');
  if(p==='admin/content'&&method==='GET')return json((await db.contentBlock.findMany()).map(r=>JSON.parse(r.payload)));
  if(p==='admin/content'&&method==='POST'){const b=blockSchema.parse(await req.json());if(b.image&&!await db.media.findUnique({where:{id:b.image.split('/').pop()!}}))return fail(400,'Imagem inexistente');const products=await db.product.findMany({where:{id:{in:b.productIds}}});if(products.length!==new Set(b.productIds).size||Object.keys(b.discounts).some(id=>!products.some(p=>p.id===id&&b.discounts[id]<=p.priceCents)))return fail(400,'Produtos ou descontos inválidos');const data={payload:JSON.stringify(b),published:b.published};await db.contentBlock.upsert({where:{id:b.id},create:{id:b.id,...data},update:data});await audit(s.user.id,b.published?'content.publish':'content.draft',b.id);return json({ok:true});}
  if(p==='admin/content/delete'&&method==='POST'){const {id}=await req.json();if(typeof id!=='string'||!/^[a-z0-9-]{1,80}$/.test(id))return fail(400,'ID inválido');const old=await db.contentBlock.findUnique({where:{id}});if(!old)return fail(404,'Conteúdo não encontrado');await db.contentBlock.delete({where:{id}});await audit(s.user.id,'content.delete',id);return json({ok:true,deleted:JSON.parse(old.payload)});}
  {const r=await siteRoute(p,method,req,s.user.id,json,fail,(a,res)=>audit(s.user.id,a,res));if(r)return r as any;}
  {const r=await commerceAdmin(p,method,req,json,fail,(a,res)=>audit(s.user.id,a,res),s.user.id);if(r)return r as any;}
  {const r=await mediaRoute(p,method,req,json,fail,(a,res)=>audit(s.user.id,a,res),{limit:()=>rate('cutout:'+s.user.id,30),batchLimit:()=>rate('refine:'+s.user.id,90)});if(r)return r as any;}
  if(p==='admin/upload-video'&&method==='POST'){if(!await rate('upload:'+s.user.id,20))return fail(429,'Muitos envios seguidos. Aguarde um minuto.');const form=await req.formData(),file=form.get('file');if(!(file instanceof File)||file.size<1||file.size>VIDEO_MAX)return fail(400,'Vídeo MP4 ou WebM de até 60 MB');const r=await uploadVideo(Buffer.from(await file.arrayBuffer()),cleanName(file.name));if(!r.reused)await audit(s.user.id,'media.upload-video',r.url);return json({url:r.url,kind:'video',reused:r.reused});}
  if(p==='admin/audit'&&method==='GET')return json((await db.audit.findMany({orderBy:{createdAt:'desc'},take:100})).map((a:any)=>({action:a.action,resource:a.resource,createdAt:a.createdAt})));
  if(p==='admin/catalog' &&method==='GET')return json({categories:await db.category.findMany(),products:(await db.product.findMany({orderBy:{position:'asc'}})).map(decode)});
  if(p==='admin/categories'&&method==='POST'){const b=categorySchema.parse(await req.json());if(b.parentId){const parent=await db.category.findUnique({where:{id:b.parentId}});if(!parent||parent.parentId)return fail(400,'Escolha uma categoria principal como "dentro de"');}const isNew=!await db.category.findUnique({where:{id:b.id}});await db.category.upsert({where:{id:b.id},create:b,update:{name:b.name,type:b.type,short:b.short,parentId:b.parentId,position:b.position}});if(isNew)await forgetRemovedCategory(b.id);await audit(s.user.id,'category.save',b.id);return json({ok:true});}
  if(p==='admin/products'&&method==='POST'){
   const b=productSchema.parse(await req.json());for(const color of b.colors){if(color[2]&&!await db.media.findUnique({where:{id:color[2].split('/').pop()!}}))return fail(400,'Foto inexistente')}
   for(const m of b.gallery){if(!await db.media.findUnique({where:{id:m.split('/').pop()!}}))return fail(400,'Foto inexistente')}
   if(!await db.category.findUnique({where:{id:b.cat}}))return fail(400,'Categoria inexistente');
   const st=await loadSettings(),d=b.extra.discount;
   if(d?.enabled&&d.condition&&d.condition!=='custom'&&!st.payments.some(x=>x.id===d.condition))return fail(400,'A condição do desconto usa uma forma de pagamento que a loja não oferece');
   if(b.extra.terms.some(t=>!st.terms.some(x=>x.id===t)))return fail(400,'Condição comercial desconhecida');
   if(b.sku){const dup=await db.product.findFirst({where:{sku:b.sku}});if(dup&&dup.id!==b.id)return fail(400,'Este código (SKU) já é usado por outro produto');}
   const old=await db.product.findUnique({where:{id:b.id}});
   const {id,colors,options,specs,gallery,extra,...rest}=b;const data={...rest,colors:JSON.stringify(colors),options:JSON.stringify(options),specs:JSON.stringify(specs),gallery:JSON.stringify(gallery),extra:JSON.stringify(extra),publishedAt:b.published?(old?.publishedAt??new Date()):(old?.publishedAt??null)};
   await db.product.upsert({where:{id},create:{id,...data},update:data});if(!old)await forgetRemoved(id);
   const prevD=old?parseExtra(old.extra).discount:null;if(JSON.stringify(prevD)!==JSON.stringify(d))await audit(s.user.id,d?.enabled?'product.discount':'product.discount-off',id);
   await audit(s.user.id,b.published?'product.publish':'product.draft',id);return json({ok:true});
  }
  if(p==='admin/products/quick'&&method==='POST'){
   // Atualização rápida de preço e disponibilidade (tela "Preços e estoque").
   const b=await req.json();if(!Array.isArray(b.items)||b.items.length<1||b.items.length>500)return fail(400,'Nada para salvar');
   for(const it of b.items){if(typeof it.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(it.id)||(it.priceCents!==undefined&&(!Number.isInteger(it.priceCents)||it.priceCents<0||it.priceCents>100000000))||(it.available!==undefined&&typeof it.available!=='boolean'))return fail(400,'Valor inválido em um dos produtos');}
   const found=await db.product.findMany({where:{id:{in:b.items.map((i:any)=>i.id)}},select:{id:true}});if(found.length!==new Set(b.items.map((i:any)=>i.id)).size)return fail(404,'Um dos produtos não existe mais. Atualize a página.');
   await db.$transaction(b.items.map((it:any)=>db.product.update({where:{id:it.id},data:{...(it.priceCents!==undefined?{priceCents:it.priceCents}:{}),...(it.available!==undefined?{available:it.available}:{})}})));
   await audit(s.user.id,'product.quick',String(b.items.length));return json({ok:true,count:b.items.length});
  }
  if(p==='admin/archive'&&method==='POST'){const {id}=await req.json();if(typeof id!=='string')return fail(400,'ID inválido');if(!/^[a-z0-9-]{1,80}$/.test(id))return fail(400,'ID inválido');await db.product.update({where:{id},data:{published:false}});await audit(s.user.id,'product.archive',id);return json({ok:true});}
  if(p==='admin/upload'&&method==='POST'){if(!await rate('upload:'+s.user.id,20))return fail(429,'Muitos uploads');const form=await req.formData(),file=form.get('file');if(!(file instanceof File)||file.size<1||file.size>8*1024*1024)return fail(400,'Imagem de até 8 MB');// "source": versão recortada de uma foto da biblioteca, feita fora (fica ligada à original para poder trocar nos produtos).
   const src=form.get('source');let sourceId:string|undefined;if(typeof src==='string'&&src){if(!/^\/api\/media\/[a-f0-9-]{36}$/.test(src))return fail(400,'Foto original inválida');const o=await db.media.findUnique({where:{id:src.split('/').pop()!}});if(!o||o.kind!=='image')return fail(404,'Foto original não encontrada');sourceId=o.sourceId||o.id;}
   const buf=Buffer.from(await file.arrayBuffer());const name=cleanName(file.name);const r=sourceId?await storeImage(buf,{sourceId,edit:JSON.stringify({tool:'import'}),name}):await upload(buf,name);if(!r.reused)await audit(s.user.id,'media.upload',r.url);return json({url:r.url,reused:r.reused,source:sourceId?'/api/media/'+sourceId:null});}
  return fail(404,'Rota não encontrada');
 }catch(e:any){if(e instanceof Error&&e.name==='ZodError'){const i=(e as any).issues?.[0];const custom=i&&i.code==='custom'&&i.message;return json({error:custom||'Dados inválidos; confira os campos',field:i?.path?.join('.')||''},400);}
  if(e instanceof Error&&e.name==='StorageError')return fail(502,e.message);
  if(e instanceof Error&&e.message&&/^(Imagem inválida|Vídeo de até|Envie um vídeo|Storage não configurado)/.test(e.message))return fail(400,e.message==='Storage não configurado'?'Armazenamento de mídias (R2) não configurado no servidor.':e.message);console.error('API error',p,e instanceof Error?e.name:'unknown');return fail(400,'Não foi possível concluir a operação');}
}
export const GET=handle;export const POST=handle;
