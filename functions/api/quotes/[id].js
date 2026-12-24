const MAX_BYTES = 16384;
const MAX_QUOTES = 1000;
const validId = (id) => /^[\w-]{1,64}$/.test(id);
const fail = (error, status) => Response.json({ error }, { status });

export async function onRequestPut({ request, env, data, params }) {
  if (!validId(params.id)) return fail('Id no válido', 400);
  if (Number(request.headers.get('Content-Length')) > MAX_BYTES) return fail('Cotización demasiado grande', 413);
  const text = await request.text();
  if (text.length > MAX_BYTES) return fail('Cotización demasiado grande', 413);
  let quote;
  try { quote = JSON.parse(text); } catch { return fail('JSON no válido', 400); }
  if (!quote || quote.id !== params.id || typeof quote.name !== 'string' || !quote.form || !quote.result
    || Number.isNaN(Date.parse(quote.createdAt))) return fail('Cotización no válida', 400);

  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM quotes WHERE space = ? AND id <> ?')
    .bind(data.space, params.id).first();
  if (n >= MAX_QUOTES) return fail('Historial lleno', 409);
  await env.DB.prepare(
    'INSERT INTO quotes (space, id, created_at, data) VALUES (?, ?, ?, ?) ON CONFLICT (space, id) DO UPDATE SET data = excluded.data',
  ).bind(data.space, params.id, new Date(quote.createdAt).toISOString(), JSON.stringify(quote)).run();
  return Response.json({ ok: true });
}

export async function onRequestDelete({ env, data, params }) {
  if (!validId(params.id)) return fail('Id no válido', 400);
  await env.DB.prepare('DELETE FROM quotes WHERE space = ? AND id = ?').bind(data.space, params.id).run();
  return Response.json({ ok: true });
}
