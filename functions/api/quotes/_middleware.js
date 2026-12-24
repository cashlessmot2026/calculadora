// El codigo nunca se guarda: solo su hash SHA-256 identifica el historial.
export async function onRequest(context) {
  const match = /^Bearer ([0-9a-f]{4}(?:-[0-9a-f]{4}){7})$/.exec(context.request.headers.get('Authorization') || '');
  if (!match) return Response.json({ error: 'Código no válido' }, { status: 401 });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(match[1]));
  context.data.space = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const response = await context.next();
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
