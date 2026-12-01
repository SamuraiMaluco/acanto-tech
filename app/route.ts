// Página inicial com metadados e links rastreáveis (lib/seo-pages.ts). Antes: redirecionava para /index.html.
import { homePage } from '../lib/seo-pages';
export const dynamic = 'force-dynamic';
export function GET(req: Request) { return homePage(req); }
