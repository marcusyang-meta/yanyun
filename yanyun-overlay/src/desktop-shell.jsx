import React,{useEffect,useState} from 'react';
import {SideNav,SideNavHeading,SideNavItem,SideNavSection} from '@astryxdesign/core/SideNav';
import {SegmentedControl,SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Icon} from '@astryxdesign/core/Icon';
import {Button} from '@astryxdesign/core/Button';
import {BookOpenIcon,GiftIcon,UserGroupIcon,ChartBarIcon,SunIcon,MoonIcon,ComputerDesktopIcon,MinusIcon,XMarkIcon} from '@heroicons/react/24/outline';
import {validAppearance} from './desktop-theme.mjs';
const destinations=[
 {key:'companion',label:'游戏 Companion',short:'游戏助手',icon:ChartBarIcon},
 {key:'guide',label:'副本攻略',short:'副本攻略',icon:BookOpenIcon},
 {key:'groups',label:'双十组队',short:'双十组队',icon:UserGroupIcon},
 {key:'codes',label:'兑换码助手',short:'兑换码',icon:GiftIcon},
];
function useWide(){
 const [wide,setWide]=useState(()=>typeof window==='undefined'||window.innerWidth>=760);
 useEffect(()=>{const update=()=>setWide(window.innerWidth>=760);window.addEventListener('resize',update);return()=>window.removeEventListener('resize',update)},[]);
 return wide;
}
function AppearanceToggle({value,onChange}){
 return <SegmentedControl label="外观" value={value} onChange={v=>{if(validAppearance(v))onChange(v)}} size="sm" layout="fill" className="desktop-appearance">
  <SegmentedControlItem value="light" label="浅色" isLabelHidden icon={<Icon icon={SunIcon} size="sm"/>}/>
  <SegmentedControlItem value="dark" label="深色" isLabelHidden icon={<Icon icon={MoonIcon} size="sm"/>}/>
  <SegmentedControlItem value="system" label="跟随系统" isLabelHidden icon={<Icon icon={ComputerDesktopIcon} size="sm"/>}/>
 </SegmentedControl>;
}
export function DesktopShell({tab,native,appearance,onAppearance,onTab,locked,fixtureMode,windowAction,children,toolbar,footer}){
 const wide=useWide();
 const drag=native?{'data-tauri-drag-region':true}:{};
 const disabled=k=>k!==tab&&(locked||(fixtureMode&&k==='groups'));
 const change=k=>{if(k!==tab&&!disabled(k))onTab(k)};
 const active=destinations.find(d=>d.key===tab);
 return <div className="shell">
   <header className="desktop-titlebar" {...drag}>
    <div className="desktop-title-label" {...drag}><span className="logo mini">燕</span><b {...drag}>燕云 Companion</b><span className="desktop-title-divider">/</span><span {...drag}>{active?.short}</span>{fixtureMode&&<span className="desktop-mini-tag">离线测试</span>}</div>
    <div className="desktop-window-controls">
     {!wide&&<AppearanceToggle value={appearance} onChange={onAppearance}/>}
     {native&&<><Button label="最小化" icon={<Icon icon={MinusIcon} size="sm"/>} isIconOnly variant="ghost" size="sm" onClick={()=>windowAction('minimize')}/><Button label="关闭" icon={<Icon icon={XMarkIcon} size="sm"/>} isIconOnly variant="ghost" size="sm" onClick={()=>windowAction('close')}/></>}
    </div>
   </header>
   {!wide&&<nav className="desktop-mobile-nav" aria-label="应用导航">
    {destinations.map(d=><button key={d.key} aria-label={d.label} aria-current={tab===d.key?'page':undefined} disabled={disabled(d.key)} onClick={()=>change(d.key)}><Icon icon={d.icon} size="sm"/><span>{d.short}</span></button>)}
   </nav>}
   <div className={'desktop-body '+(!wide?'desktop-body-compact':'')}>
    {wide&&<SideNav className="desktop-sidenav app-sidenav" header={<SideNavHeading heading="燕云 Companion" subheading="国际服 · 桌面助手" icon={<span className="logo">燕</span>}/>} footer={<div className="desktop-sidebar-footer"><span>外观</span><AppearanceToggle value={appearance} onChange={onAppearance}/></div>}>
     <SideNavSection title="游戏工具">
      {destinations.map(d=><SideNavItem key={d.key} label={d.label} icon={<Icon icon={d.icon} size="sm" color="inherit"/>} isSelected={tab===d.key} isDisabled={disabled(d.key)} onClick={()=>change(d.key)}/>)}
     </SideNavSection>
    </SideNav>}
    <div className="desktop-content">
      <main className="desktop-main">
       {toolbar&&<div className="desktop-toolbar">{toolbar}</div>}
       {children}
      </main>
      <footer className="desktop-footer">{footer}</footer>
    </div>
   </div>
 </div>;
}
