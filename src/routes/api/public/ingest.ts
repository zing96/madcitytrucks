import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { ingestBody } from '@/lib/ingestion';

export const Route = createFileRoute('/api/public/ingest')({
  server: { handlers: { POST: async ({ request }) => {
    const authFailure = await authenticateCronRequest(request);
    if (authFailure) return authFailure;
    const body = ingestBody.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: 'Invalid request' }, { status: 400 });
    const { runIngestion } = await import('@/lib/ingestion.server');
    const result = await runIngestion();
    return Response.json(result, { status: result.status === 'FAILED' ? 502 : 200 });
  } } },
});