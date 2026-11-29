import {NextRequest,NextResponse} from 'next/server';
import {auth} from '../../../lib/auth';
import {db} from '../../../lib/db';
import {categorySchema,productSchema,decode,publicProduct} from '../../../lib/catalog';
import {upload,uploadVideo,readMedia,VIDEO_MAX} from '../../../lib/storage';
import {publicSections,activePromotions,pricingPromos,publicPromotions} from '../../../lib/site';
import {siteRoute} from '../../../lib/site-routes';
import {finalPrice} from '../../../lib/pricing';
import {activeBlocks,blockSchema,offerPrice} from '../../../lib/content';
import {authenticator} from 'otplib';
import {createHash} from 'node:crypto';
import {isTrustedOrigin} from '../../../lib/origin';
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
   const [categories,products]=await Promise.all([db.category.findMany(),db.product.findMany({where:{published:true},orderBy:[{position:'asc'},{id:'asc'}]})]);
   const [blocks,sections,promos]=await Promise.all([activeBlocks(),publicSections(),activePromotions()]);const show=process.env.SHOW_PRICES==='true';
   // price = preço base com desconto de blocos antigos; basePrice = preço normal; promoções ativas seguem à parte e o navegador aplica as mesmas regras do servidor.
   return json({categories,serverTime:Date.now(),blocks:blocks.map(b=>({...b,discounts:{}})),sections,promotions:publicPromotions(promos,show),products:products.map(x=>({...publicProduct({...x,priceCents:offerPrice(x.priceCents,x.id,blocks)},show),originalPrice:show?x.priceCents/100:0,basePrice:show?x.priceCents/100:0})),showPrices:show});
  }
  if(p.startsWith('media/')&&method==='GET'){
   const id=p.split('/')[1];if(!uuid.test(id))return fail(404,'Mídia não encontrada');
   const m=await readMedia(id,req.headers.get('range'));if(!m)return fail(404,'Mídia não encontrada');
   const headers:Record<string,string>={'Content-Type':m.mime,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff','Content-Length':String(m.body.length)};
   if(m.video){headers['Accept-Ranges']='bytes';if(m.partial&&m.contentRange)headers['Content-Range']=m.contentRange;}
   return new NextResponse(new Uint8Array(m.body),{status:m.partial?206:200,headers});
  }
  const s=await auth.api.getSession({headers:req.headers});
  if(p==='me'&&method==='GET')return json({user:s?{name:s.user.name,email:s.user.email}:null,admin:allowed(s),unlocked:await admin(s),google:!!(process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET)});
  if(!s)return fail(401,'Entre para continuar');
  if(!await rate('user:'+s.user.id,100))return fail(429,'Muitas solicitações');
  if(p==='purchase'&&method==='POST'){
   const b=await req.json();const product=typeof b.id==='string'?await db.product.findUnique({where:{id:b.id}}):null;
   if(!product?.published||!product.available)return fail(404,'Produto indisponível');
   const v=decode(product);if(!Number.isInteger(b.color)||!v.colors[b.color]||!Array.isArray(b.opts)||b.opts.length>v.options.length)return fail(400,'Seleção inválida');
   const choices=v.options.map((o:any,i:number)=>{const n=b.opts[i]??0;if(!Number.isInteger(n)||!o.values[n])throw new Error('Seleção inválida');return o.values[n]});
   const lines=[`Olá! Vim pelo site da Acanto Tech. Tenho interesse em ${v.name} (${v.cond}).`,`Cor: ${v.colors[b.color][0]}`,...v.options.map((o:any,i:number)=>`${o.label}: ${choices[i][0]}`)];
   // Preço e promoção revalidados agora, no servidor (a oferta pode ter mudado enquanto o cliente entrava).
   const [blocksNow,promosNow]=await Promise.all([activeBlocks(),activePromotions()]);const legacy=offerPrice(v.priceCents,v.id,blocksNow);
   const price=finalPrice(v,b.opts.map((n:number)=>n??0),pricingPromos(promosNow),legacy<v.priceCents?legacy:undefined);
   if(process.env.SHOW_PRICES==='true'){lines.push(`Preço Pix: R$ ${(price.total/100).toFixed(2).replace('.',',')}`);if(price.promo)lines.push(`Promoção: ${price.promo.name}`);}
   else if(price.promo)lines.push(`Vi a promoção: ${price.promo.name}`);
   lines.push('Ainda está disponível?');const phone=(process.env.STORE_WHATSAPP||'5521991685763').replace(/\D/g,'');return json({url:`https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`});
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
  if(p==='admin/media'&&method==='GET')return json((await db.media.findMany({orderBy:{createdAt:'desc'},take:500})).map((m:any)=>({url:`/api/media/${m.id}`,kind:m.kind,size:m.size,createdAt:m.createdAt})));
  if(p==='admin/upload-video'&&method==='POST'){if(!await rate('upload:'+s.user.id,20))return fail(429,'Muitos envios seguidos. Aguarde um minuto.');const form=await req.formData(),file=form.get('file');if(!(file instanceof File)||file.size<1||file.size>VIDEO_MAX)return fail(400,'Vídeo MP4 ou WebM de até 60 MB');const url=await uploadVideo(Buffer.from(await file.arrayBuffer()));await audit(s.user.id,'media.upload-video',url);return json({url,kind:'video'});}
  if(p==='admin/audit'&&method==='GET')return json((await db.audit.findMany({orderBy:{createdAt:'desc'},take:100})).map((a:any)=>({action:a.action,resource:a.resource,createdAt:a.createdAt})));
  if(p==='admin/catalog' &&method==='GET')return json({categories:await db.category.findMany(),products:(await db.product.findMany({orderBy:{position:'asc'}})).map(decode)});
  if(p==='admin/categories'&&method==='POST'){const b=categorySchema.parse(await req.json());await db.category.upsert({where:{id:b.id},create:b,update:{name:b.name,type:b.type,short:b.short}});await audit(s.user.id,'category.save',b.id);return json({ok:true});}
  if(p==='admin/products'&&method==='POST'){
   const b=productSchema.parse(await req.json());for(const color of b.colors){if(color[2]&&!await db.media.findUnique({where:{id:color[2].split('/').pop()!}}))return fail(400,'Foto inexistente')}
   for(const m of b.gallery){if(!await db.media.findUnique({where:{id:m.split('/').pop()!}}))return fail(400,'Foto inexistente')}
   const {id,colors,options,specs,gallery,...rest}=b;const data={...rest,colors:JSON.stringify(colors),options:JSON.stringify(options),specs:JSON.stringify(specs),gallery:JSON.stringify(gallery)};await db.product.upsert({where:{id},create:{id,...data},update:data});await audit(s.user.id,b.published?'product.publish':'product.draft',id);return json({ok:true});
  }
  if(p==='admin/products/quick'&&method==='POST'){
   // Atualização rápida de preço e disponibilidade (tela "Preços e estoque").
   const b=await req.json();if(!Array.isArray(b.items)||b.items.length<1||b.items.length>500)return fail(400,'Nada para salvar');
   for(const it of b.items){if(typeof it.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(it.id)||(it.priceCents!==undefined&&(!Number.isInteger(it.priceCents)||it.priceCents<0||it.priceCents>100000000))||(it.available!==undefined&&typeof it.available!=='boolean'))return fail(400,'Valor inválido em um dos produtos');}
   const found=await db.product.findMany({where:{id:{in:b.items.map((i:any)=>i.id)}},select:{id:true}});if(found.length!==new Set(b.items.map((i:any)=>i.id)).size)return fail(404,'Um dos produtos não existe mais. Atualize a página.');
   await db.$transaction(b.items.map((it:any)=>db.product.update({where:{id:it.id},data:{...(it.priceCents!==undefined?{priceCents:it.priceCents}:{}),...(it.available!==undefined?{available:it.available}:{})}})));
   await audit(s.user.id,'product.quick',String(b.items.length));return json({ok:true,count:b.items.length});
  }
  if(p==='admin/archive'&&method==='POST'){const {id}=await req.json();if(typeof id!=='string')return fail(400,'ID inválido');await db.product.update({where:{id},data:{published:false}});await audit(s.user.id,'product.archive',id);return json({ok:true});}
  if(p==='admin/upload'&&method==='POST'){if(!await rate('upload:'+s.user.id,20))return fail(429,'Muitos uploads');const form=await req.formData(),file=form.get('file');if(!(file instanceof File)||file.size<1||file.size>8*1024*1024)return fail(400,'Imagem de até 8 MB');const url=await upload(Buffer.from(await file.arrayBuffer()));await audit(s.user.id,'media.upload',url);return json({url});}
  return fail(404,'Rota não encontrada');
 }catch(e:any){if(e instanceof Error&&e.name==='ZodError'){const i=(e as any).issues?.[0];const custom=i&&i.code==='custom'&&i.message;return json({error:custom||'Dados inválidos; confira os campos',field:i?.path?.join('.')||''},400);}
  if(e instanceof Error&&e.message&&/^(Imagem inválida|Vídeo de até|Envie um vídeo|Storage não configurado)/.test(e.message))return fail(400,e.message==='Storage não configurado'?'Armazenamento de mídias (R2) não configurado no servidor.':e.message);console.error('API error',p,e instanceof Error?e.name:'unknown');return fail(400,'Não foi possível concluir a operação');}
}
export const GET=handle;export const POST=handle;
