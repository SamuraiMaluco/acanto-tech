import {z} from 'zod';
import {db} from './db';
const date=z.string().datetime().nullable();
const image=z.string().regex(/^\/api\/media\/[a-f0-9-]{36}$/).or(z.literal(''));
export const blockSchema=z.object({id:z.string().regex(/^[a-z0-9-]{1,80}$/),kind:z.enum(['shelf','promotion','campaign','banner','video','popup']),title:z.string().trim().min(1).max(120),text:z.string().max(500),published:z.boolean(),position:z.number().int().min(0).max(10000),startsAt:date,endsAt:date,countdown:z.boolean(),productIds:z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(100),image,videoId:z.string().regex(/^[A-Za-z0-9_-]{11}$/).or(z.literal('')),accent:z.string().regex(/^#[0-9a-fA-F]{6}$/),layout:z.enum(['carousel','grid']),discounts:z.record(z.string().regex(/^[a-z0-9-]{1,80}$/),z.number().int().min(1).max(100000000))}).strict().refine(b=>!b.startsAt||!b.endsAt||b.startsAt<b.endsAt,{message:'Período inválido'});
export type Block=z.infer<typeof blockSchema>;
export async function activeBlocks(now=new Date()){return (await db.contentBlock.findMany({where:{published:true}})).map(r=>blockSchema.parse(JSON.parse(r.payload))).filter(b=>(!b.startsAt||new Date(b.startsAt)<=now)&&(!b.endsAt||new Date(b.endsAt)>now)).sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));}
export function offerPrice(base:number,id:string,blocks:Block[]){return Math.min(base,...blocks.filter(b=>['promotion','campaign'].includes(b.kind)&&b.productIds.includes(id)&&b.discounts[id]!==undefined).map(b=>b.discounts[id]));}
