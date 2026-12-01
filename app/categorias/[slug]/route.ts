import { categoryPage } from '../../../lib/seo-pages';
export const dynamic = 'force-dynamic';
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) { return categoryPage(req, (await ctx.params).slug); }
