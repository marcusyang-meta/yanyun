import React, { createContext, useContext, useState, type ReactNode } from 'react';

type Category = 'PROBLEM' | 'SUGGESTION' | 'OTHER';
function empty(owner?: string) {
  return { owner, category: 'PROBLEM' as Category, text: '', busy: false };
}
type Draft = ReturnType<typeof empty>;
type State = [Draft, React.Dispatch<React.SetStateAction<Draft>>];
const Context = createContext<State | null>(null);

// Keep only one session's draft, above route changes but outside history
// and storage. Reset before children render, including on A -> B -> A.
export function FeedbackDraftProvider({ owner, children }: { owner?: string; children: ReactNode }) {
  const state = useState(() => empty(owner));
  const [draft, setDraft] = state;
  if (draft.owner !== owner) setDraft(empty(owner));
  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export function useFeedbackDraft() {
  const state = useContext(Context);
  if (!state) throw new Error('Missing FeedbackDraftProvider');
  const [draft, update] = state;
  const { owner, category, text, busy } = draft;
  return {
    owner, category, text, busy,
    setCategory: (value: Category) => update(current =>
      current.owner === owner && owner && !current.busy ? { ...current, category: value } : current),
    setText: (value: string) => update(current =>
      current.owner === owner && owner && !current.busy ? { ...current, text: value } : current),
    async send<T extends { ok: boolean }>(submit: (category: Category, text: string) => Promise<T>) {
      if (!owner || busy || !text.trim()) return;
      const pending = { ...draft, busy: true };
      update(pending);
      let sent = false;
      try {
        const response = await submit(category, text);
        sent = response?.ok;
        return response;
      } finally {
        // A reply from a previous session cannot clear a newer draft.
        update(current => current === pending ? (sent ? empty(owner) : draft) : current);
      }
    },
  };
}
