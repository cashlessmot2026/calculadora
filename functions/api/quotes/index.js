export async function onRequestGet({ env, data }) {
  const { results } = await env.DB.prepare(
    'SELECT data FROM quotes WHERE space = ? ORDER BY created_at DESC LIMIT 1000',
  ).bind(data.space).all();
  return Response.json({ quotes: results.map((row) => JSON.parse(row.data)) });
}
