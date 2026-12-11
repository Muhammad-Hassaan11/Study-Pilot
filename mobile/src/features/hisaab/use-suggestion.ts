import { useCallback, useEffect, useRef, useState } from 'react';
import { useFoundation } from '@/features/foundation/provider';
import { useHisaab } from './provider';
import { KEYWORDS, SUGGEST_EXTRA } from './keywords';
import { loadCorrections, saveCorrection } from './suggest-store';
import { emptyCorrections, suggestCategory, type Corrections, type KeywordMap, type Suggestion } from './suggest';

const DEBOUNCE_MS = 150;
const KEYWORD_MAP: KeywordMap = Object.fromEntries(Object.keys({ ...KEYWORDS, ...SUGGEST_EXTRA }).map(id => [id, [...(KEYWORDS[id] ?? []), ...(SUGGEST_EXTRA[id] ?? [])]]));

// A category chip suggestion for what the student is typing. Never applies anything itself.
// `enabled` lets a settings switch turn suggestions off; `skip` hides the chip (e.g. a category was picked by hand).
export function useCategorySuggestion({ title, amount, enabled = true, skip = false }: { title: string; amount: number | null; enabled?: boolean; skip?: boolean }) {
  const { account } = useFoundation();
  const owner = account?.kind === 'google' ? account.id : '';
  const { store } = useHisaab();
  const [found, setFound] = useState<{ title: string; suggestion: Suggestion } | null>(null);
  const corrections = useRef<Corrections>(emptyCorrections(owner));
  const [loaded, setLoaded] = useState(false);
  const ownerRef = useRef(owner);
  useEffect(() => { ownerRef.current = owner; }, [owner]);
  const on = enabled && !skip;

  useEffect(() => {
    if (!enabled || !owner) return;
    let live = true;
    void loadCorrections(owner).then(c => { if (live && ownerRef.current === owner) { corrections.current = c; setLoaded(true); } });
    return () => { live = false; };
  }, [enabled, owner]);

  useEffect(() => {
    if (!on || (!!owner && !loaded)) return;
    const t = setTimeout(() => {
      try {
        const known = new Set(store.categories.filter(c => !c.hidden).map(c => c.id));
        const suggestion = suggestCategory(title, amount, store.expenses, KEYWORD_MAP, corrections.current);
        setFound(suggestion && known.has(suggestion.category) ? { title, suggestion } : null);
      } catch { setFound(null); }
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [on, loaded, owner, title, amount, store.expenses, store.categories]);

  // Remember a choice; if the account changed meanwhile the write still goes to the original owner.
  const record = useCallback((text: string, category: string) => {
    if (!enabled || !owner) return;
    void saveCorrection(owner, text, category).then(next => { if (next && ownerRef.current === owner) corrections.current = next; });
  }, [enabled, owner]);

  const suggestion = on && found && found.title === title ? found.suggestion : null;
  return { suggestion, record };
}
