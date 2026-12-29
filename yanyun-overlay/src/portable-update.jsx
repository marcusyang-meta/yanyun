import {Action,Surface} from './astryx-primitives.jsx';
import React, {useEffect, useRef, useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import './portable-update.css';

const formatError = error => typeof error === 'string' ? error : '更新没有完成，正在运行的版本未自动替换。';
const launchChecks = new WeakMap();
function checkOnce(command, refresh = false) {
  if (refresh || !launchChecks.has(command)) {
    launchChecks.set(command, Promise.resolve().then(() => command('portable_update_check'))
      .catch(error => ({status:'error', error:formatError(error)})));
  }
  return launchChecks.get(command);
}

export function PortableUpdateControl({native, disabled = false, command = invoke}) {
  const [state, setState] = useState({status: 'idle'});
  const busy = useRef(false);
  useEffect(() => {
    if (!native) return;
    let attached = true;
    void command('portable_update_rendered').catch(() => {});
    setState({status:'checking'});
    void checkOnce(command).then(result => { if (attached) setState(result); });
    return () => { attached = false; };
  }, [native, command]);

  async function check() {
    if (busy.current || disabled) return;
    busy.current = true;
    setState({status: 'checking'});
    try { setState(await checkOnce(command, true)); }
    finally { busy.current = false; }
  }

  async function install() {
    if (busy.current || disabled || state.status !== 'available') return;
    busy.current = true;
    setState({...state, status: 'installing'});
    try { await command('portable_update_install', {version: state.version}); }
    catch (error) { setState({status: 'error', error: formatError(error)}); }
    finally { busy.current = false; }
  }

  if (!native) return null;
  const pending = state.status === 'installing' || state.status === 'checking';
  return <details className="portable-update">
    <summary>{state.status==='available' ? `有新版本 v${state.version}` : '应用更新'}</summary>
    <section aria-label="便携版应用更新">
      <strong>便携版应用更新</strong>
      <p role="status">{{
        idle:'检查签名版本，无需安装器。',
        checking:'正在检查签名版本…',
        current:`已是最新版本（v${state.current}）。`,
        disabled:'此版本尚未配置签名更新渠道，不会下载或安装更新。',
        available:`发现签名版本 v${state.version}。保存正在处理的内容后再更新。`,
        installing:'正在下载并验证签名文件。验证通过后应用会退出并重新打开。',
        error:state.error,
      }[state.status]}</p>
      <Action disabled={pending || disabled} onClick={check}>{state.status==='checking'?'检查中…':'检查更新'}</Action>
      {state.status==='available' && <Action className="primary" disabled={disabled} onClick={install}>下载并重启更新</Action>}
    </section>
  </details>;
}
