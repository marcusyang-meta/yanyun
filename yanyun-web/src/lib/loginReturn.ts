// Reconstruct personal destinations rather than replaying arbitrary URL
// parameters (including accountflow, actions, drafts or nested redirects).
export function personalLoginReturn(search: string, legacyTool?: 'gear' | 'dex') {
  const input = new URLSearchParams(search);
  const tab = legacyTool ?? input.get('tab');
  if (!tab || !['tools', 'gear', 'dex', 'guilds', 'find', 'account', 'my-cars', 'logs', 'lobby'].includes(tab)) return '/';
  const target = new URLSearchParams({ tab });
  const keep = (key: string, pattern: RegExp) => {
    const value = input.get(key);
    if (value && pattern.test(value)) target.set(key, value);
  };
  if (tab === 'lobby' && input.get('mine') === '1') {
    target.set('mine', '1');
    keep('ride', /^[0-9a-f-]{36}$/);
    keep('after', /^\d{10}:[0-9a-f-]{36}$/);
  }
  if (tab === 'tools') keep('calculator', /^quick$/);
  if (tab === 'gear') {
    keep('sect', /^[A-Za-z0-9_-]{1,80}$/);
    if (target.has('sect')) keep('section', /^(bis|affix|rot|rate|tiaolv|grad)$/);
  }
  if (tab === 'dex') {
    keep('dungeon', /^[1-9]\d{0,18}$/);
    keep('boss', /^[1-9]\d{0,18}$/);
    if (target.has('boss')) keep('section', /^(mech|talent)$/);
  }
  return '/?' + target;
}

export function privacyLoginReturn(search: string, hash: string) {
  const source = new URLSearchParams(search).get('src');
  const query = source && /^[a-zA-Z0-9_-]{1,64}$/.test(source) ? '?src=' + source : '';
  return '/privacy' + query + (/^#s[1-9]\d*$/.test(hash) ? hash : '');
}
