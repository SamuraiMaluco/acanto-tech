import { appOrigin, trustedOrigins } from './origin';

type Mail = (to: string, subject: string, url: string) => Promise<void>;

// Opções do Better Auth separadas da instância para poderem ser testadas sem Prisma.
export function authOptions(database: any, mail: Mail, env: Record<string, string | undefined> = process.env) {
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } } : {};
  return {
    baseURL: appOrigin(env),
    trustedOrigins: trustedOrigins(env),
    secret: env.BETTER_AUTH_SECRET,
    database,
    emailAndPassword: {
      enabled: true, requireEmailVerification: true, minPasswordLength: 10, maxPasswordLength: 128, revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => { await mail(user.email, 'Redefina sua senha — Acanto Tech', url); }
    },
    emailVerification: {
      sendOnSignUp: true, autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }: { user: { email: string }; url: string }) => { await mail(user.email, 'Confirme seu e-mail — Acanto Tech', url); }
    },
    socialProviders: google,
    account: { accountLinking: { enabled: false } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 12 },
    rateLimit: { enabled: true, window: 60, max: 60, customRules: { '/sign-in/email': { window: 60, max: 5 }, '/sign-up/email': { window: 60, max: 5 }, '/request-password-reset': { window: 60, max: 3 } } },
    advanced: { useSecureCookies: appOrigin(env).startsWith('https://') }
  };
}
