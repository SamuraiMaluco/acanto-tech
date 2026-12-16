import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import {randomUUID,createHash} from 'node:crypto';
import {db} from './db';
import {readMeta,writeMeta,editPart,history,revisions,topRev,HISTORY_MAX,type MediaMeta,type RevisionEntry} from './media-meta';

/* ---------------------------------------------------------------- armazenamento (Cloudflare R2) */
// Camada fina e substituível: produção usa o R2; testes e o servidor de simulação usam memória/disco,
// inclusive para simular falha do R2.
export type StorageBackend={
  put(key:string,body:Uint8Array,type:string):Promise<void>;
  get(key:string,range?:string):Promise<{body:Uint8Array;contentRange?:string}|null>;
  del(key:string):Promise<void>;
};
let custom:StorageBackend|null=null;
export function useStorageBackend(b:StorageBackend|null){custom=b}
function r2():StorageBackend{
  const {R2_ACCOUNT_ID,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY,R2_BUCKET}=process.env;
  if(!R2_ACCOUNT_ID||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY||!R2_BUCKET)throw new Error('Storage não configurado');
  const client=new S3Client({region:'auto',endpoint:`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY}}),Bucket=R2_BUCKET;
  return {
    async put(Key,Body,ContentType){await client.send(new PutObjectCommand({Bucket,Key,Body,ContentType}))},
    async get(Key,Range){const r=await client.send(new GetObjectCommand({Bucket,Key,Range}));const body=await r.Body?.transformToByteArray();return body?{body,contentRange:r.ContentRange}:null},
    async del(Key){await client.send(new DeleteObjectCommand({Bucket,Key}))}
  };
}
const store=()=>custom||r2();
export class StorageError extends Error{constructor(m:string){super(m);this.name='StorageError'}}

/** Chave do arquivo no R2. Cada mídia tem a sua; nenhuma chave é compartilhada entre mídias. */
export function keyOf(m:{id:string;kind:string;mime?:string;rev?:number}){
  if(m.kind==='video')return `videos/${m.id}.${m.mime==='video/webm'?'webm':'mp4'}`;
  return `products/${m.id}${m.rev?'-r'+m.rev:''}.webp`;
}
export const sha256=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');

/**
 * Grava um arquivo novo sem deixar nada perdido no R2: a chave entra na fila de limpeza ANTES do envio
 * e só sai dela junto com a criação da mídia (mesma transação). Se algo falhar no meio, o arquivo
 * fica listado em "pendentes de limpeza", nunca esquecido.
 */
async function putTracked(key:string,body:Uint8Array,type:string){
  await db.storageOrphan.upsert({where:{key},create:{key,reason:'envio em andamento'},update:{reason:'envio em andamento'}});
  try{await store().put(key,body,type)}
  catch(e){await db.storageOrphan.delete({where:{key}}).catch(()=>{});if(e instanceof Error&&e.message==='Storage não configurado')throw e;throw new StorageError('Não foi possível gravar o arquivo no armazenamento. Nada foi alterado; tente de novo.')}
}
/** Apaga do R2; se falhar, o arquivo continua na fila de limpeza (a linha já existe). */
async function delTracked(key:string){
  try{await store().del(key);await db.storageOrphan.deleteMany({where:{key}});return true}catch{return false}
}

export const VIDEO_MAX=60*1024*1024;
/**
 * Normaliza a foto para WebP preservando transparência (canal alpha). Nunca converte para JPEG nem aplica
 * flatten: um PNG/WebP recortado continua recortado. Com transparência real, as margens vazias são
 * aparadas para o produto ficar centralizado e no tamanho certo nos cards; foto 100% opaca perde o
 * canal alpha inútil (arquivo menor) e segue igual.
 */
export async function processImage(input:Buffer):Promise<{body:Buffer;alpha:boolean;width:number;height:number}>{
  // animated:true faz o sharp contar os quadros; sem ele, WebP/GIF animado passaria como estático.
  const meta=await sharp(input,{limitInputPixels:24000000,failOn:'error',animated:true}).metadata();
  if(!['jpeg','png','webp'].includes(meta.format||'')||(meta.pages||1)>1)throw new Error('Imagem inválida');
  // Orientação EXIF aplicada antes de tudo; rotate() sem ângulo não cria fundo.
  let base=await sharp(input,{limitInputPixels:24000000,failOn:'error'}).rotate().toBuffer({resolveWithObject:false});
  const alpha=meta.hasAlpha?!(await sharp(base).stats()).isOpaque:false;
  if(alpha){
    // Apara só pixels totalmente transparentes nas bordas (sombras suaves do recorte ficam).
    try{const t=await sharp(base).trim({background:{r:0,g:0,b:0,alpha:0},threshold:1}).toBuffer({resolveWithObject:true});if(t.info.width>=8&&t.info.height>=8)base=t.data}catch{/* imagem sem bordas para aparar */}
  }
  let img=sharp(base).resize(1600,1600,{fit:'inside',withoutEnlargement:true});
  if(meta.hasAlpha&&!alpha)img=img.removeAlpha();
  const {data,info}=await img.webp({quality:84,alphaQuality:100,smartSubsample:true,effort:5}).toBuffer({resolveWithObject:true});
  return {body:data,alpha,width:info.width,height:info.height};
}
/** Mídia idêntica (mesmo SHA-256) que pode ser reaproveitada. Versão tratada só reaproveita outra
 *  versão da MESMA original, para "voltar para a original" continuar certo. */
async function reusable(hash:string,kind:string,sourceId?:string){
  const same=await db.media.findMany({where:{sha256:hash,kind},orderBy:{createdAt:'asc'}});
  return same.find((m:any)=>sourceId?m.sourceId===sourceId:true)||null;
}
/** Grava uma foto (já processada) como mídia; se o arquivo idêntico já existe, devolve o existente. */
export async function storeImage(input:Buffer,meta:{sourceId?:string;edit?:string;name?:string}={}):Promise<{url:string;reused:boolean}>{
  const {body,alpha}=await processImage(input);const hash=sha256(body);
  const dup=await reusable(hash,'image',meta.sourceId);if(dup)return {url:`/api/media/${dup.id}`,reused:true};
  const id=randomUUID(),key=keyOf({id,kind:'image'});
  // alpha: a foto tem transparência real (decide se "Refinar" faz sentido numa original).
  const edit=meta.sourceId?writeMeta(readMeta(meta.edit??null),{name:meta.name,alpha}):writeMeta({},{name:meta.name,alpha});
  await putTracked(key,body,'image/webp');
  await db.$transaction([db.media.create({data:{id,kind:'image',mime:'image/webp',size:body.length,sha256:hash,...(meta.sourceId?{sourceId:meta.sourceId}:{}),...(edit?{edit}:{})}}),db.storageOrphan.deleteMany({where:{key}})]);
  return {url:`/api/media/${id}`,reused:false};
}
export async function upload(input:Buffer,name?:string){return storeImage(input,{name})}
/**
 * Substituir a versão em uso, sem destruir nada: grava uma revisão nova da MESMA mídia (o endereço
 * /api/media/<id> não muda, então produtos, cores, prateleiras, heros, vitrines, rascunhos e histórico
 * passam a mostrar a nova versão sem nenhuma troca de vínculo). A revisão anterior fica guardada no
 * histórico da mídia e pode ser restaurada. Só a mais antiga além do limite sai (a base nunca sai).
 * Foto original só aceita revisão quando `original` é pedido (imagem já transparente): a revisão 0,
 * o arquivo enviado, fica guardada para sempre.
 */
export async function replaceImage(id:string,input:Buffer,edit:string,opt:{original?:boolean;label?:string;base?:number}={}):Promise<{url:string;unchanged:boolean;rev:number}>{
  const m=await db.media.findUnique({where:{id}});
  if(!m||m.kind!=='image'||(!m.sourceId&&!opt.original))throw new StorageError('Só uma foto tratada pode ser substituída');
  const {body}=await processImage(input);const hash=sha256(body);
  if(hash===m.sha256)return {url:`/api/media/${id}`,unchanged:true,rev:m.rev||0};
  const meta=readMeta(m.edit),hist=history(meta);
  // Conteúdo idêntico a uma revisão guardada: volta para ela (sem gravar arquivo repetido).
  const same=hist.find(h=>h.sha256===hash);
  if(same){await restoreRevision(id,same.rev);return {url:`/api/media/${id}`,unchanged:false,rev:same.rev};}
  const rev=topRev(m)+1,newKey=keyOf({id,kind:'image',rev});
  const entry:RevisionEntry={rev:m.rev||0,sha256:m.sha256??null,size:m.size,at:new Date((m as any).updatedAt||m.createdAt||Date.now()).toISOString(),edit:editPart(meta),...(opt.label?{label:opt.label}:{})};
  const base=opt.base!==undefined?opt.base:meta.base;
  let next=[entry,...hist.filter(h=>h.rev!==entry.rev)];
  // Limite do histórico: sai a mais antiga que não seja a base (nem a revisão 0 de uma foto original).
  const keepRev=(r:number)=>r===base||(!m.sourceId&&r===0);
  const dropped:number[]=[];
  while(next.length>HISTORY_MAX){const i=next.map(h=>h.rev).reduce((acc,r,j)=>keepRev(r)?acc:j,-1);if(i<0)break;dropped.push(next[i].rev);next.splice(i,1);}
  const keep:MediaMeta={...meta,history:next,top:rev,...(base!==undefined?{base}:{})};
  const newEdit=writeMeta(readMeta(edit),keep);
  await putTracked(newKey,body,'image/webp');
  const dropKeys=dropped.map(r=>keyOf({id,kind:'image',rev:r}));
  await db.$transaction([
    db.media.update({where:{id},data:{rev,size:body.length,sha256:hash,edit:newEdit,updatedAt:new Date()}}),
    db.storageOrphan.deleteMany({where:{key:newKey}}),
    ...dropKeys.map(key=>db.storageOrphan.upsert({where:{key},create:{key,reason:'revisão antiga além do limite'},update:{reason:'revisão antiga além do limite'}}))
  ]);
  for(const k of dropKeys)await delTracked(k);
  return {url:`/api/media/${id}`,unchanged:false,rev};
}
/**
 * Restaurar uma revisão guardada: só troca qual arquivo a mídia usa (uma atualização de uma linha, atômica).
 * A revisão que estava em uso vai para o histórico; nenhum arquivo é apagado e nenhum vínculo muda.
 */
export async function restoreRevision(id:string,rev:number):Promise<{url:string;unchanged:boolean;rev:number}>{
  const m=await db.media.findUnique({where:{id}});if(!m||m.kind!=='image')throw new StorageError('Foto não encontrada');
  if((m.rev||0)===rev)return {url:`/api/media/${id}`,unchanged:true,rev};
  const meta=readMeta(m.edit),hist=history(meta),target=hist.find(h=>h.rev===rev);
  if(!target)throw new StorageError('Esta versão não está mais guardada');
  // Confere que o arquivo existe antes de trocar: a loja nunca aponta para arquivo ausente.
  const file=await store().get(keyOf({id,kind:'image',rev})).catch(()=>null);
  if(!file)throw new StorageError('O arquivo desta versão não foi encontrado no armazenamento. Nada foi alterado.');
  const cur:RevisionEntry={rev:m.rev||0,sha256:m.sha256??null,size:m.size,at:new Date((m as any).updatedAt||m.createdAt||Date.now()).toISOString(),edit:editPart(meta)};
  const next=[cur,...hist.filter(h=>h.rev!==rev&&h.rev!==cur.rev)];
  const keep:MediaMeta={...meta,history:next,top:topRev(m)};
  await db.media.update({where:{id},data:{rev,size:target.size||file.body.length,sha256:target.sha256||sha256(file.body),edit:writeMeta(target.edit||{},keep),updatedAt:new Date()}});
  return {url:`/api/media/${id}`,unchanged:false,rev};
}
/**
 * Revisões substituídas ANTES do histórico existir ficavam na fila de limpeza. Enquanto o arquivo ainda
 * estiver no armazenamento, ele pode voltar para o histórico (recuperação retroativa).
 */
export async function recoverableRevisions(id:string){
  const m=await db.media.findUnique({where:{id}});if(!m||m.kind!=='image')return [];
  const have=new Set(revisions(m)),re=new RegExp('^products/'+id+'(?:-r(\\d+))?\\.webp$');
  const rows=await db.storageOrphan.findMany({where:{reason:'revisão substituída'}});
  return (rows as any[]).flatMap(o=>{const x=o.key.match(re);if(!x)return [];const rev=x[1]?Number(x[1]):0;return have.has(rev)?[]:[{rev,key:o.key as string,at:new Date(o.createdAt).toISOString()}];});
}
export async function adoptRevision(id:string,rev:number){
  const m=await db.media.findUnique({where:{id}});if(!m||m.kind!=='image')throw new StorageError('Foto não encontrada');
  const key=keyOf({id,kind:'image',rev});
  const o=await db.storageOrphan.findUnique({where:{key}});if(!o||o.reason!=='revisão substituída')throw new StorageError('Esta versão não pode ser recuperada');
  const file=await store().get(key).catch(()=>null);if(!file)throw new StorageError('O arquivo desta versão já foi limpo do armazenamento.');
  const meta=readMeta(m.edit),hist=history(meta);
  const entry:RevisionEntry={rev,sha256:sha256(file.body),size:file.body.length,at:new Date(o.createdAt).toISOString(),edit:{tool:'recuperada'},label:'Recuperada do armazenamento'};
  const keep:MediaMeta={...meta,history:[...hist,entry],top:Math.max(topRev(m),rev)};
  await db.$transaction([db.media.update({where:{id},data:{edit:writeMeta(editPart(meta),keep)}}),db.storageOrphan.delete({where:{key}})]);
  return entry;
}
/** Bytes de uma FOTO da biblioteca (vídeo não). null se não existir. */
export async function readImage(id:string,rev?:number):Promise<Buffer|null>{const m=await db.media.findUnique({where:{id}});if(!m||m.kind!=='image')return null;if(rev!==undefined&&!revisions(m).includes(rev))return null;const r=await store().get(rev===undefined?keyOf(m):keyOf({id,kind:'image',rev}));return r?Buffer.from(r.body):null}
/** Identifica o vídeo pelo conteúdo (assinatura binária), nunca pela extensão ou pelo tipo declarado. */
export function sniffVideo(b:Buffer):'video/mp4'|'video/webm'|null{if(b.length>12&&b.subarray(4,8).toString('latin1')==='ftyp'){const brand=b.subarray(8,12).toString('latin1');if(/^(isom|iso[2-9]|mp4[12]|avc1|M4V |mmp4|dash|f4v )$/.test(brand))return 'video/mp4';return null}if(b.length>4&&b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return 'video/webm';return null}
export async function uploadVideo(input:Buffer,name?:string):Promise<{url:string;reused:boolean}>{
  if(input.length<1||input.length>VIDEO_MAX)throw new Error('Vídeo de até 60 MB');const mime=sniffVideo(input);if(!mime)throw new Error('Envie um vídeo MP4 (H.264) ou WebM');
  const hash=sha256(input),dup=await reusable(hash,'video');if(dup)return {url:`/api/media/${dup.id}`,reused:true};
  const id=randomUUID(),key=keyOf({id,kind:'video',mime});
  await putTracked(key,input,mime);
  await db.$transaction([db.media.create({data:{id,kind:'video',mime,size:input.length,sha256:hash,...(name?{edit:writeMeta({},{name})}:{})}}),db.storageOrphan.deleteMany({where:{key}})]);
  return {url:`/api/media/${id}`,reused:false};
}
/** Lê a mídia; para vídeo aceita Range (necessário para o Safari/iOS reproduzir). */
export async function readMedia(id:string,range?:string|null){
  const m=await db.media.findUnique({where:{id}});if(!m)return null;const video=m.kind==='video';
  const safeRange=video&&range&&/^bytes=\d*-\d*$/.test(range)?range:undefined;
  const r=await store().get(keyOf(m),safeRange);if(!r)return null;
  return {body:r.body,mime:m.mime,video,partial:!!safeRange&&!!r.contentRange,contentRange:r.contentRange,size:m.size,rev:m.rev||0,etag:m.sha256?`"${m.sha256.slice(0,32)}-${m.rev||0}"`:null};
}
/** ETag sem ler o R2 (para responder 304 rapidamente). */
export async function mediaEtag(id:string){const m=await db.media.findUnique({where:{id}});return m&&m.sha256?`"${m.sha256.slice(0,32)}-${m.rev||0}"`:null}
/** Cache de uma foto: ?v=<revisão atual> é imutável; sem versão, revisão 0 tem cache curto e revisão substituída sempre revalida. */
export function imageCache(rev:number,v:string|null){if(v!==null&&/^\d{1,6}$/.test(v)&&Number(v)===rev&&rev>0)return 'public, max-age=31536000, immutable';if(rev>0||v!==null)return 'no-cache';return 'public, max-age=300, stale-while-revalidate=86400'}

/**
 * Exclusão definitiva de UMA mídia já conferida (sem uso): o registro sai do banco junto com a entrada
 * do arquivo na fila de limpeza (mesma transação); depois o arquivo sai do R2. Se o R2 falhar, a mídia
 * já não existe para a loja e o arquivo fica listado para "Limpar armazenamento" — nada se perde de vista.
 */
export async function deleteMediaFile(m:{id:string;kind:string;mime:string;rev:number;edit?:string|null}){
  // Sai junto todo o histórico da mídia (revisões guardadas); cada arquivo fica na fila até sair do R2.
  const keys=m.kind==='image'?revisions(m).map(rev=>keyOf({id:m.id,kind:'image',rev})):[keyOf(m)];
  await db.$transaction([db.media.delete({where:{id:m.id}}),...keys.map(key=>db.storageOrphan.upsert({where:{key},create:{key,reason:'mídia excluída'},update:{reason:'mídia excluída'}}))]);
  let ok=true;for(const k of keys)if(!await delTracked(k))ok=false;
  return {storageDeleted:ok};
}
/** Calcula o SHA-256 das mídias antigas (anteriores a esta versão), lendo do R2. Só leitura. */
export async function hashMissing(limit=30){
  const rows=await db.media.findMany({where:{sha256:null},take:limit,orderBy:{createdAt:'asc'}});let done=0,failed=0;
  for(const m of rows as any[]){try{const r=await store().get(keyOf(m));if(!r){failed++;continue}await db.media.update({where:{id:m.id},data:{sha256:sha256(r.body)}});done++}catch{failed++}}
  return {done,failed,remaining:await db.media.count({where:{sha256:null}})};
}
/** "Limpar armazenamento": apaga do R2 os arquivos sem mídia. Ação do administrador, nunca automática.
 *  Envios em andamento há menos de 10 minutos e chaves que ainda pertencem a uma mídia são poupados. */
export async function cleanupOrphans(limit=100){
  const rows=await db.storageOrphan.findMany({take:limit,orderBy:{createdAt:'asc'}});const live=new Set((await db.media.findMany()).flatMap((m:any)=>m.kind==='image'?revisions(m).map(rev=>keyOf({id:m.id,kind:'image',rev})):[keyOf(m)]));
  let removed=0,failed=0,skipped=0;
  for(const o of rows as any[]){
    if(live.has(o.key)){await db.storageOrphan.delete({where:{key:o.key}});skipped++;continue}
    if(o.reason==='envio em andamento'&&Date.now()-new Date(o.createdAt).getTime()<10*60_000){skipped++;continue}
    if(await delTracked(o.key))removed++;else failed++;
  }
  return {removed,failed,skipped,remaining:await db.storageOrphan.count()};
}
