import {z} from 'zod';
const slug=z.string().regex(/^[a-z0-9-]{1,80}$/);
const label=z.string().trim().min(1).max(160);
const price=z.number().int().min(0).max(100000000);
const media=z.string().regex(/^\/api\/media\/[a-f0-9-]{36}$/);
export const categorySchema=z.object({id:slug,name:label,type:z.enum(['phone','tablet','laptop','buds','watch','moto']),short:label.optional()}).strict();
export const productSchema=z.object({id:slug,cat:slug,name:label,cond:label,priceCents:price,colors:z.array(z.union([z.tuple([label,z.string().regex(/^#[a-fA-F0-9]{6}$/)]),z.tuple([label,z.string().regex(/^#[a-fA-F0-9]{6}$/),media])])).min(1).max(24),options:z.array(z.object({label,ask:label,values:z.array(z.tuple([label,price])).min(1).max(30)}).strict()).max(8),specs:z.array(z.tuple([label,z.string().max(500)])).max(50),lenses:z.number().int().min(1).max(3),published:z.boolean(),available:z.boolean(),featured:z.boolean(),position:z.number().int().min(0).max(100000),badge:z.string().trim().max(40).default(''),gallery:z.array(media).max(12).default([]),videoId:z.string().regex(/^[A-Za-z0-9_-]{11}$/).or(z.literal('')).default('')}).strict();
export function decode(p:any){return {...p,colors:JSON.parse(p.colors),options:JSON.parse(p.options),specs:JSON.parse(p.specs),gallery:JSON.parse(p.gallery||'[]'),badge:p.badge||'',videoId:p.videoId||''}}
export function publicProduct(p:any,showPrices:boolean){const v=decode(p);return {id:v.id,cat:v.cat,name:v.name,cond:v.cond,price:showPrices?v.priceCents/100:0,colors:v.colors,options:v.options.map((o:any)=>({...o,values:o.values.map(([n,c]:[string,number])=>[n,showPrices?c/100:0])})),specs:v.specs,lenses:v.lenses,available:v.available,featured:v.featured,badge:v.badge,gallery:v.gallery,videoId:v.videoId}}
