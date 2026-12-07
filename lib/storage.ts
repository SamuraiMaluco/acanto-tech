import {S3Client,PutObjectCommand,GetObjectCommand} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import {randomUUID} from 'node:crypto';
import {db} from './db';
function storage(){const {R2_ACCOUNT_ID,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY,R2_BUCKET}=process.env;if(!R2_ACCOUNT_ID||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY||!R2_BUCKET)throw new Error('Storage não configurado');return {client:new S3Client({region:'auto',endpoint:`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY}}),bucket:R2_BUCKET}}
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
/** Grava uma foto já processada como mídia nova. sourceId/edit: foto tratada a partir de outra (a original fica intacta). */
export async function storeImage(input:Buffer,meta:{sourceId?:string;edit?:string}={}){const {body}=await processImage(input);const id=randomUUID(),{client,bucket}=storage();await client.send(new PutObjectCommand({Bucket:bucket,Key:`products/${id}.webp`,Body:body,ContentType:'image/webp'}));await db.media.create({data:{id,kind:'image',mime:'image/webp',size:body.length,...(meta.sourceId?{sourceId:meta.sourceId,edit:meta.edit??null}:{})}});return `/api/media/${id}`}
export async function upload(input:Buffer){return storeImage(input)}
/** Bytes de uma FOTO da biblioteca (vídeo não). null se não existir. */
export async function readImage(id:string):Promise<Buffer|null>{const m=await db.media.findUnique({where:{id}});if(!m||m.kind!=='image')return null;const {client,bucket}=storage();const r=await client.send(new GetObjectCommand({Bucket:bucket,Key:`products/${id}.webp`}));const b=await r.Body?.transformToByteArray();return b?Buffer.from(b):null}
/** Identifica o vídeo pelo conteúdo (assinatura binária), nunca pela extensão ou pelo tipo declarado. */
export function sniffVideo(b:Buffer):'video/mp4'|'video/webm'|null{if(b.length>12&&b.subarray(4,8).toString('latin1')==='ftyp'){const brand=b.subarray(8,12).toString('latin1');if(/^(isom|iso[2-9]|mp4[12]|avc1|M4V |mmp4|dash|f4v )$/.test(brand))return 'video/mp4';return null}if(b.length>4&&b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return 'video/webm';return null}
export async function uploadVideo(input:Buffer){if(input.length<1||input.length>VIDEO_MAX)throw new Error('Vídeo de até 60 MB');const mime=sniffVideo(input);if(!mime)throw new Error('Envie um vídeo MP4 (H.264) ou WebM');const id=randomUUID(),{client,bucket}=storage();await client.send(new PutObjectCommand({Bucket:bucket,Key:`videos/${id}.${mime==='video/mp4'?'mp4':'webm'}`,Body:input,ContentType:mime}));await db.media.create({data:{id,kind:'video',mime,size:input.length}});return `/api/media/${id}`}
/** Lê a mídia; para vídeo aceita Range (necessário para o Safari/iOS reproduzir). */
export async function readMedia(id:string,range?:string|null){const m=await db.media.findUnique({where:{id}});if(!m)return null;const {client,bucket}=storage();const video=m.kind==='video';const key=video?`videos/${id}.${m.mime==='video/mp4'?'mp4':'webm'}`:`products/${id}.webp`;const safeRange=video&&range&&/^bytes=\d*-\d*$/.test(range)?range:undefined;const result=await client.send(new GetObjectCommand({Bucket:bucket,Key:key,Range:safeRange}));const body=await result.Body?.transformToByteArray();if(!body)return null;return {body,mime:m.mime,video,partial:!!safeRange&&!!result.ContentRange,contentRange:result.ContentRange,size:m.size}}
