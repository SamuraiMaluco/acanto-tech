import {betterAuth} from 'better-auth';
import {prismaAdapter} from 'better-auth/adapters/prisma';
import {Resend} from 'resend';
import {db} from './db';
async function mail(to:string,subject:string,url:string){
 if(!process.env.RESEND_API_KEY||!process.env.MAIL_FROM)throw new Error('Email não configurado');
 const result=await new Resend(process.env.RESEND_API_KEY).emails.send({from:process.env.MAIL_FROM,to,subject,text:`Abra este endereço para continuar: ${url}`});
 if(result.error)throw new Error('Falha no envio de email');
}
export const auth=betterAuth({
 baseURL:process.env.BETTER_AUTH_URL||'http://localhost:3000',secret:process.env.BETTER_AUTH_SECRET,
 database:prismaAdapter(db,{provider:'sqlite'}),
 emailAndPassword:{enabled:true,requireEmailVerification:true,minPasswordLength:10,maxPasswordLength:128,sendResetPassword:async({user,url})=>{await mail(user.email,'Redefina sua senha — Acanto Tech',url)},revokeSessionsOnPasswordReset:true},
 emailVerification:{sendOnSignUp:true,autoSignInAfterVerification:true,sendVerificationEmail:async({user,url})=>{await mail(user.email,'Confirme seu e-mail — Acanto Tech',url)}},
 socialProviders:process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET?{google:{clientId:process.env.GOOGLE_CLIENT_ID,clientSecret:process.env.GOOGLE_CLIENT_SECRET}}:{},
 account:{accountLinking:{enabled:false}},
 session:{expiresIn:60*60*24*7,updateAge:60*60*12},
 rateLimit:{enabled:true,window:60,max:60,customRules:{'/sign-in/email':{window:60,max:5},'/sign-up/email':{window:60,max:5},'/request-password-reset':{window:60,max:3}}},
 advanced:{useSecureCookies:process.env.NODE_ENV==='production'}
});
