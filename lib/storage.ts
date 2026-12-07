import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import {randomUUID,createHash} from 'node:crypto';
import {db} from './db';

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
export async function storeImage(input:Buffer,meta:{sourceId?:string;edit?:string}={}):Promise<{url:string;reused:boolean}>{
  const {body}=await processImage(input);const hash=sha256(body);
  const dup=await reusable(hash,'image',meta.sourceId);if(dup)return {url:`/api/media/${dup.id}`,reused:true};
  const id=randomUUID(),key=keyOf({id,kind:'image'});
  await putTracked(key,body,'image/webp');
  await db.$transaction([db.media.create({data:{id,kind:'image',mime:'image/webp',size:body.length,sha256:hash,...(meta.sourceId?{sourceId:meta.sourceId,edit:meta.edit??null}:{})}}),db.storageOrphan.deleteMany({where:{key}})]);
  return {url:`/api/media/${id}`,reused:false};
}
export async function upload(input:Buffer){return storeImage(input)}
/**
 * "Substituir imagem tratada": grava uma revisão nova da MESMA mídia (o endereço não muda, então
 * produtos, prateleiras, rascunhos e histórico passam a mostrar a nova versão). A revisão anterior sai
 * do R2 depois da troca; se não sair, fica na fila de limpeza. A original nunca é tocada.
 */
export async function replaceImage(id:string,input:Buffer,edit:string):Promise<{url:string;unchanged:boolean}>{
  const m=await db.media.findUnique({where:{id}});if(!m||m.kind!=='image'||!m.sourceId)throw new StorageError('Só uma foto tratada pode ser substituída');
  const {body}=await processImage(input);const hash=sha256(body);
  if(hash===m.sha256)return {url:`/api/media/${id}`,unchanged:true};
  const rev=(m.rev||0)+1,oldKey=keyOf(m),newKey=keyOf({id,kind:'image',rev});
  await putTracked(newKey,body,'image/webp');
  await db.$transaction([
    db.media.update({where:{id},data:{rev,size:body.length,sha256:hash,edit,updatedAt:new Date()}}),
    db.storageOrphan.deleteMany({where:{key:newKey}}),
    db.storageOrphan.upsert({where:{key:oldKey},create:{key:oldKey,reason:'revisão substituída'},update:{reason:'revisão substituída'}})
  ]);
  await delTracked(oldKey);
  return {url:`/api/media/${id}`,unchanged:false};
}
/** Bytes de uma FOTO da biblioteca (vídeo não). null se não existir. */
export async function readImage(id:string):Promise<Buffer|null>{const m=await db.media.findUnique({where:{id}});if(!m||m.kind!=='image')return null;const r=await store().get(keyOf(m));return r?Buffer.from(r.body):null}
/** Identifica o vídeo pelo conteúdo (assinatura binária), nunca pela extensão ou pelo tipo declarado. */
export function sniffVideo(b:Buffer):'video/mp4'|'video/webm'|null{if(b.length>12&&b.subarray(4,8).toString('latin1')==='ftyp'){const brand=b.subarray(8,12).toString('latin1');if(/^(isom|iso[2-9]|mp4[12]|avc1|M4V |mmp4|dash|f4v )$/.test(brand))return 'video/mp4';return null}if(b.length>4&&b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return 'video/webm';return null}
export async function uploadVideo(input:Buffer):Promise<{url:string;reused:boolean}>{
  if(input.length<1||input.length>VIDEO_MAX)throw new Error('Vídeo de até 60 MB');const mime=sniffVideo(input);if(!mime)throw new Error('Envie um vídeo MP4 (H.264) ou WebM');
  const hash=sha256(input),dup=await reusable(hash,'video');if(dup)return {url:`/api/media/${dup.id}`,reused:true};
  const id=randomUUID(),key=keyOf({id,kind:'video',mime});
  await putTracked(key,input,mime);
  await db.$transaction([db.media.create({data:{id,kind:'video',mime,size:input.length,sha256:hash}}),db.storageOrphan.deleteMany({where:{key}})]);
  return {url:`/api/media/${id}`,reused:false};
}
/** Lê a mídia; para vídeo aceita Range (necessário para o Safari/iOS reproduzir). */
export async function readMedia(id:string,range?:string|null){
  const m=await db.media.findUnique({where:{id}});if(!m)return null;const video=m.kind==='video';
  const safeRange=video&&range&&/^bytes=\d*-\d*$/.test(range)?range:undefined;
  const r=await store().get(keyOf(m),safeRange);if(!r)return null;
  return {body:r.body,mime:m.mime,video,partial:!!safeRange&&!!r.contentRange,contentRange:r.contentRange,size:m.size,etag:m.sha256?`"${m.sha256.slice(0,32)}-${m.rev||0}"`:null};
}
/** ETag sem ler o R2 (para responder 304 rapidamente). */
export async function mediaEtag(id:string){const m=await db.media.findUnique({where:{id}});return m&&m.sha256?`"${m.sha256.slice(0,32)}-${m.rev||0}"`:null}

/**
 * Exclusão definitiva de UMA mídia já conferida (sem uso): o registro sai do banco junto com a entrada
 * do arquivo na fila de limpeza (mesma transação); depois o arquivo sai do R2. Se o R2 falhar, a mídia
 * já não existe para a loja e o arquivo fica listado para "Limpar armazenamento" — nada se perde de vista.
 */
export async function deleteMediaFile(m:{id:string;kind:string;mime:string;rev:number}){
  const key=keyOf(m);
  await db.$transaction([db.media.delete({where:{id:m.id}}),db.storageOrphan.upsert({where:{key},create:{key,reason:'mídia excluída'},update:{reason:'mídia excluída'}})]);
  return {storageDeleted:await delTracked(key)};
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
  const rows=await db.storageOrphan.findMany({take:limit,orderBy:{createdAt:'asc'}});const live=new Set((await db.media.findMany()).map((m:any)=>keyOf(m)));
  let removed=0,failed=0,skipped=0;
  for(const o of rows as any[]){
    if(live.has(o.key)){await db.storageOrphan.delete({where:{key:o.key}});skipped++;continue}
    if(o.reason==='envio em andamento'&&Date.now()-new Date(o.createdAt).getTime()<10*60_000){skipped++;continue}
    if(await delTracked(o.key))removed++;else failed++;
  }
  return {removed,failed,skipped,remaining:await db.storageOrphan.count()};
}
