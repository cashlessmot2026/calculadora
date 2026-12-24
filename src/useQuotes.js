import { useCallback, useEffect, useRef, useState } from 'react';
import { cleanCode, isQuote, mergeQuotes, newCode } from './syncLogic.js';

const QUOTES_KEY = 'printcost3d.quotes.v1';
const DELETED_KEY = 'printcost3d.deleted.v1';
const CODE_KEY = 'printcost3d.code.v1';

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* almacenamiento lleno o bloqueado */ }
};
const readList = (key) => {
  const value = read(key, []);
  return Array.isArray(value) ? value : [];
};

function loadInitial() {
  const code = cleanCode(read(CODE_KEY, '')) || newCode();
  write(CODE_KEY, code);
  return { quotes: readList(QUOTES_KEY).filter(isQuote), deleted: readList(DELETED_KEY), code };
}

// Primero local, luego nube: guardar siempre funciona sin conexion y se sube al volver.
export function useQuotes() {
  const [state, setState] = useState(loadInitial);
  const [syncState, setSyncState] = useState('syncing');
  const ref = useRef(state);
  const running = useRef(false);
  const again = useRef(false);

  const commit = useCallback((patch) => {
    ref.current = { ...ref.current, ...patch };
    write(QUOTES_KEY, ref.current.quotes);
    write(DELETED_KEY, ref.current.deleted);
    write(CODE_KEY, ref.current.code);
    setState(ref.current);
  }, []);

  const syncNow = useCallback(async () => {
    if (running.current) { again.current = true; return; }
    running.current = true;
    setSyncState('syncing');
    try {
      do {
        again.current = false;
        const { code } = ref.current;
        const call = async (path, options = {}) => {
          const response = await fetch(`/api/quotes${path}`, {
            ...options, headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' },
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        };
        const sameCode = () => ref.current.code === code;

        for (const id of ref.current.deleted) {
          await call(`/${id}`, { method: 'DELETE' });
          if (!sameCode()) break;
          commit({ deleted: ref.current.deleted.filter((item) => item !== id) });
        }
        for (const quote of ref.current.quotes.filter((item) => !item.synced)) {
          if (!sameCode()) break;
          const { synced, ...data } = quote;
          await call(`/${quote.id}`, { method: 'PUT', body: JSON.stringify(data) });
          if (!sameCode()) break;
          commit({ quotes: ref.current.quotes.map((item) => (item.id === quote.id ? { ...item, synced: true } : item)) });
        }
        if (sameCode()) {
          const { quotes } = await call('');
          if (sameCode()) commit({ quotes: mergeQuotes(quotes, ref.current.quotes, ref.current.deleted) });
        }
        if (!sameCode()) again.current = true;
      } while (again.current);
      setSyncState('idle');
    } catch (error) {
      console.warn('Sincronización pendiente:', error);
      setSyncState('offline');
    } finally {
      running.current = false;
    }
  }, [commit]);

  useEffect(() => {
    syncNow();
    window.addEventListener('online', syncNow);
    return () => window.removeEventListener('online', syncNow);
  }, [syncNow]);

  const addQuote = (quote) => { commit({ quotes: [quote, ...ref.current.quotes] }); syncNow(); };
  const removeQuote = (id) => {
    commit({
      quotes: ref.current.quotes.filter((quote) => quote.id !== id),
      deleted: [...ref.current.deleted, id],
    });
    syncNow();
  };
  const connect = (input) => {
    const code = cleanCode(input);
    if (!code) return false;
    if (code !== ref.current.code) {
      commit({ code, deleted: [], quotes: ref.current.quotes.map((quote) => ({ ...quote, synced: false })) });
    }
    syncNow();
    return true;
  };

  return { quotes: state.quotes, code: state.code, syncState, addQuote, removeQuote, syncNow, connect };
}
