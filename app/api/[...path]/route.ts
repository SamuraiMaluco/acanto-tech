import {NextRequest,NextResponse} from 'next/server';
import {auth} from '../../../lib/auth';
import {db} from '../../../lib/db';
import {categorySchema,productSchema,decode,publicProduct} from '../../../lib/catalog';
import {upload,readMedia} from '../../../lib/storage';
import {activeBlocks,blockSchema,offerPrice} from '../../../lib/content';
import {authenticator} from 'otplib';
import {createHash} from 'node:crypto';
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
   const origin=process.env.BETTER_AUTH_URL||'http://localhost:3000';
   if(req.headers.get('origin')!==new URL(origin).origin)return fail(403,'Origem inválida');
   if(Number(req.headers.get('content-length')||0)>9*1024*1024)return fail(413,'Arquivo muito grande');
  }
  if(p==='catalog'&&method==='GET'){
   const [categories,products]=await Promise.all([db.category.findMany(),db.product.findMany({where:{published:true},orderBy:[{position:'asc'},{id:'asc'}]})]);
   const blocks=await activeBlocks();const show=process.env.SHOW_PRICES==='true';return json({categories,serverTime:Date.now(),blocks:blocks.map(b=>({...b,discounts:{}})),products:products.map(x=>({...publicProduct({...x,priceCents:offerPrice(x.priceCents,x.id,blocks)},show),originalPrice:show?x.priceCents/100:0})),showPrices:process.env.SHOW_PRICES==='true'});
  }
  if(p.startsWith('media/')&&method==='GET'){
   const id=p.split('/')[1];if(!uuid.test(id)||!await db.media.findUnique({where:{id}}))return fail(404,'Imagem não encontrada');
   const bytes=await readMedia(id);if(!bytes)return fail(404,'Imagem não encontrada');
   return new NextResponse(new Uint8Array(bytes),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}});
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
   if(process.env.SHOW_PRICES==='true')lines.push(`Preço Pix: R$ ${((offerPrice(v.priceCents,v.id,await activeBlocks())+choices.reduce((n:number,c:any)=>n+c[1],0))/100).toFixed(2)}`);
   lines.push('Qual o valor e a disponibilidade?');const phone=(process.env.STORE_WHATSAPP||'5521991685763').replace(/\D/g,'');return json({url:`https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`});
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
  if(p==='admin/media'&&method==='GET')return json((await db.media.findMany({orderBy:{createdAt:'desc'},take:300})).map((m:any)=>({url:`/api/media/${m.id}`,createdAt:m.createdAt})));
  if(p==='admin/audit'&&method==='GET')return json((await db.audit.findMany({orderBy:{createdAt:'desc'},take:100})).map((a:any)=>({action:a.action,resource:a.resource,createdAt:a.createdAt})));
  if(p==='admin/catalog' &&method==='GET')return json({categories:await db.category.findMany(),products:(await db.product.findMany({orderBy:{position:'asc'}})).map(decode)});
  if(p==='admin/categories'&&method==='POST'){const b=categorySchema.parse(await req.json());await db.category.upsert({where:{id:b.id},create:b,update:{name:b.name,type:b.type,short:b.short}});await audit(s.user.id,'category.save',b.id);return json({ok:true});}
  if(p==='admin/products'&&method==='POST'){
   const b=productSchema.parse(await req.json());for(const color of b.colors){if(color[2]&&!await db.media.findUnique({where:{id:color[2].split('/').pop()!}}))return fail(400,'Foto inexistente')}
   for(const m of b.gallery){if(!await db.media.findUnique({where:{id:m.split('/').pop()!}}))return fail(400,'Foto inexistente')}
   const {id,colors,options,specs,gallery,...rest}=b;const data={...rest,colors:JSON.stringify(colors),options:JSON.stringify(options),specs:JSON.stringify(specs),gallery:JSON.stringify(gallery)};await db.product.upsert({where:{id},create:{id,...data},update:data});await audit(s.user.id,b.published?'product.publish':'product.draft',id);return json({ok:true});
  }
  if(p==='admin/archive'&&method==='POST'){const {id}=await req.json();if(typeof id!=='string')return fail(400,'ID inválido');await db.product.update({where:{id},data:{published:false}});await audit(s.user.id,'product.archive',id);return json({ok:true});}
  if(p==='admin/upload'&&method==='POST'){if(!await rate('upload:'+s.user.id,20))return fail(429,'Muitos uploads');const form=await req.formData(),file=form.get('file');if(!(file instanceof File)||file.size<1||file.size>8*1024*1024)return fail(400,'Imagem de até 8 MB');const url=await upload(Buffer.from(await file.arrayBuffer()));await audit(s.user.id,'media.upload',url);return json({url});}
  return fail(404,'Rota não encontrada');
 }catch(e){if(e instanceof Error&&e.name==='ZodError')return fail(400,'Dados inválidos; confira os campos');console.error('API error',p,e instanceof Error?e.name:'unknown');return fail(400,'Não foi possível concluir a operação');}
}
export const GET=handle;export const POST=handle;
