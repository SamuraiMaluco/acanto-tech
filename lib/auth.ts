import {betterAuth} from 'better-auth';
import {prismaAdapter} from 'better-auth/adapters/prisma';
import {Resend} from 'resend';
import {db} from './db';
import {authOptions} from './auth-options';
async function mail(to:string,subject:string,url:string){
 if(!process.env.RESEND_API_KEY||!process.env.MAIL_FROM)throw new Error('Email não configurado');
 const result=await new Resend(process.env.RESEND_API_KEY).emails.send({from:process.env.MAIL_FROM,to,subject,text:`Abra este endereço para continuar: ${url}`});
 if(result.error)throw new Error('Falha no envio de email');
}
export const auth=betterAuth(authOptions(prismaAdapter(db,{provider:'sqlite'}),mail) as any);
