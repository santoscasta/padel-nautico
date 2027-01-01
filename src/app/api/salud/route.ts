import { connection } from 'next/server';
import { canSendMail } from '@/lib/env';
import { checkHealth } from '@/lib/service/health';
import { getDeps } from '@/lib/store';

/** La consulta la vigilancia (.github/workflows/vigilancia.yml). Es pública: solo dice qué parte falla. */
export async function GET() {
  await connection();
  const report = await checkHealth(await getDeps(), { upMs: process.uptime() * 1000, sendsMail: canSendMail() });
  return Response.json(report, { status: report.ok ? 200 : 503, headers: { 'cache-control': 'no-store' } });
}
