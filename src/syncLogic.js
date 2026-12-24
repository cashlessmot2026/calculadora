// 128 bits aleatorios en grupos de 4 caracteres hexadecimales.
export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').match(/.{4}/g).join('-');
}

export function cleanCode(input) {
  const hex = String(input ?? '').toLowerCase().replace(/[\s-]/g, '');
  return /^[0-9a-f]{32}$/.test(hex) ? hex.match(/.{4}/g).join('-') : '';
}

export const isQuote = (quote) => Boolean(
  quote && typeof quote.id === 'string' && typeof quote.name === 'string' && quote.form && quote.result
  && Number.isFinite(quote.result.effectiveMargin),
);

// La nube manda, salvo lo que aqui aun no se ha subido o borrado alla.
export function mergeQuotes(remote, local, deleted) {
  const gone = new Set(deleted);
  const pending = local.filter((quote) => !quote.synced);
  const pendingIds = new Set(pending.map((quote) => quote.id));
  return [
    ...pending,
    ...remote.filter((quote) => isQuote(quote) && !gone.has(quote.id) && !pendingIds.has(quote.id)).map((quote) => ({ ...quote, synced: true })),
  ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
