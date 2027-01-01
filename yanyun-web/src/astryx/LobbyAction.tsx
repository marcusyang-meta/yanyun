import { TextInput } from '@astryxdesign/core/TextInput';
import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '@astryxdesign/core/Icon';
import { PlusIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { executeOperation } from '../lib/graphql';
import { effectiveLocaleTag } from '../lib/locale';
import { FormDialog } from './guild/common';
import type { Ride } from './LobbyPage';
import './lobby.css';

type Result = { ok: boolean; errorCode?: string; conflict?: string };
const labels = (zh: boolean) => ({
  PUBLISH: zh ? '公开发车' : 'Publish a squad', JOIN: zh ? '报名' : 'Join',
  LEAVE: zh ? '退出本次' : 'Leave this ride', CANCEL: zh ? '取消整车' : 'Cancel this ride',
});

type Issues = Partial<Record<'nickname' | 'title' | 'time' | 'capacity', string>>;
const hasControls = (value: string) => /[\p{Cc}\p{Cf}]/u.test(value);

function LobbyField({ name, label, limit, busy, issue }: {
  name: string; label: string; limit: number; busy: boolean; issue?: string;
}) {
  const [value, setValue] = useState('');
  return <TextInput label={label} htmlName={name} isRequired value={value} isDisabled={busy}
    status={issue ? { type: 'error', message: issue } : undefined}
    width="100%" onChange={input => setValue(input.slice(0, limit))} />;
}

export function LobbyAction({ ride, done }: { ride?: Ride; done: (message: string) => void }) {
  const zh = effectiveLocaleTag().startsWith('zh');
  const action = !ride ? 'PUBLISH' : ride.hosting ? 'CANCEL' : ride.joined ? 'LEAVE' : 'JOIN';
  const label = labels(zh)[action];
  const location = useLocation();
  const navigate = useNavigate();
  const dialog = location.state?.lobbyDialog;
  const open = dialog?.action === action && dialog.code === ride?.code;
  const show = () => navigate(location, {
    state: { ...location.state, lobbyDialog: { action, code: ride?.code, originKey: location.key } },
  });
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<Issues>({});
  const [error, setError] = useState('');
  const [duplicate, setDuplicate] = useState<{ input: object; detail?: string }>();
  const lock = useRef(false);
  // Browser Back remains available during a request. A late response must
  // never pop a subsequent page or restore a duplicate-booking prompt.
  const active = useRef<string | null>(null);
  useLayoutEffect(() => {
    active.current = open ? location.key : null;
    if (!open) {
      setError('');
      setIssues({});
      setDuplicate(undefined);
    }
    return () => { active.current = null; };
  }, [open, location.key]);
  if (action === 'JOIN' && ride && ride.occupied >= ride.capacity) return <Text>{zh ? '已满' : 'Full'}</Text>;
  const close = () => { if (active.current === location.key) navigate(-1); };
  async function submit(input: object) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const { updateLobby: result } = await executeOperation<{ updateLobby: Result }>('LobbyMutation', { input });
      if (active.current !== location.key && !result.ok) return;
      if (result.ok) {
        close();
        done({ PUBLISH: zh ? '已公开发车' : 'Published', JOIN: zh ? '报名成功' : 'Joined',
          LEAVE: zh ? '已退出本次' : 'Booking removed', CANCEL: zh ? '整车已取消' : 'Ride cancelled' }[action]);
      } else if (result.errorCode === 'alreadyBookedThisWeek' && !duplicate) {
        setDuplicate({ input, detail: result.conflict });
      } else {
        setError(result.errorCode === 'hostLimit' ? (zh ? '最多带队三车，发车时间不能重复' : 'Host up to three squads at distinct times.')
          : result.errorCode === 'invalid' ? (zh ? '请检查昵称、标题、时间和人数' : 'Check name, title, time and size.')
          : result.errorCode === 'rateLimited' ? (zh ? '请稍后重试' : 'Try again later.')
          : zh ? '车队状态有变，请刷新查看' : 'Refresh to check availability.');
      }
    } catch {
      if (active.current === location.key) setError(zh ? '未收到结果，请先核对我的行程' : 'Check your bookings before retrying.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <>
    {ride ? (
      <Button label={label} onClick={show} size="md" variant={action === 'JOIN' ? 'primary' : 'ghost'} />
    ) : (
      <Button label={label} onClick={show} size="md" variant="secondary" className="lobby-publish"
        icon={<Icon icon={PlusIcon} size="sm" color="inherit" />} />
    )}
    {open && <FormDialog isOpen title={label}
      subtitle={!ride ? (zh ? '所有人可见 · 车队标题、你的游戏昵称和发车时间' : 'Everyone can see the squad title, your game name and departure.') : undefined}
      onClose={() => { if (!lock.current) close(); }}>
      <form className="lobby-form" noValidate onInput={event => {
        const field = (event.target as HTMLInputElement).name as keyof Issues;
        if (issues[field]) setIssues({ ...issues, [field]: undefined });
        setError('');
      }} onSubmit={event => {
        event.preventDefault();
        if (duplicate) return void submit({ ...duplicate.input, confirmWeekDuplicate: true });
        if (ride && action !== 'JOIN') return void submit({ action, code: ride.code });
        const form = event.currentTarget;
        const fields = new FormData(form);
        const nickname = String(fields.get('nickname') ?? '').trim();
        const title = String(fields.get('title') ?? '').trim();
        const time = String(fields.get('time') ?? '');
        const date = new Date(time);
        const capacity = Number(fields.get('capacity'));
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
          if (!Number.isInteger(capacity) || capacity < 2 || capacity > 30) {
            invalid.capacity = zh ? '请输入 2 到 30 之间的整数' : 'Enter a whole number from 2 to 30.';
          }
        }
        setIssues(invalid);
        const first = Object.keys(invalid)[0];
        if (first) return form.querySelector<HTMLInputElement>(`input[name="${first}"]`)?.focus();
        void submit(ride ? { action, code: ride.code, nickname }
          : { action, nickname, title, departure: +date / 1000, capacity });
      }}>
        <FormLayout defaultOptionality="required">
          {ride && <Text>{ride.title} · {new Date(ride.departure * 1000).toLocaleString(effectiveLocaleTag(), {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
          })}</Text>}
          {duplicate ? <>
            <Text>{zh ? '本周已有报名，仍要继续吗？' : 'Already booked this week. Continue?'}</Text>
            <Text>{duplicate.detail}</Text>
          </> : <>
            {action === 'CANCEL' && <Text>{zh ? '所有人的报名都会被取消' : 'This removes the ride for everyone.'}</Text>}
            {(action === 'JOIN' || !ride) && <>
              {ride && <Text>{zh ? '报名即确认出席，游戏昵称仅车头可见。' : 'Joining confirms attendance. Only the host sees your game name.'}</Text>}
              <LobbyField label={zh ? '游戏昵称' : 'Game name'} name="nickname" limit={24} busy={busy} issue={issues.nickname} />
            </>}
            {!ride && <>
              <LobbyField label={zh ? '车队标题' : 'Squad title'} name="title" limit={48} busy={busy} issue={issues.title} />
              <label>{zh ? '发车时间（本地）' : 'Local departure'}
                <input required type="datetime-local" name="time" step={60} disabled={busy}
                  aria-invalid={!!issues.time} aria-describedby={issues.time ? 'lobby-time-error' : undefined} />
              </label>
              {issues.time && <div id="lobby-time-error" role="alert">{issues.time}</div>}
              <label>{zh ? '人数（含车头）' : 'Size including host'}
                <input required type="number" min={2} max={30} defaultValue={5} name="capacity" disabled={busy}
                  aria-invalid={!!issues.capacity} aria-describedby={issues.capacity ? 'lobby-size-error' : undefined} />
              </label>
              {issues.capacity && <div id="lobby-size-error" role="alert">{issues.capacity}</div>}
            </>}
          </>}
          {error && <div role="alert">{error}</div>}
          <HStack gap={2}>
            <Button label={zh ? '返回' : 'Back'} isDisabled={busy} onClick={close} type="button" />
            <Button label={duplicate ? (zh ? '继续' : 'Continue') : label} variant="primary" type="submit" isDisabled={busy} />
          </HStack>
        </FormLayout>
      </form>
    </FormDialog>}
  </>;
}
