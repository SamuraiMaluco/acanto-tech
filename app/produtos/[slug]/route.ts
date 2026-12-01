import { productPage } from '../../../lib/seo-pages';
export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) { return productPage(req, (await ctx.params).slug); }
