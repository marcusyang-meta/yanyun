import { createContext, use, useRef, useState } from 'react';
import { initialSelection } from '../../../packages/lobbyRide';

export function useDraft() {
  const [selection, setSelection] = useState(initialSelection);
  const [nicknameDraft, setNickname] = useState('');
  const [customTitle, setTitle] = useState<string | null>(null);
  const [timeDraft, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  function beginSubmit() {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    return true;
  }
  function finishSubmit() {
    lock.current = false;
    setBusy(false);
  }
  return { selection, setSelection, nicknameDraft, setNickname, customTitle, setTitle,
    timeDraft, setTime, busy, beginSubmit, finishSubmit };
}

// History survives the reload triggered by a cookie account switch.
// An opaque marker keeps dialogs within this signed-in shell.
export const LobbySession = createContext('');

export const PublishDraft = createContext<ReturnType<typeof useDraft> | null>(null);

export function useLobbyDraft(publishing: boolean) {
  const local = useDraft();
  return publishing ? use(PublishDraft) ?? local : local;
}
