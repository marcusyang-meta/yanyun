// Combat report generation from decoded battle ledgers (downstream only).
// Insights first, speedrun second, WCL-style Events last. Buff reporting
// prioritizes drum/umbrella/blood-sacrifice windows; 易水 is never reported.
import { BUFF_NAMES, SKILL_NAMES } from './packet-names.generated.mjs';

export const EVENT_TYPES = ['伤害','治疗','承伤','施放','Boss施放','NPC施放','Buff获得','Buff消失','死亡','复活','施放结束'];
export const PRIORITY_BUFFS = [
  { key:'drum', label:'鼓增', ids:[200243,200216,200228,200229,200230], note:'完美打鼓增伤 普通10%/强化15%' },
  { key:'umbrella', label:'伞增', ids:[1058032], note:'增伤·霖 一念浮生20%/12s' },
  { key:'blood', label:'血祭', ids:[1002194], note:'窗口型增伤' },
];
const EXCLUDED_BUFF_IDS = new Set([10208119,10208120,10208121,10208122,10208123]); // 易水/易水歌
const BOSS_NAMES = {24900001:'桃靥剑姬',210000200:'哭坟人·耶律阿不里',91000301:'柏楚玉',75000147:'青'};

const num = v => (typeof v==='number'&&Number.isFinite(v))?v:null;
const ts = s => { const t=Date.parse(s); return Number.isFinite(t)?t/1000:null; };
export function abilityName(id){ return SKILL_NAMES[id]||BUFF_NAMES[id]||null; }
export function buffDisplayName(id){
  for(const p of PRIORITY_BUFFS) if(p.ids.includes(id)) return p.label;
  return BUFF_NAMES[id]||SKILL_NAMES[id]||`Buff ${id}`;
}
const isExcludedBuff = id => EXCLUDED_BUFF_IDS.has(id) || /易水/.test(BUFF_NAMES[id]||'');

export function normalizeBattle(battle, streams={}){
  const clock=battle?.clock||{}, st=battle?.statistics||{};
  const start=ts(clock.startObservedAt), end=ts(clock.endObservedAt);
  const dur=num(st.battleTimer?.durationSeconds) ?? (start!=null&&end!=null?end-start:0);
  const bh=st.bossHealth?.rows||[];
  const tpl=bh[0]?.npcTemplateNo ?? clock.resetConfirmation?.bossTemplate ?? null;
  const bossHash=bh[0]?.actorHash||null;
  const identities=battle?.identities||[];
  const players=identities.map(i=>i.name).filter(Boolean);
  const hash2name=new Map(identities.map(i=>[i.idHash,i.name]));
  const settle={}; for(const a of st.actors||[]) settle[a.name]={damage:Math.round(a.damage||0),heal:Math.round(a.heal||0),absorb:Math.round(a.absorbDmg||0)};
  const healers=new Set(Object.entries(settle).filter(([,a])=>a.heal>0).map(([n])=>n));
  const outcome=clock.endReason==='server-dungeon-finish'?'kill':battle?.status==='interrupted'?'interrupted':dur<20?'trivial':'wipe';
  const actors=[...players]; const faction=players.map(()=>'friendly');
  const npcTpl=new Map();
  for(const r of streams.encounter||[]){
    if(r.kind==='encounter-identity') for(const n of r.npcs||[]) npcTpl.set(n.actorHash,n.npcTemplateNo);
    if(r.kind==='npc-health') npcTpl.set(r.actorHash,r.npcTemplateNo);
  }
  function aidx(hash,hint){
    if(hash2name.has(hash)) return actors.indexOf(hash2name.get(hash));
    let label=hint||null;
    if(!label){
      if(hash===bossHash) label=BOSS_NAMES[tpl]||`Boss ${tpl??''}`.trim();
      else { const t=npcTpl.get(hash); label=t?(BOSS_NAMES[t]||`NPC ${t}`):'NPC·'+String(hash||'??????').slice(0,6); }
    }
    let i=actors.indexOf(label);
    if(i<0){ actors.push(label); faction.push('enemy'); i=actors.length-1; }
    return i;
  }
  const T=r=>{const t=ts(r.observedAt); return t!=null&&start!=null?t-start:null;};
  const rows=[]; // [tDs,type,src,dst,ability,value,extra]
  const evDmg={},taken={},dmgAbility={};
  for(const r of streams.damage||[]){
    const t=T(r); if(t==null||t<-2) continue;
    const srcN=r.sourceActorName,dstN=r.targetActorName;
    const srcP=players.includes(srcN),dstP=players.includes(dstN);
    const amt=r.amount||0,hurt=r.hurt||0,sk=r.rawSkillId||0;
    let typ,val,extra=0;
    if(dstP&&srcP&&healers.has(srcN)){ if(hurt<=0&&amt<=0)continue; typ=1;val=Math.round(hurt);extra=amt-hurt>1?`过量${Math.round(amt-hurt)}`:0; }
    else if(dstP){ typ=2;val=Math.round(hurt);extra=Math.abs(amt-hurt)>1?`原始${Math.round(amt)}`:0; taken[dstN]=(taken[dstN]||0)+hurt; }
    else { typ=0;val=Math.round(amt); if(srcP){evDmg[srcN]=(evDmg[srcN]||0)+amt; (dmgAbility[srcN]??={})[sk]=((dmgAbility[srcN]||{})[sk]||0)+amt;} }
    if(val===0&&amt===0) continue;
    rows.push([Math.round(Math.max(t,0)*10),typ,aidx(r.sourceActorHash,srcN),aidx(r.targetActorHash,dstN),sk,val,extra]);
  }
  const casts={};
  for(const r of streams.action||[]){
    const t=T(r); if(t==null||t<-2||!['cast','end','snapshot'].includes(r.actionKind)) continue;
    const sk=r.rawSkillId||0,srcN=r.sourceActorName,srcP=players.includes(srcN);
    let typ; if(r.actionKind==='end')typ=10; else if(srcP){typ=3;(casts[srcN]??={})[sk]=((casts[srcN]||{})[sk]||0)+1;}
    else if(r.sourceActorHash===bossHash)typ=4; else typ=5;
    const si=aidx(r.sourceActorHash,srcN);
    rows.push([Math.round(Math.max(t,0)*10),typ,si,r.targetActorHash?aidx(r.targetActorHash,r.targetActorName):si,sk,0,0]);
  }
  const intervals=new Map(),open=new Map();
  const buffRows=[...(streams.buff||[])].sort((a,b)=>String(a.observedAt).localeCompare(String(b.observedAt)));
  for(const r of buffRows){
    const t=T(r); if(t==null) continue;
    const bno=r.buffNo; if(!bno||isExcludedBuff(bno)) continue;
    const key=`${r.targetActorHash}|${bno}|${r.buffInstanceHash}`;
    if(r.kind==='apply_candidate'||r.kind==='snapshot'){
      if(!open.has(key)){ open.set(key,{t0:Math.max(t,0),tgt:r.targetActorName,th:r.targetActorHash,bno});
        if(t>=-30) rows.push([Math.round(Math.max(t,0)*10),6,aidx(r.sourceActorHash||r.targetActorHash,r.sourceActorName||r.targetActorName),aidx(r.targetActorHash,r.targetActorName),bno,0,r.durationSeconds?`${Math.round(r.durationSeconds)}s`:0]); }
    } else if(r.kind==='remove_candidate'){
      const o=open.get(key); open.delete(key);
      const tgt=o?.tgt||r.targetActorName||actors[aidx(r.targetActorHash,r.targetActorName)];
      const k=`${tgt}|${bno}`; if(!intervals.has(k))intervals.set(k,[]);
      intervals.get(k).push([o?o.t0:0,Math.max(t,o?o.t0:0)]);
      if(t>=-2) rows.push([Math.round(Math.max(t,0)*10),7,aidx(r.sourceActorHash||r.targetActorHash,r.sourceActorName||r.targetActorName),aidx(r.targetActorHash,r.targetActorName),bno,0,0]);
    }
  }
  for(const o of open.values()){
    const tgt=o.tgt||actors[aidx(o.th,null)]; const k=`${tgt}|${o.bno}`;
    if(!intervals.has(k))intervals.set(k,[]); intervals.get(k).push([o.t0,dur]);
  }
  const deaths=[],alive=new Map(players.map(p=>[p,true]));
  const member=[...(streams.encounter||[])].filter(r=>r.kind==='member-health').sort((a,b)=>String(a.observedAt).localeCompare(String(b.observedAt)));
  for(const r of member){
    const name=hash2name.get(r.actorHash); if(!name||r.currentHp==null)continue;
    const t=T(r); if(t==null||t<0)continue;
    if(alive.get(name)&&r.currentHp<=0){alive.set(name,false);deaths.push({player:name,t:Math.round(t*10)/10,revive_t:null});
      rows.push([Math.round(t*10),8,actors.indexOf(name),actors.indexOf(name),0,0,0]);}
    else if(!alive.get(name)&&r.currentHp>0){alive.set(name,true);
      const d=[...deaths].reverse().find(x=>x.player===name&&x.revive_t==null); if(d)d.revive_t=Math.round(t*10)/10;
      rows.push([Math.round(t*10),9,actors.indexOf(name),actors.indexOf(name),0,0,0]);}
  }
  for(const d of deaths){
    const cand=(streams.damage||[]).filter(r=>r.targetActorName===d.player&&r.hurt>0)
      .map(r=>({t:T(r),skill:r.rawSkillId,hurt:Math.round(r.hurt),src:r.sourceActorName||'NPC'}))
      .filter(r=>r.t!=null&&r.t>=d.t-3&&r.t<=d.t+0.5).sort((a,b)=>b.hurt-a.hurt);
    d.killing=cand.slice(0,3);
  }
  const bossHp=[];
  for(const r of streams.encounter||[]){
    if(r.kind!=='npc-health'||r.npcTemplateNo!==tpl||!r.maxHp)continue;
    const t=T(r); if(t!=null&&t>=-5&&t<=dur+5) bossHp.push([Math.round(Math.max(t,0)*10)/10,Math.round(r.currentHp/r.maxHp*1000)/10]);
  }
  bossHp.sort((a,b)=>a[0]-b[0]);
  const crossings={}; for(const pct of [75,50,25]){const hit=bossHp.find(([,p])=>p<=pct);crossings[pct]=hit?hit[0]:null;}
  const buffCov=[];
  for(const [k,ivs] of intervals){
    const [tgt,bnoS]=k.split('|'); const bno=Number(bnoS);
    if(!players.includes(tgt)||isExcludedBuff(bno))continue;
    const merged=[];
    for(const [a0,b0] of [...ivs].sort((x,y)=>x[0]-y[0])){
      const a=Math.max(a0,0),b=Math.min(b0,dur); if(b<=a)continue;
      if(merged.length&&a<=merged[merged.length-1][1])merged[merged.length-1][1]=Math.max(merged[merged.length-1][1],b);
      else merged.push([a,b]);
    }
    const cov=merged.reduce((s,[a,b])=>s+b-a,0); if(cov<3)continue;
    const gaps=[];let cur=0;
    for(const [a,b] of merged){if(a-cur>2)gaps.push([Math.round(cur*10)/10,Math.round(a*10)/10]);cur=Math.max(cur,b);}
    if(dur-cur>2)gaps.push([Math.round(cur*10)/10,Math.round(dur*10)/10]);
    buffCov.push({target:tgt,buff:bno,name:buffDisplayName(bno),cov_pct:dur?Math.round(cov/dur*1000)/10:0,
      intervals:merged.map(([a,b])=>[Math.round(a*10)/10,Math.round(b*10)/10]),gaps});
  }
  buffCov.sort((a,b)=>b.cov_pct-a.cov_pct);
  rows.sort((a,b)=>a[0]-b[0]);
  const teamDmg=Object.values(settle).reduce((s,a)=>s+a.damage,0);
  return {id:battle?.id||null,tpl,boss:BOSS_NAMES[tpl]||`Boss ${tpl??'未知'}`,start:clock.startObservedAt||null,
    dur:Math.round(dur*10)/10,outcome,end_reason:clock.endReason||null,
    boss_end_pct:bh[0]?.maxHp?Math.round(bh[0].currentHp/bh[0].maxHp*1000)/10:null,
    players,actors,faction,healers:[...healers],settle,team_dps:dur?Math.round(teamDmg/dur):0,
    ev_dmg:evDmg,taken,deaths,crossings,boss_hp:bossHp,buff_cov:buffCov,rows,
    top_dmg_ability:Object.fromEntries(Object.entries(dmgAbility).map(([n,c])=>[n,Object.entries(c).map(([s,v])=>({skill:Number(s),amt:Math.round(v)})).sort((a,b)=>b.amt-a.amt).slice(0,10)])),
    casts:Object.fromEntries(Object.entries(casts).map(([n,c])=>[n,Object.entries(c).map(([s,v])=>({skill:Number(s),n:v})).sort((a,b)=>b.n-a.n).slice(0,15)]))};
}

export function phaseWindow(fight,phase){
  if(!phase||phase==='all')return [0,fight.dur];
  const c=fight.crossings||{};
  const bounds={p1:[0,c[75]??fight.dur],p2:[c[75]??0,c[50]??fight.dur],p3:[c[50]??0,c[25]??fight.dur],p4:[c[25]??0,fight.dur]};
  return bounds[phase]||[0,fight.dur];
}
export function segments(fight){
  const c=fight.crossings||{}; if(c[75]==null)return null;
  const pts=[0,c[75],c[50],c[25],fight.dur];
  if(pts.some(p=>p==null))return null;
  return [0,1,2,3].map(i=>({label:['100–75%','75–50%','50–25%','25–0%'][i],seconds:Math.round((pts[i+1]-pts[i])*10)/10}));
}
function windowCoverage(intervals,[w0,w1]){
  if(w1<=w0)return null;
  let cov=0; for(const [a,b] of intervals)cov+=Math.max(0,Math.min(b,w1)-Math.max(a,w0));
  return Math.round(cov/(w1-w0)*1000)/10;
}
export function burstWindow(fight){
  // Highest team-damage 30s window from type-0 rows (10s buckets, sliding 3).
  const buckets=new Map();
  for(const r of fight.rows){ if(r[1]!==0)continue; const b=Math.floor(r[0]/100); buckets.set(b,(buckets.get(b)||0)+r[5]); }
  let best=null;
  for(const b of buckets.keys()){
    const v=(buckets.get(b)||0)+(buckets.get(b+1)||0)+(buckets.get(b+2)||0);
    if(!best||v>best.v)best={b,v};
  }
  return best?[best.b*10,Math.min(fight.dur,best.b*10+30)]:[0,Math.min(30,fight.dur)];
}
export function priorityBuffReport(fight){
  const burst=burstWindow(fight);
  return PRIORITY_BUFFS.map(p=>{
    const lanes=fight.buff_cov.filter(b=>p.ids.includes(b.buff));
    const byTarget={};
    for(const name of fight.players){
      const mine=lanes.filter(b=>b.target===name);
      if(!mine.length){byTarget[name]=null;continue;}
      const ivs=mine.flatMap(b=>b.intervals);
      byTarget[name]={cov_pct:windowCoverage(ivs,[0,fight.dur]),burst_pct:windowCoverage(ivs,burst),
        gaps:mine.flatMap(b=>b.gaps)};
    }
    const present=Object.values(byTarget).filter(Boolean);
    return {...p,burst,byTarget,
      avg_cov:present.length?Math.round(present.reduce((s,x)=>s+x.cov_pct,0)/present.length*10)/10:null,
      avg_burst:present.length?Math.round(present.reduce((s,x)=>s+x.burst_pct,0)/present.length*10)/10:null,
      missing:fight.players.filter(n=>!byTarget[n])};
  });
}
export function buildInsights(fights){
  const kills=fights.filter(f=>f.outcome==='kill');
  const byBoss={}; for(const f of fights)(byBoss[f.boss]??=[]).push(f);
  const carry={};
  for(const f of kills)for(const [n,a] of Object.entries(f.settle)){
    (carry[n]??={dps:[],heal:[]}); if(f.dur)carry[n].dps.push(a.damage/f.dur); carry[n].heal.push(a.heal);
  }
  const ranking=Object.entries(carry).map(([name,v])=>({name,
    avg_dps:Math.round(v.dps.reduce((s,x)=>s+x,0)/Math.max(1,v.dps.length)),
    avg_heal:Math.round(v.heal.reduce((s,x)=>s+x,0)/Math.max(1,v.heal.length))}))
    .sort((a,b)=>b.avg_dps-a.avg_dps);
  const deaths=fights.flatMap(f=>f.deaths.map(d=>({...d,boss:f.boss,fight:f.id})));
  const speedrun=Object.entries(byBoss).map(([boss,list])=>{
    const ks=list.filter(f=>f.outcome==='kill'&&segments(f));
    if(!ks.length)return {boss,kills:0};
    const best=Math.min(...ks.map(f=>f.dur));
    const splice=[0,1,2,3].map(i=>Math.min(...ks.map(f=>segments(f)[i].seconds)));
    const theoretical=Math.round(splice.reduce((s,x)=>s+x,0)*10)/10;
    const slowest=ks.map(f=>({dur:f.dur,segs:segments(f)})).sort((a,b)=>a.dur-b.dur)[0];
    const worstSeg=splice.map((s,i)=>({i,delta:Math.round((slowest.segs[i].seconds-s)*10)/10,label:slowest.segs[i].label}))
      .sort((a,b)=>b.delta-a.delta)[0];
    return {boss,kills:ks.length,best,theoretical,savable:Math.round((best-theoretical)*10)/10,worstSeg,
      segments:slowest.segs};
  });
  const buffs=kills.map(f=>({boss:f.boss,dur:f.dur,report:priorityBuffReport(f)}));
  return {total:fights.length,kills:kills.length,ranking,deaths,speedrun,buffs,
    resets:fights.filter(f=>f.outcome!=='kill'&&f.dur>=40&&f.dur<=80&&!f.deaths.length).length};
}

// ---- WCL Events query engine ----
export function queryEvents(fight,scope={}){
  const {source=null,target=null,side='all',phase='all',from=null,to=null,
    types=null,ability=null,minAmount=null,search='',saved=[]}=scope;
  let [w0,w1]=phaseWindow(fight,phase);
  if(from!=null)w0=Math.max(w0,from); if(to!=null)w1=Math.min(w1,to);
  const q=search.trim().toLowerCase();
  const rows=fight.rows.filter(r=>{
    const t=r[0]/10; if(t<w0||t>w1)return false;
    if(source!=null&&r[2]!==source)return false;
    if(target!=null&&r[3]!==target)return false;
    if(side==='friendlies'&&fight.faction[r[2]]!=='friendly')return false;
    if(side==='enemies'&&fight.faction[r[2]]!=='enemy')return false;
    if(types?.length&&!types.includes(r[1]))return false;
    if(ability!=null&&r[4]!==ability)return false;
    if(minAmount!=null&&Math.abs(r[5])<minAmount)return false;
    if(q){
      const hay=`${fight.actors[r[2]]} ${fight.actors[r[3]]} ${abilityName(r[4])||''} ${r[4]} ${EVENT_TYPES[r[1]]}`.toLowerCase();
      if(!hay.includes(q))return false;
    }
    for(const s of saved){ if(!matchSaved(fight,r,s))return false; }
    return true;
  });
  const total=rows.reduce((s,r)=>s+(r[1]<=2?r[5]:0),0);
  return {rows,total,count:rows.length,window:[w0,w1]};
}
function matchSaved(fight,r,s){
  if(s.type!=null&&r[1]!==s.type)return false;
  if(s.source!=null&&r[2]!==s.source)return false;
  if(s.target!=null&&r[3]!==s.target)return false;
  if(s.ability!=null&&r[4]!==s.ability)return false;
  if(s.minAmount!=null&&Math.abs(r[5])<s.minAmount)return false;
  if(s.text){const hay=`${fight.actors[r[2]]} ${fight.actors[r[3]]} ${abilityName(r[4])||''} ${r[4]}`.toLowerCase();
    if(!hay.includes(s.text.toLowerCase()))return false;}
  return true;
}
export function abilityBreakdown(fight,ability,scope={}){
  const {rows}=queryEvents(fight,{...scope,ability});
  const bySource={},byTarget={}; let total=0,max=0,hits=0;
  for(const r of rows){ if(r[1]>2)continue; hits++;total+=r[5];max=Math.max(max,r[5]);
    bySource[fight.actors[r[2]]]=(bySource[fight.actors[r[2]]]||0)+r[5];
    byTarget[fight.actors[r[3]]]=(byTarget[fight.actors[r[3]]]||0)+r[5]; }
  const sort=o=>Object.entries(o).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
  return {ability,name:abilityName(ability)||`技能 ${ability}`,hits,total,
    avg:hits?Math.round(total/hits):0,max,bySource:sort(bySource),byTarget:sort(byTarget)};
}
export function buildReport(payload){
  const fights=(payload?.battles||[]).map(b=>normalizeBattle(b.battle,b.streams||{}))
    .sort((a,b)=>String(a.start).localeCompare(String(b.start)));
  fights.forEach((f,i)=>{f.idx=i+1;});
  return {fights,insights:buildInsights(fights),generated_at:payload?.generated_at||null,
    limits:'抓包接收时刻基准；buff 归因未就绪，无 rDPS；无装备/天赋快照与站位回放。'};
}
