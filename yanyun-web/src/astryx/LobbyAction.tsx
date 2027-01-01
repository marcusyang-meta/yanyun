import { TextInput } from '@astryxdesign/core/TextInput';
import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { HStack, VStack } from '@astryxdesign/core/Stack';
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

function LobbyField({ name, label, limit, busy }: { name: string; label: string; limit: number; busy: boolean }) {
  const [value, setValue] = useState('');
  return <TextInput label={label} htmlName={name} isRequired value={value} isDisabled={busy}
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
    <Button label={label} onClick={show} size="md" variant={ride && action !== 'JOIN' ? 'ghost' : 'primary'} />
    {open && <FormDialog isOpen title={label} onClose={() => { if (!lock.current) close(); }}>
      <form className="lobby-form" onSubmit={event => {
        event.preventDefault();
        if (duplicate) return void submit({ ...duplicate.input, confirmWeekDuplicate: true });
        const fields = new FormData(event.currentTarget);
        const nickname = fields.get('nickname')?.toString().trim();
        if ((action === 'JOIN' || !ride) && (!nickname || (!ride && !String(fields.get('title')).trim()))) {
          return setError(zh ? '请填写必填项' : 'Complete the required fields.');
        }
        if (ride) return void submit({ action, code: ride.code, nickname });
        const time = String(fields.get('time'));
        const date = new Date(time);
        const local = new Date(+date - date.getTimezoneOffset() * 60000);
        if (!(+date > Date.now() && +date <= Date.now() + 30 * 86400000) || local.toISOString().slice(0, 16) !== time) {
          return setError(zh ? '请选择未来 30 天内的有效时间' : 'Choose a valid time in the next 30 days.');
        }
        void submit({ action, nickname, title: String(fields.get('title')).trim(),
          departure: +date / 1000, capacity: Number(fields.get('capacity')) });
      }}>
        <VStack gap={3}>
          {ride && <Text>{ride.title} · {new Date(ride.departure * 1000).toLocaleString(effectiveLocaleTag())}</Text>}
          {duplicate ? <>
            <Text>{zh ? '本周已有报名，仍要继续吗？' : 'Already booked this week. Continue?'}</Text>
            <Text>{duplicate.detail}</Text>
          </> : <>
            {action === 'CANCEL' && <Text>{zh ? '所有人的报名都会被取消' : 'This removes the ride for everyone.'}</Text>}
            {(action === 'JOIN' || !ride) && <>
              <Text>{ride ? (zh ? '游戏昵称仅车头可见' : 'Only the host sees your game name.')
                : zh ? '标题、游戏昵称和时间将对所有人公开' : 'Title, game name and departure will be public.'}</Text>
              <LobbyField label={zh ? '游戏昵称' : 'Game name'} name="nickname" limit={24} busy={busy} />
            </>}
            {!ride && <>
              <LobbyField label={zh ? '车队标题' : 'Squad title'} name="title" limit={48} busy={busy} />
              <label>{zh ? '发车时间（本地）' : 'Local departure'}<input required type="datetime-local" name="time" disabled={busy} /></label>
              <label>{zh ? '人数（含车头）' : 'Size including host'}<input required type="number" min={2} max={30} defaultValue={5} name="capacity" disabled={busy} /></label>
            </>}
          </>}
          {error && <div role="alert">{error}</div>}
          <HStack gap={2}>
            <Button label={zh ? '返回' : 'Back'} isDisabled={busy} onClick={close} type="button" />
            <Button label={duplicate ? (zh ? '继续' : 'Continue') : label} variant="primary" type="submit" isDisabled={busy} />
          </HStack>
        </VStack>
      </form>
    </FormDialog>}
  </>;
}
