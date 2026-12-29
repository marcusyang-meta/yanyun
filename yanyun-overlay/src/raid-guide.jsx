import {Action,Surface} from './astryx-primitives.jsx';
import React,{useMemo,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import catalog from './raid-catalog.generated.json';
import {guides,packAliases} from './raid-guide-content.mjs';
import './raid-guide.css';
const roles={tank:'坦克',heal:'治疗',dps:'输出'};
const groupOrder=["Rouge & Rite","Compass & Chime","Pincer Paws","Horizon's Chart","Liminal Ascension","Gilded Wolf","Dream Jinming Pool","Ye Wanshan"];
const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·'’&-]/g,'');
export function matchesRaid(boss,filter,query){
 const pack=catalog.packs[boss],g=guides[boss];
 if(!pack||!g)return false;
 if(filter!=='all'&&!pack.startsWith(filter+' 人')&&!pack.startsWith('5 / 10 人'))return false;
 return !normalize(query)||normalize([boss,g.zh,pack,packAliases[labelPack(boss)]||'',g.summary,...catalog.rules.filter(r=>r.boss===boss).map(r=>r.cue)].join(' ')).includes(normalize(query));
}
function labelPack(boss){return catalog.packs[boss].split(' · ')[1]}
export function RaidGuidePanel({initialBoss,onBack,native=false}){
 const [sourceError,setSourceError]=useState('');
 async function openSource(url){try{await invoke('companion_open_guide_source',{url});setSourceError('')}catch{setSourceError('无法打开来源，请检查默认浏览器。')}}
 const [filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[selected,setSelected]=useState(()=>guides[initialBoss]?initialBoss:null),[role,setRole]=useState('all'),[expanded,setExpanded]=useState(false);
 const list=useMemo(()=>Object.keys(guides).filter(b=>matchesRaid(b,filter,query)),[filter,query]);
 const current=list.includes(selected)?selected:list[0];
 const g=guides[current], rules=catalog.rules.filter(r=>r.boss===current), phase=catalog.phases[current]||{}, windows=catalog.windows[current]||{};
 const shared=catalog.rules.filter(r=>r.boss==='*');
 return <div className="guide-page">
  <div className="heading"><div><div className="eyebrow">DUNGEON JOURNAL · GLOBAL</div><h1>副本攻略</h1><p>5 / 10 人副本 · 开荒前准备 · 机制处理 · 分职业职责。</p></div><span className="guide-count">{Object.keys(guides).length} Boss · 离线可查</span></div>
  <div className="guide-filter"><div role="group" aria-label="副本人数">{[['all','全部'],['5','5 人剑试'],['10','10 人侠境']].map(([k,t])=><Action key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{t}</Action>)}</div><input aria-label="搜索副本攻略" placeholder="搜索 Boss / 副本 / 技能…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
  <div className="guide-layout"><nav className="guide-nav" aria-label="副本 Boss">
    {groupOrder.map(pack=>{const entries=list.filter(b=>labelPack(b)===pack);return entries.length?<section key={pack}><h3>{packAliases[pack]||pack}{packAliases[pack]&&<small className="guide-pack-en">{pack}</small>}</h3>{entries.map(b=><Action key={b} aria-current={current===b?'true':undefined} onClick={()=>{setSelected(b);setExpanded(false)}}><span>{guides[b].zh}</span><small>{b}</small></Action>)}</section>:null})}
    {!list.length&&<p className="note">没有匹配的 Boss。<Action onClick={()=>{setQuery('');setFilter('all')}}>清除筛选</Action></p>}
  </nav>
  {g?<article className="guide-detail" aria-label="Boss 攻略">
   <div className="guide-intro"><div className="eyebrow">{catalog.packs[current]}{packAliases[labelPack(current)]?' · '+packAliases[labelPack(current)]:''}</div><h2>{g.zh}</h2><p className="guide-english">{current}</p><p>{g.summary}</p><span className="guide-chip">{rules.length} 条 DBM 可见提示</span><span className="guide-chip">社区资料 · 非官方</span></div>
   <section className="guide-card"><h3>开打前</h3><p>{g.prep}</p><div className="guide-danger"><strong>最容易翻车</strong><p>{g.wipe}</p></div></section>
   <section className="guide-card"><h3>机制阶段 / 应对</h3><p className="note">以下按关键机制组织，并非固定出招顺序或血量阈值。以游戏读条、阶段和难度为准。</p>
    <ol className="guide-stages">{g.phases.map((p,i)=><li key={p.title}><span className="guide-step">{i+1}</span><div><h4>{p.title}</h4>{p.cue&&<span className="guide-cue">{p.cue}</span>}<p>{p.description}</p>{p.cue&&rules.some(r=>r.cue===p.cue)&&<small className="guide-dbm">已关联 DBM 可见机制{phase[p.cue]?' · 阶段锚点':''}</small>}</div></li>)}</ol>
   </section>
   <section className="guide-card"><h3>我的职责</h3><div className="guide-role" role="group" aria-label="攻略职业">{[['all','全队'],...Object.entries(roles)].map(([r,t])=><Action aria-pressed={role===r} key={r} onClick={()=>setRole(r)}>{t}</Action>)}</div><p className="note">推荐分工，实际以队长安排和游戏点名为准。</p>{Object.entries(roles).filter(([r])=>role==='all'||role===r).map(([r,t])=><div className="guide-role-row" key={r}><b>{t}</b><p>{g.roles[r]}</p></div>)}</section>
   <section className="guide-card"><h3>DBM 提醒对照 <span>{rules.length}</span></h3><p className="note">与原生规则同源：识别到对应英文提示才触发；跨场预测需本机同一副本上下文校准，攻略不会产生虚构计时。</p><div className="guide-mechanics">{rules.map(r=><div key={r.cue} className="guide-mechanic"><div><strong>{r.cue}</strong><small>{r.action}</small></div><div>{phase[r.cue]&&<span className="guide-chip">{phase[r.cue]}</span>}{windows[r.cue]&&<span className="guide-chip">≈{windows[r.cue].ms/1000}s {windows[r.cue].label}</span>}</div></div>)}</div>
   {g.extra.length>0&&<><h4>攻略补充 · 未配置自动提醒</h4>{g.extra.map(x=><div className="guide-mechanic" key={x.cue}><div><strong>{x.cue}</strong><small>{x.description}</small></div><span className="guide-chip muted">手动看提示</span></div>)}</>}
   <Action className="subtle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'收起':'展开'}通用挑战提示（{shared.length}）</Action>{expanded&&<div className="guide-mechanics">{shared.map(r=><div className="guide-mechanic" key={r.cue}><div><strong>{r.cue}</strong><small>{r.action}</small></div><span className="guide-chip muted">仅适用出现该提示的模式</span></div>)}</div>}
   </section>
   <section className="guide-card guide-sources"><h3>参考与适用范围</h3><p className="note">2026-12-28 核对的国际服社区资料；不是所有 Boss、难度或机制已覆盖，未经完整实战验证，攻略与自动识别覆盖不同。无固定 HP / 秒数资料的机制不会编造。</p>{g.sources.map((s,i)=>{const label=(i===0?'技能提示参考':'详细玩法参考')+' · '+new URL(s).hostname+' ↗';return native?<Action key={s} className="subtle guide-source-link" onClick={()=>openSource(s)}>{label}</Action>:<a key={s} href={s} target="_blank" rel="noopener noreferrer">{label}</a>})}{sourceError&&<p role="alert">{sourceError}</p>}<Action className="subtle" onClick={onBack}>返回游戏 Companion</Action></section>
  </article>:<div className="guide-card"><h2>未找到攻略</h2><p>试试英文 Boss 名称，或清除人数筛选。</p></div>}
  </div>
 </div>;
}
