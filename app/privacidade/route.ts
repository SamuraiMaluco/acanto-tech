import { privacyResponse } from '../../lib/legal';
export const dynamic = 'force-dynamic';
// Política de privacidade publicada pelo dono (Painel › Privacidade); sem versão publicada, o texto inicial.
export async function GET() { return privacyResponse(); }
