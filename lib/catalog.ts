import {z} from 'zod';
const slug=z.string().regex(/^[a-z0-9-]{1,80}$/);
const label=z.string().trim().min(1).max(160);
const optLabel=z.string().trim().max(160);
const price=z.number().int().min(0).max(100000000);
const media=z.string().regex(/^\/api\/media\/[a-f0-9-]{36}$/);
const iso=z.string().datetime().nullable().default(null);

// Tipo da categoria só escolhe a ilustração usada quando o produto não tem foto. Não limita o que a loja vende.
export const CATEGORY_TYPES=['phone','tablet','laptop','computer','monitor','tv','console','buds','audio','watch','accessory','moto','other'] as const;
export const categorySchema=z.object({id:slug,name:label,type:z.enum(CATEGORY_TYPES),short:optLabel.optional(),parentId:slug.nullable().default(null),position:z.number().int().min(0).max(100000).default(0)}).strict().refine(c=>c.parentId!==c.id,{message:'Uma categoria não pode ficar dentro dela mesma'});

/** Desconto direto no produto ("Aplicar desconto"). Começa desligado em produto novo. */
export const discountSchema=z.object({
 enabled:z.boolean().default(false),
 mode:z.enum(['percent','amount','price']).default('percent'),
 value:z.number().int().min(0).max(100000000).default(0),
 variants:z.array(z.string().regex(/^\d{1,2}:\d{1,2}$/)).max(240).default([]),
 condition:z.string().regex(/^(|custom|[a-z0-9-]{1,30})$/).default(''),
 conditionLabel:z.string().trim().max(60).default(''),
 name:z.string().trim().max(60).default(''),
 startsAt:iso,endsAt:iso,
 show:z.object({badge:z.boolean().default(true),strike:z.boolean().default(true),saved:z.boolean().default(false),countdown:z.boolean().default(false)}).strict().default({badge:true,strike:true,saved:false,countdown:false})
}).strict().superRefine((d,ctx)=>{
 if(!d.enabled)return;
 if(d.value<1)ctx.addIssue({code:'custom',message:'Informe o valor do desconto'});
 if(d.mode==='percent'&&d.value>90)ctx.addIssue({code:'custom',message:'O desconto percentual vai até 90%'});
 if(d.startsAt&&d.endsAt&&d.startsAt>=d.endsAt)ctx.addIssue({code:'custom',message:'O fim do desconto precisa ser depois do início'});
 if(d.show.countdown&&!d.endsAt)ctx.addIssue({code:'custom',message:'Para mostrar a contagem regressiva, escolha quando o desconto termina'});
 if(d.condition==='custom'&&!d.conditionLabel)ctx.addIssue({code:'custom',message:'Descreva a condição do desconto'});
});
export type Discount=z.infer<typeof discountSchema>;

export const extraSchema=z.object({
 terms:z.array(slug).max(16).default([]),
 discount:discountSchema.nullable().default(null),
 colorsOut:z.array(z.number().int().min(0).max(23)).max(24).default([]),
 // "Visibilidade no Google": título e descrição personalizados, opcionais. Vazio = gerado automaticamente.
 seo:z.object({title:z.string().trim().max(70).default(''),description:z.string().trim().max(170).default('')}).strict().default({title:'',description:''})
}).strict();
export type Extra=z.infer<typeof extraSchema>;

const option=z.object({label,ask:label,values:z.array(z.tuple([label,price])).min(1).max(30),soldOut:z.array(z.number().int().min(0).max(29)).max(30).optional()}).strict();
export const productSchema=z.object({id:slug,cat:slug,name:label,cond:optLabel,priceCents:price,colors:z.array(z.union([z.tuple([optLabel,z.string().regex(/^#[a-fA-F0-9]{6}$/)]),z.tuple([optLabel,z.string().regex(/^#[a-fA-F0-9]{6}$/),media])])).min(1).max(24),options:z.array(option).max(8),specs:z.array(z.tuple([label,z.string().max(500)])).max(50),lenses:z.number().int().min(1).max(3),published:z.boolean(),available:z.boolean(),featured:z.boolean(),position:z.number().int().min(0).max(100000),badge:z.string().trim().max(40).default(''),gallery:z.array(media).max(12).default([]),videoId:z.string().regex(/^[A-Za-z0-9_-]{11}$/).or(z.literal('')).default(''),
 brand:z.string().trim().max(60).default(''),model:z.string().trim().max(80).default(''),sku:z.string().trim().regex(/^[A-Za-z0-9._\/-]{0,40}$/,'Código: use letras, números, ponto, barra ou hífen').default(''),
 priceVisibility:z.enum(['inherit','consult']).default('inherit'),extra:extraSchema.default({terms:[],discount:null,colorsOut:[],seo:{title:'',description:''}})
}).strict().superRefine((p,ctx)=>{
 const d=p.extra.discount;
 if(d?.enabled){
  if(p.priceCents<1)ctx.addIssue({code:'custom',message:'Cadastre o preço antes de aplicar desconto',path:['extra','discount']});
  else if(d.mode==='amount'&&d.value>=p.priceCents)ctx.addIssue({code:'custom',message:'O desconto em reais precisa ser menor que o preço',path:['extra','discount']});
  else if(d.mode==='price'&&d.value>=p.priceCents)ctx.addIssue({code:'custom',message:'O preço promocional precisa ser menor que o preço normal',path:['extra','discount']});
 }
 p.options.forEach((o,i)=>{if((o.soldOut||[]).some(x=>x>=o.values.length))ctx.addIssue({code:'custom',message:'Opção esgotada inexistente',path:['options',i]});if((o.soldOut||[]).length>=o.values.length)ctx.addIssue({code:'custom',message:`Em "${o.label}", deixe pelo menos uma opção disponível`,path:['options',i]})});
 if(p.extra.colorsOut.some(x=>x>=p.colors.length))ctx.addIssue({code:'custom',message:'Cor esgotada inexistente'});
 if(p.extra.colorsOut.length&&p.extra.colorsOut.length>=p.colors.length)ctx.addIssue({code:'custom',message:'Deixe pelo menos uma cor disponível'});
});
export function parseExtra(raw:unknown):Extra{try{const v=extraSchema.safeParse(typeof raw==='string'?JSON.parse(raw||'{}'):raw||{});return v.success?v.data:{terms:[],discount:null,colorsOut:[],seo:{title:'',description:''}};}catch{return {terms:[],discount:null,colorsOut:[],seo:{title:'',description:''}};}}
export function decode(p:any){return {...p,colors:JSON.parse(p.colors),options:JSON.parse(p.options),specs:JSON.parse(p.specs),gallery:JSON.parse(p.gallery||'[]'),badge:p.badge||'',videoId:p.videoId||'',brand:p.brand||'',model:p.model||'',sku:p.sku||'',priceVisibility:p.priceVisibility==='consult'?'consult':'inherit',extra:parseExtra(p.extra)}}
/** Produto para a vitrine. Com preço privado (geral ou do produto) nenhum valor sai do servidor: só zeros. SKU fica de fora. */
export function publicProduct(p:any,showPrices:boolean){const v=decode(p);const priced=showPrices&&v.priceVisibility!=='consult'&&v.priceCents>0;return {id:v.id,cat:v.cat,name:v.name,cond:v.cond,brand:v.brand,model:v.model,price:priced?v.priceCents/100:0,priceHidden:!priced,colors:v.colors,colorsOut:v.extra.colorsOut,options:v.options.map((o:any)=>({label:o.label,ask:o.ask,soldOut:o.soldOut||[],values:o.values.map(([n,c]:[string,number])=>[n,priced?c/100:0])})),specs:v.specs,terms:v.extra.terms,lenses:v.lenses,available:v.available,featured:v.featured,badge:v.badge,gallery:v.gallery,videoId:v.videoId,publishedAt:v.publishedAt?new Date(v.publishedAt).toISOString():null}}
