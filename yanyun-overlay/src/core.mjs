export const FEED_URL = 'https://codes.yar.gg/';
export const OFFICIAL_SOURCE = 'https://blog.en.uptodown.com/where-winds-meet-uptodown-official/';
export const MAX_BODY = 2_000_000;
export const validCode = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(s);
export const seed = [{code:'wwmUTD10', source:'Uptodown 合作活动', deadline:'2026-12-31', note:'限量；是否可兑换以游戏为准', kind:'official'}];
export const outcomes = ['redeemed','already','expired','skip'];
export const blankState = () => ({version:1, feed:[], manual:[], outcomes:{}, mailChecked:{}, cursor:null, copied:null, syncedAt:null});
export const fixtureCodes = Object.freeze(['TESTSUCCESS','TESTALREADY','TESTEXPIRED','TESTUNKNOWN']);
export const blankFixtureState = () => ({...blankState(), fixture:true});
export function normalizeState(input) {
  if (!input || input.version !== 1) return blankState();
  const cleanRows = (rows) => Array.isArray(rows) ? rows.filter(x=>x && validCode(x.code)).slice(0,2000).map(x=>({code:x.code,source:typeof x.source==='string'?x.source.slice(0,100):'手动导入',kind:x.kind==='community'?'community':'manual'})) : [];
  const cleanOutcomes=Object.fromEntries(Object.entries(input.outcomes||{}).filter(([key,value])=>validCode(key)&&outcomes.includes(value)));
  return {...blankState(), feed:cleanRows(input.feed), manual:cleanRows(input.manual),
    outcomes:cleanOutcomes,
    mailChecked:Object.fromEntries(Object.entries(input.mailChecked||{}).filter(([key,value])=>value===true&&cleanOutcomes[key]==='redeemed')),
    copied:validCode(input.copied)?input.copied:null,
    cursor:validCode(input.cursor)?input.cursor:null,
    syncedAt:typeof input.syncedAt==='string'?input.syncedAt:null};
}
export function parseActiveCodes(html) {
  if (typeof html !== 'string' || html.length>MAX_BODY) throw new Error('兑换码列表过大或无效');
  if (!/Where Winds Meet/i.test(html) || !/code-card/.test(html)) throw new Error('来源页面结构发生变化');
  const rows = [];
  const seen=new Set();
  for(const match of html.matchAll(/<article\b[^>]*\bclass=["']([^"']+)["'][^>]*\bdata-code=["']([^"']+)["'][^>]*>/gi)){
    const classes=match[1].split(/\s+/);
    if(!classes.includes('code-card') || !classes.includes('is-unused') || classes.includes('is-expired'))continue;
    const code=match[2];
    if(validCode(code) && !seen.has(code)){seen.add(code); rows.push({code,source:'社区码表',kind:'community'});}
  }
  if(!rows.length)throw new Error('没有可读取的候选码，已保留之前的列表');
  if(rows.length>1000)throw new Error('兑换码数量异常，已保留之前的列表');
  return rows;
}
export function importText(text) {
  if (typeof text !== 'string' || text.length>100_000) throw new Error('导入内容过大');
  const unique = [...new Set(text.split(/[\r\n\s,，;；]+/).map(s=>s.trim()).filter(validCode))];
  return unique.slice(0,1000).map(code=>({code,source:'手动导入',kind:'manual'}));
}
export function allCodes(state, date = new Date()) {
  if(state.fixture===true)return fixtureCodes.map(code=>({code,source:'离线测试',kind:'fixture',status:state.outcomes[code]||'pending',copied:state.copied===code}));
  const records = new Map();
  // Prefer source spelling and known issuer eligibility over the community spelling.
  for (const row of seed) {
    const day = date.toISOString().slice(0,10);
    if(day <= row.deadline) records.set(row.code,row);
  }
  for (const row of [...state.manual, ...state.feed]) {
    if(seed.some(s=>s.code.toUpperCase()===row.code.toUpperCase())) continue;
    if(!records.has(row.code)) records.set(row.code,row);
  }
  return [...records.values()].map(row=>({...row,status:state.outcomes[row.code]||'pending',copied:state.copied===row.code}));
}
export function queue(state,date) {return allCodes(state,date).filter(row=>row.status==='pending');}
export function currentCode(state,date) {const candidates=queue(state,date);return candidates.find(x=>x.code===state.cursor)||candidates[0]||null;}
export function markOutcome(state, code, outcome) {
  if(!validCode(code)||!outcomes.includes(outcome))throw new Error('无效结果');
  const mailChecked={...state.mailChecked};if(outcome!=='redeemed'||state.outcomes[code]!=='redeemed')delete mailChecked[code];
  return {...state,mailChecked,outcomes:{...state.outcomes,[code]:outcome},cursor:state.cursor===code?null:state.cursor,copied:state.copied===code?null:state.copied};
}
export function markCopied(state,code){if(!validCode(code))throw new Error('无效兑换码');return {...state,copied:code,cursor:code};}
export function undoOutcome(state,code){const next={...state.outcomes},mailChecked={...state.mailChecked};delete next[code];delete mailChecked[code];return {...state,outcomes:next,mailChecked,cursor:code};}
// A successful exchange is distinct from receipt/collection in the game's mailbox.
// Preserve this reminder even after a code disappears from the community feed.
export function pendingMailboxCodes(state) {
  if(state.fixture===true)return [];
  return Object.keys(state.outcomes).filter(code=>validCode(code)&&state.outcomes[code]==='redeemed'&&state.mailChecked?.[code]!==true);
}
export function acknowledgeMailbox(state,codes) {
  if(state.fixture===true)return state;
  const mailChecked={...state.mailChecked};
  for(const code of codes)if(validCode(code)&&state.outcomes[code]==='redeemed')mailChecked[code]=true;
  return {...state,mailChecked};
}
export function updateFeed(state,html,date=new Date()){return {...state,feed:parseActiveCodes(html),syncedAt:date.toISOString()};}
