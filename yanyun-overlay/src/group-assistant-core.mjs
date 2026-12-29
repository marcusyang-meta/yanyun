// Anonymous, capability-scoped public grouping projection; never any mutation,
// authenticated role lookup, member identities, or game-side automation.
export const GROUP_ORIGIN = 'https://yanyun.app';
export const GROUP_API = GROUP_ORIGIN + '/graphql';
export const GROUP_QUERY = 'query CompanionSharedGrouping($code: String!) { sharedGrouping(code: $code) { exists guildName title type startsAt status occupiedCount maxSlots seats { index occupied } } }';
const SHORT_CODE = /^[0-9A-Za-z]{7}$/;
const MAX_RESPONSE = 100000;
export const TEN_SEATS = 10;
export const GROUP_STATUSES = {open:'开放报名',closed:'已关闭',completed:'已完成',draft:'草稿'};

export function parseShareCode(value) {
  const text = String(value ?? '').trim();
  if (SHORT_CODE.test(text)) return text;
  if (!text || text.length > 512) return null;
  try {
    const url = new URL(text);
    // Only real service routes, not arbitrary links, query params or redirects.
    if (url.origin !== GROUP_ORIGIN || url.username || url.password || url.search || url.hash) return null;
    const code = /^\/(?:c|s)\/([0-9A-Za-z]{7})\/?$/.exec(url.pathname)?.[1];
    return code || null;
  } catch { return null; }
}
export function signupUrl(code) {
  return SHORT_CODE.test(String(code ?? '')) ? GROUP_ORIGIN + '/c/' + code : GROUP_ORIGIN + '/';
}
export function cleanText(value, max = 100) {
  return Array.from(String(value ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/gu, ' ').trim()).slice(0,max).join('');
}
export function parseSharedGrouping(payload, code) {
  if (!SHORT_CODE.test(String(code ?? ''))) throw Error('报名链接格式错误');
  if (payload?.errors?.length) throw Error('报名服务暂不可用');
  const grouping = payload?.data?.sharedGrouping;
  if (!grouping || grouping.exists !== true) throw Error('车队不存在、未公开分享或已解散');
  // The service projects only the public face by share code. Do not request or
  // retain any private roster details, nor attempt a member-only query.
  if (grouping.type !== 'ACTIVITY' || grouping.maxSlots !== TEN_SEATS) throw Error('此链接不是双十（10 人）车队');
  const occupied = grouping.occupiedCount;
  if (!Number.isInteger(occupied) || occupied < 0 || occupied > TEN_SEATS) throw Error('车队人数异常');
  if (!Object.hasOwn(GROUP_STATUSES, grouping.status) || grouping.status === 'draft') throw Error('车队状态异常或未公开');
  if (!Array.isArray(grouping.seats) || grouping.seats.length !== TEN_SEATS) throw Error('座位数据异常');
  const seats = [...grouping.seats].sort((a,b) => a.index - b.index);
  if (seats.some((seat,index) => seat.index !== index || typeof seat.occupied !== 'boolean') ||
      seats.filter(s => s.occupied).length !== occupied) throw Error('车队座位或人数不一致，请刷新');
  return {
    source:'share', code, title:cleanText(grouping.title,100) || '双十车',
    guildName:cleanText(grouping.guildName,60), startsAt:cleanText(grouping.startsAt,80),
    status:grouping.status, occupied, seats:seats.map(s=>s.occupied)
  };
}
export async function loadSharedGrouping(fetcher, code, options={}) {
  if (!SHORT_CODE.test(String(code ?? ''))) throw Error('请填分享链接（yanyun.app/c/… 或 /s/…）');
  const res = await fetcher(GROUP_API,{
    method:'POST', headers:{'content-type':'application/json','x-locale':'zh-CN'}, credentials:'omit',
    maxRedirections:0, connectTimeout:10000, signal:options.signal ?? AbortSignal.timeout(15000),
    body:JSON.stringify({operationName:'CompanionSharedGrouping',query:GROUP_QUERY,variables:{code}}),
  });
  if (!res.ok) throw Error('报名服务暂不可用（HTTP '+res.status+'）');
  const len = Number(res.headers?.get('content-length'));
  if (len > MAX_RESPONSE) throw Error('报名数据异常');
  const body = await res.text();
  if (body.length > MAX_RESPONSE) throw Error('报名数据异常');
  let json; try { json = JSON.parse(body); } catch { throw Error('报名服务返回异常'); }
  return parseSharedGrouping(json, code);
}
export function manualGrouping({title, startsAt, occupied}) {
  const raw = String(occupied ?? '').trim();
  if (!/^\d{1,2}$/.test(raw) || Number(raw) > TEN_SEATS) return null;
  return {source:'manual', code:null, title:cleanText(title,100)||'双十车', guildName:'', startsAt:cleanText(startsAt,80), status:'open',occupied:Number(raw), seats:null};
}
export function localStart(startsAt, locale='zh-CN', timeZone) {
  const text=cleanText(startsAt,80);
  if (!text) return '时间待定';
  // Server stores starts_at_utc as epoch seconds; old rows are plain text.
  // No guessing the timezone of old text.
  if (/^\d{10}$/.test(text)) {
    const d=new Date(Number(text)*1000);
    try { return new Intl.DateTimeFormat(locale, {
      month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short',
      ...(timeZone ? {timeZone} : {})
    }).format(d); } catch { return text; }
  }
  return text;
}
export function groupingCountdown(startsAt, now=Date.now()) {
  if (!/^\d{10}$/.test(String(startsAt ?? ''))) return null;
  const delta=Number(startsAt)*1000-now;
  if (delta <=0) return '计划开车时间已到';
  const minutes=Math.ceil(delta/60000);
  if (minutes<60) return '距离计划开车 '+minutes+' 分钟';
  const hours=Math.floor(minutes/60), rest=minutes%60;
  return '距离计划开车 '+hours+' 小时'+(rest?' '+rest+' 分钟':'');
}
// A stale open record is not evidence the group is still recruiting.
// Allow ordinary delays for a current car, but after 30 minutes require
// the organizer to update the schedule; offline manual entries stay explicit.
export function expiredRecruitment(group,now=Date.now()) {
  return group?.source!=='manual' && /^\d{10}$/.test(String(group?.startsAt??'')) &&
    now-Number(group.startsAt)*1000>30*60000;
}
export function canRecruit(group,now=Date.now()) {
  return Boolean(group?.status==='open' && Number.isInteger(group.occupied) &&
    group.occupied>=0 && group.occupied<TEN_SEATS && !expiredRecruitment(group,now));
}
export function buildRecruit(group,{requirements='', leader='', link=false, timeZone, now=Date.now()}={}) {
  if (!canRecruit(group,now)) return '';
  const detail=cleanText(requirements,80), contact=cleanText(leader,24);
  const parts=['【双十】'+cleanText(group.title,40),localStart(group.startsAt,'zh-CN',timeZone),
    '已报 '+group.occupied+'/10，缺 '+(TEN_SEATS-group.occupied)+' 人'];
  if (detail) parts.push(detail);
  if(contact) parts.push('车头 '+contact);
  // Website sign-up occupancy is not in-game party occupancy.
  parts.push('有意请私聊/申请');
  if (link && group.source==='share') parts.push(signupUrl(group.code));
  return parts.join('｜');
}
export function buildJoin(group,{role='', character='', timeZone, now=Date.now()}={}) {
  if (!canRecruit(group,now)) return '';
  const roleText=cleanText(role,24), name=cleanText(character,24);
  const parts=['你好，想报名'+cleanText(group.title,40)+'双十车',localStart(group.startsAt,'zh-CN',timeZone)];
  if (name) parts.push('角色 '+name);
  if (roleText) parts.push('流派/职责 '+roleText);
  parts.push('还有位置的话麻烦拉一下，谢谢！');
  return parts.join('｜');
}
