// Testes: importa arquivos .ts de lib/ sem extensão (Node 22 remove os tipos) e troca o cliente
// Prisma (não gerado neste ambiente) por um cliente em memória (tests/fake-prisma.mjs).
import { register } from 'node:module';
const fake = new URL('./fake-prisma.mjs', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`
import { existsSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
export async function resolve(spec, ctx, next) {
  if (spec === '@prisma/client') return { url: ${JSON.stringify(fake)}, shortCircuit: true };
  if (spec === 'next/server') return next('next/server.js', ctx);
  if ((spec.startsWith('./') || spec.startsWith('../')) && !/\\.[cm]?[jt]s$/.test(spec) && ctx.parentURL?.startsWith('file:')) {
    const url = new URL(spec + '.ts', ctx.parentURL);
    if (existsSync(fileURLToPath(url))) return next(url.href, ctx);
  }
  return next(spec, ctx);
}`));
