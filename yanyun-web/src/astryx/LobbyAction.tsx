import { TextInput } from '@astryxdesign/core/TextInput';
import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '@astryxdesign/core/Icon';
import { PlusIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { LobbySession, useLobbyDraft } from './lobbyDraft';
import { LobbyRidePicker } from './LobbyRidePicker';
import { initialSelection, publicRideFields, rideDescription, suggestedTitle, type LobbyCatalog } from '../../../packages/lobbyRide';
import { executeOperation, type OperationQueryState } from '../lib/graphql';
import { effectiveLocaleTag } from '../lib/locale';
import { ConfirmDialog, FormDialog } from './guild/common';
import type { Ride } from './LobbyPage';
import './lobby.css';

type Result = { ok: boolean; errorCode?: string; conflict?: string };
const labels = (zh: boolean) => ({
  PUBLISH: zh ? '公开发车' : 'Publish a squad', JOIN: zh ? '报名' : 'Join',
  LEAVE: zh ? '退出本次' : 'Leave this ride', CANCEL: zh ? '取消整车' : 'Cancel this ride',
});

type Issues = Partial<Record<'nickname' | 'title' | 'time', string>>;
const hasControls = (value: string) => /[\p{Cc}\p{Cf}]/u.test(value);

function LobbyField({ name, label, limit, busy, issue, value, setValue }: {
  value: string; setValue: (value: string) => void;
  name: string; label: string; limit: number; busy: boolean; issue?: string;
}) {
  return <TextInput label={label} htmlName={name} isRequired value={value} isDisabled={busy}
    status={issue ? { type: 'error', message: issue } : undefined}
    width="100%" onChange={input => setValue(input.slice(0, limit))} />;
}

export function LobbyAction({ ride, done, catalog, retryLabel }: {
  retryLabel: string;
  ride?: Ride;
  done: (message: string) => void;
  catalog: OperationQueryState<LobbyCatalog>;
}) {
  const { selection, setSelection, nicknameDraft, setNickname, customTitle, setTitle,
    timeDraft, setTime, busy, beginSubmit, finishSubmit } = useLobbyDraft(!ride);
  const text = catalog.data?.lobbyForm;
  const titleDraft = customTitle ?? suggestedTitle(nicknameDraft, selection.rideType, text);
  const description = ride && rideDescription(ride, catalog.data);
  const zh = effectiveLocaleTag().startsWith('zh');
  const action = !ride ? 'PUBLISH' : ride.hosting ? 'CANCEL' : ride.joined ? 'LEAVE' : 'JOIN';
  const label = labels(zh)[action];
  const location = useLocation();
  const navigate = useNavigate();
  const session = useContext(LobbySession);
  const dialog = location.state?.lobbyDialog;
  const open = dialog?.session === session && dialog.action === action && dialog.code === ride?.code;
  const show = () => navigate(location, {
    state: { ...location.state, lobbyDialog: { session, action, code: ride?.code, originKey: location.key } },
  });
  const [issues, setIssues] = useState<Issues>({});
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState<{ input: object; detail?: string }>();
  const duplicate = dialog?.warning ? attempt : undefined;
  // Browser Back remains available during a request. A late response must
  // never pop a subsequent page or restore a duplicate-booking prompt.
  const active = useRef<string | null>(null);
  useLayoutEffect(() => {
    active.current = open ? location.key : null;
    if (!open) {
      setError('');
      setIssues({});
      setAttempt(undefined);
    }
    return () => { active.current = null; };
  }, [open, location.key]);
  if (action === 'JOIN' && ride && ride.occupied >= ride.capacity) return <Text>{zh ? '已满' : 'Full'}</Text>;
  const close = () => { if (active.current === location.key) navigate(dialog.warning ? -2 : -1); };
  const dismissWarning = () => { if (active.current === location.key) navigate(-1); };
  async function submit(input: object) {
    if (!beginSubmit()) return;
    setError('');
    try {
      const { updateLobby: result } = await executeOperation<{ updateLobby: Result }>('LobbyMutation', { input });
      if (active.current !== location.key && !result.ok) return;
      if (result.ok) {
        setSelection(initialSelection);
        setNickname('');
        setTitle(null);
        setTime('');
        close();
        done({ PUBLISH: zh ? '已公开发车' : 'Published', JOIN: zh ? '报名成功' : 'Joined',
          LEAVE: zh ? '已退出本次' : 'Booking removed', CANCEL: zh ? '整车已取消' : 'Ride cancelled' }[action]);
      } else if (result.errorCode === 'alreadyBookedThisWeek' && !duplicate) {
        // Keep the draft and conflict in memory. Traversing the entry
        // only changes which layer is visible.
        setAttempt({ input, detail: result.conflict });
        navigate(location, {
          replace: !!dialog.warning,
          state: { ...location.state, lobbyDialog: { ...dialog, warning: true } },
        });
      } else {
        if (duplicate) dismissWarning();
        setError(result.errorCode === 'hostLimit' ? (zh ? '最多带队三车，发车时间不能重复' : 'Host up to three squads at distinct times.')
          : result.errorCode === 'invalid' ? (zh ? '请检查昵称、标题、时间和人数' : 'Check name, title, time and size.')
          : result.errorCode === 'rateLimited' ? (zh ? '请稍后重试' : 'Try again later.')
          : zh ? '车队状态有变，请刷新查看' : 'Refresh to check availability.');
      }
    } catch {
      if (duplicate) dismissWarning();
      if (active.current === location.key) setError(zh ? '未收到结果，请先核对我的行程' : 'Check your bookings before retrying.');
    } finally {
      finishSubmit();
    }
  }
  return <>
    {ride ? (
      <Button label={label} onClick={show} size="md" style={{ minHeight: 44 }} variant={action === 'JOIN' ? 'primary' : 'secondary'} />
    ) : (
      <Button label={label} onClick={show} size="md" variant="secondary" className="lobby-publish"
        icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} />
    )}
    {open && <FormDialog isOpen title={label}
      subtitle={!ride ? (zh ? '所有人可见 · 车队标题、你的游戏昵称和发车时间' : 'Everyone can see the squad title, your game name and departure.') : undefined}
      onClose={() => { if (!busy) close(); }}>
      <form className="lobby-form" noValidate onInput={event => {
        setAttempt(undefined);
        const field = (event.target as HTMLInputElement).name as keyof Issues;
        if (issues[field]) setIssues({ ...issues, [field]: undefined });
        setError('');
      }} onSubmit={event => {
        event.preventDefault();
        if (duplicate) return;
        if (ride && action !== 'JOIN') return void submit({ action, code: ride.code });
        const form = event.currentTarget;
        const fields = new FormData(form);
        const nickname = String(fields.get('nickname') ?? '').trim();
        const title = String(fields.get('title') ?? '').trim();
        const time = String(fields.get('time') ?? '');
        const date = new Date(time);
        if (!ride && !text) return;
        const invalid: Issues = {};
        const controls = zh ? '请移除隐藏字符' : 'Remove hidden characters.';
        if (!nickname) invalid.nickname = zh ? '请填写游戏昵称' : 'Enter your game name.';
        else if (hasControls(nickname)) invalid.nickname = controls;
        if (!ride) {
          if (!title) invalid.title = zh ? '请填写车队标题' : 'Enter a squad title.';
          else if (hasControls(title)) invalid.title = controls;
          const now = Date.now();
          const local = new Date(+date - date.getTimezoneOffset() * 60000);
          if (!(+date > now && +date <= now + 30 * 86400000) || local.toISOString().slice(0, 16) !== time) {
            invalid.time = zh ? '请选择未来 30 天内的有效时间' : 'Choose a valid time in the next 30 days.';
          }
        }
        setIssues(invalid);
        const first = Object.keys(invalid)[0];
        if (first) return form.querySelector<HTMLInputElement>(`input[name="${first}"]`)?.focus();
        void submit(ride ? { action, code: ride.code, nickname }
          : { action, nickname, title, departure: +date / 1000, ...publicRideFields(selection) });
      }}>
        <FormLayout defaultOptionality="required">
          {ride && <Text>{ride.title} · {new Date(ride.departure * 1000).toLocaleString(effectiveLocaleTag(), {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
          })}</Text>}
          {description && <Text>{description} · {ride?.occupied}/{ride?.capacity}</Text>}
          {action === 'CANCEL' && <Text>{zh ? '所有人的报名都会被取消' : 'This removes the ride for everyone.'}</Text>}
          {!ride && (catalog.data
            ? <LobbyRidePicker catalog={catalog.data} selection={selection} onChange={setSelection} busy={busy} />
            : <Button type="button" label={retryLabel} isLoading={catalog.loading} onClick={catalog.refetch} />)}
          {(action === 'JOIN' || !ride) && <>
            {ride && <Text>{zh ? '报名即确认出席，游戏昵称仅车头可见。' : 'Joining confirms attendance. Only the host sees your game name.'}</Text>}
            <LobbyField label={zh ? '游戏昵称' : 'Game name'} name="nickname" value={nicknameDraft} setValue={setNickname} limit={24} busy={busy} issue={issues.nickname} />
          </>}
          {!ride && <>
            <LobbyField label={zh ? '车队标题' : 'Squad title'} name="title" value={titleDraft} setValue={setTitle} limit={48} busy={busy} issue={issues.title} />
            <label>{zh ? '发车时间（本地）' : 'Local departure'}
              <input required type="datetime-local" name="time" step={60} disabled={busy} value={timeDraft} onChange={e => setTime(e.target.value)}
                aria-invalid={!!issues.time} aria-describedby={issues.time ? 'lobby-time-error' : undefined} />
            </label>
            {issues.time && <div id="lobby-time-error" role="alert">{issues.time}</div>}
          </>}
          {error && <div role="alert">{error}</div>}
          <HStack gap={2}>
            <Button className="lobby-cancel" label={text?.formCancelLabel ?? (zh ? '返回' : 'Back')} isDisabled={busy} onClick={close} type="button" />
            <Button label={label} variant="primary" type="submit" isDisabled={busy || (!ride && !text)} />
          </HStack>
        </FormLayout>
      </form>
    </FormDialog>}
    {open && duplicate && (
      <ConfirmDialog
        isOpen
        title={zh ? '本周已有报名，仍要继续吗？' : 'Already booked this week. Continue?'}
        message={duplicate.detail ?? ''}
        okLabel={zh ? '继续' : 'Continue'}
        cancelLabel={text?.formCancelLabel ?? (zh ? '返回' : 'Back')}
        busy={busy}
        onCancel={dismissWarning}
        onOk={() => void submit({ ...duplicate.input, confirmWeekDuplicate: true })}
      />
    )}
  </>;
}
