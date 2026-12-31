import {SearchInput} from './components/SearchInput';
import {ErrorBoundary} from './components/ErrorBoundary';
import {settingsPanel} from '../shared/navigation';
import {WidgetBoard} from './features/appearance/WidgetBoard';
import {chromeGeometry,topTabs} from '../shared/layout';
import {resolveStudio} from '../shared/studio';
import {StudioAtmosphere} from './features/appearance/StudioAtmosphere';
import {StudioTokens} from './features/appearance/StudioTokens';
import {BrowserToolbar} from './features/appearance/BrowserToolbar';
import {CommandPalette} from './features/productivity/CommandPalette';
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon, IconButton, SiteMark, type IconName } from './components/Controls';
import { send, useBrowser } from './store';
import type { Panel, Snapshot, Tab } from '../shared/types';
import type { Settings } from '../shared/schema';
import { resolveWallpaperSrc } from './webBridge';
import {TabStrip,WorkspaceSidebar} from './features/organization/TabNavigation';
import {SplitView,PanePlaceholder} from './features/splitView/SplitView';
import {PermissionDialog} from './features/privacy/PermissionDialog';
import {useDebouncedValue} from './hooks/useDebouncedValue';
import {displayDomain as domain, downloadTextFile, formatBytes as bytes} from '../shared/format';
import {exportBookmarksHtml, parseBookmarksHtml} from '../shared/bookmarksHtml';
import {SIDEBAR_MODULES} from '../shared/presets';
import {BookmarksBar} from './components/BookmarksBar';
import {QuickControls} from './components/QuickControls';
import {CustomTokens} from './components/CustomTokens';
import {StatusStrip} from './components/StatusStrip';
import {StartSpecialWidgets} from './components/FocusTimerCard';
import {NewTabCustomizer, ORNAMENT_CHAR} from './components/NewTabCustomizer';
import {MEditFrame, MEditToolbar} from './components/MouseEdit';
import {resolveCustomSearchInput, useBrowserPrefs, type BrowserPrefs, type NewTabSectionId} from './features/settings/browserPrefs';

const SettingsCenter = lazy(() => import('./features/settings/SettingsCenter').then(m => ({ default: m.SettingsCenter })));

const PerformancePage = lazy(() => import('./PerformancePage').then(m => ({ default: m.PerformancePage })));
const ExtensionsPage = lazy(() => import('./features/extensions/ExtensionsPage').then(m => ({ default: m.ExtensionsPage })));
const LearningPage = lazy(() => import('./features/learning/LearningPage').then(m => ({ default: m.LearningPage })));
const StudioPage = lazy(() => import('./features/appearance/StudioPage').then(m => ({ default: m.StudioPage })));
const VaultPage = lazy(() => import('./features/vault/VaultPage').then(m => ({ default: m.VaultPage })));
const DeveloperPage = lazy(() => import('./features/developer/DeveloperPage').then(m => ({ default: m.DeveloperPage })));
const ReaderPage = lazy(() => import('./features/productivity/ReaderPage').then(m => ({ default: m.ReaderPage })));
const ProductivityPage = lazy(() => import('./features/productivity/ProductivityPage').then(m => ({ default: m.ProductivityPage })));
const PrivacyPage = lazy(() => import('./features/privacy/PrivacyPage').then(m => ({ default: m.PrivacyPage })));
const OrganizationPage = lazy(() => import('./features/organization/OrganizationPage').then(m => ({ default: m.OrganizationPage })));
const SessionsPage = lazy(() => import('./features/organization/OrganizationPage').then(m => ({ default: m.SessionsPage })));

function ResponsiveBar({state}:{state:Snapshot}){
  const size=state.developer.responsive;
  if(!size)return null;
  return <div className="responsive-bar"><strong>Responsive preview · {size.width} × {size.height}</strong><button onClick={()=>void send({type:'panel',value:'developer'})}>Preview settings</button><button onClick={()=>void send({type:'responsive',size:null})}>Exit responsive preview <Icon name="close" size={13}/></button></div>;
}

function PanelSkeleton(){
  return <div className="panel-skeleton" role="status" aria-label="Loading panel">
    <div className="skeleton-line skeleton-title"/>
    <div className="skeleton-line skeleton-subtitle"/>
    <div className="skeleton-block"/>
  </div>;
}

const SIDEBAR_GROUPS: { id: string; label: string; items: { value: Panel; icon: IconName; label: string; desktopOnly?: boolean }[] }[] = [
  {
    id: 'browse',
    label: 'Browse',
    items: [
      { value: 'bookmarks', icon: 'star', label: 'Bookmarks' },
      { value: 'history', icon: 'history', label: 'History' },
      { value: 'downloads', icon: 'download', label: 'Downloads' },
      { value: 'reading', icon: 'star', label: 'Reading list' },
    ],
  },
  {
    id: 'organize',
    label: 'Organize',
    items: [
      { value: 'organize', icon: 'folder', label: 'Workspaces & groups' },
      { value: 'sessions', icon: 'history', label: 'Sessions' },
      { value: 'notes', icon: 'copy', label: 'Notes' },
      { value: 'dashboard', icon: 'folder', label: 'Widgets' },
    ],
  },
  {
    id: 'developer',
    label: 'Developer',
    items: [
      { value: 'developer', icon: 'external', label: 'Developer hub' },
    ],
  },
  {
    id: 'learning',
    label: 'Study & AI',
    items: [
      { value: 'ai', icon: 'globe', label: 'AI assistant' },
      { value: 'research', icon: 'folder', label: 'Research' },
      { value: 'study', icon: 'copy', label: 'Study' },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { value: 'studio', icon: 'sun', label: 'Theme Studio' },
      { value: 'privacy', icon: 'shield', label: 'Privacy & permissions' },
      { value: 'vault', icon: 'shield', label: 'Password vault' },
      { value: 'performance', icon: 'maximize', label: 'Performance' },
      { value: 'extensions', icon: 'folder', label: 'Extensions', desktopOnly: true },
      { value: 'settings', icon: 'settings', label: 'Settings' },
    ],
  },
];

const SIDEBAR_ITEM_MAP = new Map<Panel, { value: Panel; icon: IconName; label: string; desktopOnly?: boolean }>(
  SIDEBAR_GROUPS.flatMap(g => g.items.map(item => [item.value, item] as const)),
);

const SIDEBAR_COLLAPSE_KEY = 'aster-sidebar-collapsed-groups';
function loadCollapsedGroups(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function persistCollapsedGroups(next: Record<string, boolean>) {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSE_KEY, JSON.stringify(next));
  } catch (err) {
    console.warn('Could not persist sidebar group state:', err);
  }
}

export function App() {
  const {state,error,setState,setError}=useBrowser();
  const [address,setAddress]=useState(''); const addressRef=useRef<HTMLInputElement>(null);
  const mainRef=useRef<HTMLElement>(null);
  const [find,setFind]=useState<string|null>(null); const [context,setContext]=useState<string|null>(null);
  const [findIndex,setFindIndex]=useState(0);
  const [findCount,setFindCount]=useState(0);
  const findRangesRef=useRef<Range[]>([]);
  const [collapsedGroups,setCollapsedGroups]=useState<Record<string,boolean>>(loadCollapsedGroups);
  const [confirm,setConfirm]=useState<'clear-history'|'clear-cookies'|null>(null);
  const [clearOpts,setClearOpts]=useState({history:true,cookies:false,cache:false});
  const [notice,setNotice]=useState('');
  const [quickOpen,setQuickOpen]=useState(false);
  const quickAnchorRef=useRef<HTMLDivElement>(null);
  const [prefs]=useBrowserPrefs();
  const openClearDialog=(kind:'clear-history'|'clear-cookies')=>{
    setClearOpts({
      history:kind==='clear-history',
      cookies:kind==='clear-cookies',
      cache:false,
    });
    setConfirm(kind);
  };
  useEffect(()=>{
    if(!quickOpen)return;
    const onPointerDown=(e:PointerEvent)=>{
      if(quickAnchorRef.current&&!quickAnchorRef.current.contains(e.target as Node))setQuickOpen(false);
    };
    window.addEventListener('pointerdown',onPointerDown);
    return()=>window.removeEventListener('pointerdown',onPointerDown);
  },[quickOpen]);
  const tab=state?.tabs.find(t=>t.id===state.activeId);
  useEffect(()=>{if(!window.aster){setError('Run Aster with npm start to use the desktop browser.');return;}const off=window.aster.subscribe(setState);void window.aster.snapshot().then(setState).catch(()=>setError('Could not connect to the browser.'));const shortcut=window.aster.onShortcut(action=>{if(action==='address'){void window.aster.snapshot().then(snapshot=>{setState(snapshot);requestAnimationFrame(()=>{addressRef.current?.focus();addressRef.current?.select();});});}if(action==='find')setFind(prev=>prev??'');});return()=>{off();shortcut();};},[setState,setError]);
  useEffect(()=>setAddress(tab?.url==='aster://newtab'?'':tab?.url??''),[tab?.url,tab?.id]);
  useEffect(()=>{if(!state)return;const theme=state.workspaces.find(w=>w.id===state.activeWorkspaceId)?.theme;document.documentElement.dataset.theme=theme&&theme!=='inherit'?theme:state.settings.theme;document.documentElement.dataset.accent=state.settings.accent;document.documentElement.dataset.density=state.settings.density;const root=document.documentElement;const prefs=state.settings;root.dataset.tabStyle=prefs.tabStyle;root.dataset.tabClose=prefs.tabClose;root.dataset.motion=prefs.motion;root.style.setProperty('--tab-width',prefs.tabWidth+'px');root.style.setProperty('--tab-font',prefs.tabFontSize+'px');root.style.setProperty('--tab-tint',prefs.tabColor??'var(--accent)');const wpUrl=resolveWallpaperSrc(prefs.wallpaper,'legacy')??(prefs.wallpaper?'aster://app/wallpaper.jpg?v='+prefs.wallpaper:null);root.style.setProperty('--wallpaper',wpUrl?`url("${wpUrl}")`:'none');root.style.setProperty('--wallpaper-blur',prefs.wallpaperBlur+'px');root.style.setProperty('--wallpaper-shade',prefs.wallpaperShade+'%');},[state?.settings,state?.workspaces,state?.activeWorkspaceId]);
  useEffect(()=>{
    if(!state||state.panel==='none')return;
    const owner=SIDEBAR_GROUPS.find(g=>g.items.some(i=>i.value===state.panel));
    if(owner&&collapsedGroups[owner.id]){
      const next={...collapsedGroups,[owner.id]:false};
      setCollapsedGroups(next);
      persistCollapsedGroups(next);
    }
  },[state?.panel]);
  useEffect(()=>{
    const cssApi=globalThis.CSS as unknown as {highlights?:Map<string,unknown>};
    const HighlightCtor=(globalThis as unknown as {Highlight?:new (...ranges:Range[])=>unknown}).Highlight;
    const clearHighlights=()=>{cssApi?.highlights?.delete('aster-find');cssApi?.highlights?.delete('aster-find-current');};
    const query=(find??'').trim();
    if(find===null||!query||!mainRef.current){
      findRangesRef.current=[];
      setFindCount(0);
      setFindIndex(0);
      clearHighlights();
      return;
    }
    const lower=query.toLowerCase();
    const ranges:Range[]=[];
    const walker=document.createTreeWalker(mainRef.current,NodeFilter.SHOW_TEXT);
    let node:Node|null;
    while((node=walker.nextNode())&&ranges.length<500){
      const parent=node.parentElement;
      if(!parent)continue;
      if(parent.closest('.find-bar,script,style,noscript'))continue;
      const text=node.textContent??'';
      const hay=text.toLowerCase();
      let from=0;
      let hit:number;
      while((hit=hay.indexOf(lower,from))!==-1&&ranges.length<500){
        const range=document.createRange();
        range.setStart(node,hit);
        range.setEnd(node,hit+query.length);
        ranges.push(range);
        from=hit+Math.max(1,query.length);
      }
    }
    findRangesRef.current=ranges;
    setFindCount(ranges.length);
    const activeIdx=ranges.length?0:0;
    setFindIndex(activeIdx);
    if(cssApi?.highlights&&HighlightCtor){
      clearHighlights();
      if(ranges.length){
        cssApi.highlights.set('aster-find',new HighlightCtor(...ranges));
        cssApi.highlights.set('aster-find-current',new HighlightCtor(ranges[activeIdx]));
      }
    }
    if(ranges[activeIdx]){
      const target=ranges[activeIdx].startContainer.parentElement;
      target?.scrollIntoView({block:'center',behavior:'smooth'});
    }
    return clearHighlights;
  },[find,state?.panel,tab?.id]);
  const stepFind=(forward:boolean)=>{
    const ranges=findRangesRef.current;
    if(!ranges.length)return;
    const next=(findIndex+(forward?1:-1)+ranges.length)%ranges.length;
    setFindIndex(next);
    const cssApi=globalThis.CSS as unknown as {highlights?:Map<string,unknown>};
    const HighlightCtor=(globalThis as unknown as {Highlight?:new (...ranges:Range[])=>unknown}).Highlight;
    if(cssApi?.highlights&&HighlightCtor){
      cssApi.highlights.set('aster-find-current',new HighlightCtor(ranges[next]));
    }
    ranges[next]?.startContainer.parentElement?.scrollIntoView({block:'center',behavior:'smooth'});
  };
  const toggleGroup=(groupId:string)=>{
    setCollapsedGroups(prev=>{
      const next={...prev,[groupId]:!prev[groupId]};
      persistCollapsedGroups(next);
      return next;
    });
  };
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),3000);return()=>clearTimeout(timer);},[notice]);
  useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==='Escape'){setContext(null);setFind(null);setConfirm(null);setQuickOpen(false);void send({type:'find',text:'',forward:true});void send({type:'panel',value:'none'});}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[]);
  if(!state||!tab)return <div className="boot"><span className="brand-symbol">a</span><p>{error||'Opening your space…'}</p></div>;
  const openPanel=(value:Panel)=>{setContext(null);setQuickOpen(false);void send({type:'panel',value:state.panel===value?'none':value});};
  const navigate=(input:string)=>{const custom=resolveCustomSearchInput(input,prefs.customSearchEngines);void send({type:'navigate',input:custom??input});setContext(null);};
  const submit=(e:FormEvent)=>{e.preventDefault();navigate(address);addressRef.current?.blur();};
  const isNew=tab.url==='aster://newtab';
  const internal=state.panel!=='none';
  const workspace=state.workspaces.find(w=>w.id===state.activeWorkspaceId)!;
  const split=workspace.split.mode!=='off';
  const studio=resolveStudio(state.settings,state.activeWorkspaceId,tab.url);
  const sidebar=chromeGeometry(state.settings,state.activeWorkspaceId,tab.url,state.chromeHidden,state.sidebarCollapsed).sidebar>0;
  const tabContext=(id:string)=>{setContext(id);void send({type:'panel',value:'menu'});};
  return <div className="app"><StudioTokens state={state}/><CustomTokens/><StudioAtmosphere state={state}/>
    <header className="chrome" onMouseEnter={()=>{if(state.chromeHidden)void send({type:'chrome-state',toolbar:false});}} onMouseLeave={()=>{if(studio.immersive&&!isNew&&!internal&&!document.querySelector('.omnibox:focus-within'))void send({type:'chrome-state',toolbar:true});}}>
      <div className="titlebar">{state.chromeHidden&&<button className="chrome-reveal" onClick={()=>{void send({type:'chrome-state',toolbar:false});addressRef.current?.focus();}}>Search · Ctrl L</button>}<div className="brand"><span className="brand-symbol">a</span><span>ASTER</span></div>
        {workspace.temporary&&<span className="private-indicator">Private · Memory only</span>}
        {topTabs(state.settings,state.activeWorkspaceId,tab.url)?<TabStrip state={state} context={tabContext}/>:<span className="vertical-window-title">{workspace.name} <span>/</span> {tab.title}</span>}<IconButton icon="plus" label="New tab (Ctrl+T)" onClick={()=>void send({type:'new-tab'})}/><div className="titlebar-spacer"/>
        <div className="qc-anchor" ref={quickAnchorRef}><IconButton icon="settings" label="Quick controls" aria-expanded={quickOpen} onClick={()=>setQuickOpen(v=>!v)}/>{quickOpen&&<QuickControls state={state} onClose={()=>setQuickOpen(false)} openPanel={openPanel}/>}</div>
        <div className="window-controls"><IconButton icon="minimize" label="Minimize" onClick={()=>void send({type:'minimize'})}/><IconButton icon="maximize" label="Maximize or restore" onClick={()=>void send({type:'maximize'})}/><IconButton icon="close" label="Close window" onClick={()=>void send({type:'close-window'})}/></div>
      </div>
      <BrowserToolbar state={state} tab={tab} openPanel={openPanel} address={<form className="omnibox" onSubmit={submit}><button type="button" className={`security-button ${tab.url.startsWith('http:')?'insecure':''}`} onClick={()=>openPanel('security')} title={isNew?'Local browser page':tab.url.startsWith('https:')?'HTTPS connection':'Not secure — HTTP'} aria-label="Page security"><Icon name={isNew?'search':tab.url.startsWith('https:')?'shield':'globe'} size={15}/>{tab.url.startsWith('http:')&&<span>Not secure</span>}</button><SearchInput state={state} inputRef={addressRef} aria-label="Address and search" value={address} placeholder="Search, URL, or @mdn / @gh / @npm" onChange={e=>setAddress(e.target.value)} onFocus={e=>e.currentTarget.select()} spellCheck={prefs.spellcheckEnabled}/><span className="keyboard-hint">Ctrl L</span><IconButton type="button" icon="copy" label="Copy page link" disabled={isNew} onClick={()=>{void navigator.clipboard.writeText(tab.url).then(()=>setNotice('Link copied to clipboard')).catch(()=>setNotice('Could not copy link'));}}/><IconButton type="button" icon="star" label="Bookmark this page (Ctrl+D)" disabled={isNew||workspace.temporary} onClick={()=>{void send({type:'bookmark'}).then(ok=>ok&&setNotice('Page saved to bookmarks'));}}/></form>}/>
      {prefs.showBookmarksBar&&!prefs.zenMode&&<BookmarksBar state={state} navigate={navigate} openPanel={openPanel}/>}
    </header>
    <div className={`browser-body ${sidebar?'with-sidebar':''}`}>{sidebar&&<WorkspaceSidebar state={state} context={tabContext}/>}<main ref={mainRef} className={`content ${split&&!internal?'split-content':''}`}>
      {!internal&&!split&&isNew&&workspace.temporary&&<div className="private-start-notice"><Icon name="shield" size={15}/> History and session saving are off. This does not make you anonymous online.</div>}
      {state.panel==='none'&&state.developer.responsive&&<ResponsiveBar state={state}/>}
      {state.panel==='none'&&!split&&isNew&&<StartPage state={state} navigate={navigate} openPanel={openPanel} notify={setNotice}/>}
      {state.panel==='none'&&!split&&!isNew&&<PanePlaceholder tab={tab}/>}
      {state.panel==='none'&&split&&<SplitView state={state}/>}
      {internal&&<div className="internal"><aside className="internal-sidebar" aria-label="Browser panels"><p className="eyebrow">Navigation</p>
        {prefs.pinnedSidebarModules.length>0&&<div className="sidebar-group sidebar-pinned-group">{prefs.pinnedSidebarModules.filter(id=>!prefs.hiddenSidebarModules.includes(id)).map(id=>{const item=SIDEBAR_ITEM_MAP.get(id);if(!item)return null;return <button key={'pin-'+item.value} className={state.panel===item.value?'selected':''} onClick={()=>{setContext(null);void send({type:'panel',value:item.value});}}><Icon name={item.icon}/><span>{item.label}</span><Icon name="forward" size={13}/></button>;})}</div>}
        {SIDEBAR_GROUPS.map(group=>{const collapsed=!!collapsedGroups[group.id];const groupItems=prefs.sidebarModuleOrder.filter(id=>!prefs.hiddenSidebarModules.includes(id)&&SIDEBAR_MODULES.find(m=>m.id===id)?.group===group.id).map(id=>SIDEBAR_ITEM_MAP.get(id)).filter((x):x is NonNullable<typeof x>=>!!x);if(!groupItems.length)return null;return <div className="sidebar-group" key={group.id}><button type="button" className="sidebar-group-toggle" aria-expanded={!collapsed} onClick={()=>toggleGroup(group.id)}><span>{group.label}</span><span className={`sidebar-chevron ${collapsed?'collapsed':''}`} aria-hidden="true">▾</span></button>{!collapsed&&groupItems.map(item=><button key={item.value} className={state.panel===item.value?'selected':''} onClick={()=>{setContext(null);void send({type:'panel',value:item.value});}}><Icon name={item.icon}/><span>{item.label}</span>{item.desktopOnly&&<span className="sidebar-desktop-badge">Desktop</span>}<Icon name="forward" size={14}/></button>)}</div>;})}<div className="sidebar-bottom"><Icon name="shield" size={16}/><p>{workspace.name}<br/>{workspace.temporary?'Temporary, in memory.':'Stored on this device.'}</p></div></aside>
        <section className="panel-content"><div className="panel-top"><span className="eyebrow">Aster / {state.panel==='menu'?'Browser':state.panel[0].toUpperCase()+state.panel.slice(1)}</span><button className="text-button" onClick={()=>void send(settingsPanel(tab.url)?{type:'close-tab',id:tab.id}:{type:'panel',value:'none'})}>{settingsPanel(tab.url)?(state.panel==='extensions'?'Close extensions tab':'Close settings tab'):'Back to tab'} <Icon name="close" size={14}/></button></div>
          <ErrorBoundary key={state.panel} label={state.panel} onReset={()=>void send({type:'panel',value:'none'})}><Suspense fallback={<PanelSkeleton/>}>
          {state.panel==='performance'?<PerformancePage state={state}/>:state.panel==='extensions'?<ExtensionsPage key={state.activeWorkspaceId} state={state}/>: (['ai','research','study'].includes(state.panel))?<LearningPage key={state.activeWorkspaceId} state={state}/>:state.panel==='dashboard'?<><h1>Your dashboard</h1><WidgetBoard state={state} editable/><WidgetBoard state={state} zone="floating" editable/></>:state.panel==='studio'?<StudioPage key={state.activeWorkspaceId} state={state}/>:state.panel==='vault'?<VaultPage state={state}/>:state.panel==='developer'?<DeveloperPage key={state.activeId} state={state}/>:state.panel==='reader'?<ReaderPage state={state}/>:state.panel==='palette'?<CommandPalette state={state}/>:state.panel==='notes'||state.panel==='reading'?<ProductivityPage key={state.activeWorkspaceId+state.panel} state={state}/>:state.panel==='privacy'?<PrivacyPage state={state}/>:state.panel==='organize'?<OrganizationPage state={state}/>:state.panel==='sessions'?<SessionsPage state={state}/>:state.panel==='settings'?<SettingsCenter state={state} notify={setNotice} clear={openClearDialog}/>:state.panel==='menu'?<MenuPage tab={context?state.tabs.find(t=>t.id===context)??tab:tab} isContext={!!context} openPanel={openPanel} find={()=>{setFind('');void send({type:'panel',value:'none'});}}/>:state.panel==='security'?<SecurityPage tab={tab} privacy={state.privacy} openPrivacy={()=>openPanel('privacy')}/>:<LibraryPage panel={state.panel} state={state} navigate={navigate} notify={setNotice} clear={()=>openClearDialog('clear-history')}/>}
          </Suspense></ErrorBoundary>
        </section></div>}
    </main></div>
    <StatusStrip state={state} tab={tab} openPanel={openPanel}/>
    {state.permissionPrompts.length>0&&<PermissionDialog key={state.permissionPrompts[0].id} state={state}/>}
    {state.recoveryPending&&<div className="modal-backdrop recovery-backdrop"><div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="recovery-title"><IconButton icon="close" label="Close and start fresh" className="modal-close" onClick={()=>void send({type:'recovery',restore:false})}/><Icon name="history" size={25}/><h2 id="recovery-title">Pick up your last session?</h2><p>Aster did not close normally. Your saved workspaces, tabs and split layouts can be restored. Pages load only after you choose Restore.</p><div className="modal-actions"><button onClick={()=>void send({type:'recovery',restore:false})}>Start fresh</button><button autoFocus className="primary" onClick={()=>void send({type:'recovery',restore:true})}>Restore session</button></div></div></div>}
    {find!==null&&<form className="find-bar" onSubmit={e=>{e.preventDefault();stepFind(true);void send({type:'find',text:find,forward:true});}}><Icon name="search" size={15}/><input autoFocus aria-label="Find in page" placeholder="Find in page" value={find} onChange={e=>{setFind(e.target.value);void send({type:'find',text:e.target.value,forward:true});}}/>{find.trim()&&<span className="find-count" aria-live="polite">{findCount?`${findIndex+1} / ${findCount}`:'0 / 0'}</span>}<IconButton type="button" icon="back" label="Previous match" disabled={!findCount} onClick={()=>{stepFind(false);void send({type:'find',text:find,forward:false});}}/><IconButton type="submit" icon="forward" label="Next match" disabled={!findCount}/><IconButton type="button" icon="close" label="Close find" onClick={()=>{setFind(null);void send({type:'find',text:'',forward:true});}}/></form>}
    {(notice||error)&&<div className={`toast ${error?'error':''}`} role="status"><Icon name={error?'globe':'check'} size={17}/>{error||notice}<button aria-label="Dismiss notification" onClick={()=>{setError('');setNotice('');}}><Icon name="close" size={14}/></button></div>}
    {confirm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setConfirm(null);}}><div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"><IconButton icon="close" label="Close confirmation" className="modal-close" onClick={()=>setConfirm(null)}/><Icon name="trash" size={24}/><h2 id="confirm-title">Delete browsing data</h2><p>Choose what to remove from the current workspace. Your bookmarks and password vault stay safe.</p><div className="clear-data-checks"><label><input type="checkbox" checked={clearOpts.history} onChange={e=>setClearOpts({...clearOpts,history:e.target.checked})}/><span><strong>Browsing history</strong><small>Removes visited pages ({state.history.length} entries).</small></span></label><label><input type="checkbox" checked={clearOpts.cookies} onChange={e=>setClearOpts({...clearOpts,cookies:e.target.checked})}/><span><strong>Cookies and other site data</strong><small>Signs you out of most websites in this workspace.</small></span></label><label><input type="checkbox" checked={clearOpts.cache} onChange={e=>setClearOpts({...clearOpts,cache:e.target.checked})}/><span><strong>Cached images and files</strong><small>Frees disk space used by temporary web assets.</small></span></label></div><div className="modal-actions"><button autoFocus onClick={()=>setConfirm(null)}>Cancel</button><button className="primary" disabled={!clearOpts.history&&!clearOpts.cookies&&!clearOpts.cache} onClick={()=>{const jobs:Promise<boolean>[]=[];if(clearOpts.history)jobs.push(send({type:'clear-history'}));if(clearOpts.cookies)jobs.push(send({type:'clear-cookies'}));if(clearOpts.cache)jobs.push(send({type:'clear-cache'}));void Promise.all(jobs).then(results=>{if(results.some(Boolean))setNotice('Selected browsing data deleted');});setConfirm(null);}}>Delete data</button></div></div></div>}
  </div>;
}

function timeGreeting(date:Date):string{
  const h=date.getHours();
  if(h<5)return 'Quiet night.';
  if(h<12)return 'Good morning.';
  if(h<17)return 'Good afternoon.';
  if(h<22)return 'Good evening.';
  return 'Late night focus.';
}

function StartPage({state,navigate,openPanel,notify}:{state:Snapshot;navigate:(s:string)=>void;openPanel:(p:Panel)=>void;notify:(s:string)=>void}) {
  const [prefs,updatePrefs]=useBrowserPrefs();
  const [query,setQuery]=useState('');const [now,setNow]=useState(new Date());
  const [editingLinks,setEditingLinks]=useState(false);
  const [customizerOpen,setCustomizerOpen]=useState(false);
  const [mouseEdit,setMouseEdit]=useState(false);
  const [undoStack,setUndoStack]=useState<{prefs:BrowserPrefs;showBookmarks:boolean;showRecent:boolean}[]>([]);
  const [linkDraft,setLinkDraft]=useState<{index:number|null;name:string;url:string}|null>(null);
  const [linkError,setLinkError]=useState('');
  useEffect(()=>{const id=setInterval(()=>setNow(new Date()),60000);return()=>clearInterval(id);},[]);
  useEffect(()=>{
    const onKey=(ev:KeyboardEvent)=>{
      if(ev.key==='Escape'&&mouseEdit){setMouseEdit(false);return;}
      if(ev.altKey&&ev.key.toLowerCase()==='m'){
        const tag=(ev.target as HTMLElement|null)?.tagName;
        if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
        ev.preventDefault();
        setMouseEdit(v=>!v);
      }
    };
    window.addEventListener('keydown',onKey);
    return()=>window.removeEventListener('keydown',onKey);
  },[mouseEdit]);
  const pushUndo=()=>{
    setUndoStack(prev=>[...prev.slice(-24),{prefs,showBookmarks:state.settings.showBookmarks,showRecent:state.settings.showRecent}]);
  };
  const handleUndo=()=>{
    setUndoStack(prev=>{
      if(!prev.length)return prev;
      const last=prev[prev.length-1];
      updatePrefs(last.prefs);
      if(last.showBookmarks!==state.settings.showBookmarks||last.showRecent!==state.settings.showRecent){
        void send({type:'settings-patch',value:{showBookmarks:last.showBookmarks,showRecent:last.showRecent}});
      }
      notify('Undid last change');
      return prev.slice(0,-1);
    });
  };
  const hiddenCount=[
    !prefs.ntShowTopBar,
    !prefs.ntShowHero,
    !prefs.ntShowSearch,
    !prefs.ntShowShortcuts,
    !prefs.ntShowFooter,
    !state.settings.showBookmarks,
    !state.settings.showRecent,
  ].filter(Boolean).length+prefs.ntHiddenSections.length;
  const handleRestoreAll=()=>{
    pushUndo();
    updatePrefs({
      ntShowTopBar:true,
      ntShowHero:true,
      ntShowSearch:true,
      ntShowShortcuts:true,
      ntShowFooter:true,
      ntHiddenSections:[],
      showStartClock:true,
      showStartFocus:true,
    });
    void send({type:'settings-patch',value:{showBookmarks:true,showRecent:true}});
    notify('Restored cut items');
  };
  const handleResetSizes=()=>{
    pushUndo();
    updatePrefs({
      ntWidgetSizes:{},
      ntSectionSizes:{},
      ntSearchCustomWidth:null,
      ntHeroScale:100,
      ntShortcutsScale:100,
    });
    notify('Reset custom sizes');
  };
  const hideSection=(id:NewTabSectionId,label:string)=>{
    pushUndo();
    if(!prefs.ntHiddenSections.includes(id)){
      updatePrefs({ntHiddenSections:[...prefs.ntHiddenSections,id]});
    }
    notify(`Cut "${label}" — use Undo or Restore to bring it back`);
  };
  const recent=[...new Map(state.history.map(h=>[h.url,h])).values()].slice(0,3);
  const studio=resolveStudio(state.settings,state.activeWorkspaceId,state.tabs.find(t=>t.id===state.activeId)?.url);
  const saveLinks=(next:Settings['quickLinks'],msg:string)=>{
    void send({type:'settings-patch',value:{quickLinks:next}}).then(ok=>{
      if(ok){notify(msg);setLinkDraft(null);setLinkError('');}
    });
  };
  const submitLink=(e:FormEvent)=>{
    e.preventDefault();
    if(!linkDraft)return;
    const name=linkDraft.name.trim();
    const raw=linkDraft.url.trim();
    if(!name){setLinkError('Enter a shortcut name.');return;}
    let normalized=raw;
    if(!/^https?:\/\//i.test(normalized))normalized=`https://${normalized}`;
    try{
      const u=new URL(normalized);
      if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw new Error();
      normalized=u.href;
    }catch{
      setLinkError('Enter a valid web address.');
      return;
    }
    const next=[...state.settings.quickLinks];
    if(linkDraft.index===null){
      if(next.length>=8){setLinkError('Maximum of 8 shortcuts reached.');return;}
      next.push({name,url:normalized});
    }else{
      next[linkDraft.index]={name,url:normalized};
    }
    saveLinks(next,linkDraft.index===null?'Shortcut added':'Shortcut updated');
  };
  const hasCustomWp=!!prefs.ntWallpaperDataUrl;
  const ornament=ORNAMENT_CHAR[prefs.ntOrnament];
  const isMinimal=prefs.ntLayout==='minimal';
  const isFocus=prefs.ntLayout==='focus';
  const isDashboard=prefs.ntLayout==='dashboard';
  const sectionHidden=(id:'hero'|'widgets'|'collections'|'modes')=>prefs.ntHiddenSections.includes(id);
  const showCollections=!isMinimal&&!isFocus&&!sectionHidden('collections')&&(state.settings.showBookmarks||state.settings.showRecent);
  const headingContent=prefs.ntGreetingMode==='time'
    ? timeGreeting(now)
    : state.settings.startTitle==='A little space to explore.'
      ? (studio.interfaceStyle==='modern'?<>Make space for <em>something great.</em></>:<>A little space to <em>explore.</em></>)
      : state.settings.startTitle;
  const startClasses=[
    'start-page',
    `nt-layout-${prefs.ntLayout}`,
    `nt-align-${prefs.ntAlign}`,
    `nt-width-${prefs.ntWidth}`,
    `nt-card-${prefs.ntCardStyle}`,
    `nt-bg-${prefs.ntBgStyle}`,
    `nt-search-${prefs.ntSearchStyle}`,
    `nt-search-w-${prefs.ntSearchWidth}`,
    `nt-shortcuts-${prefs.ntShortcutLayout}`,
    `nt-sc-size-${prefs.ntShortcutSize}`,
    !prefs.ntShowShortcutLabels?'nt-hide-sc-labels':'',
    hasCustomWp?'nt-has-wallpaper':'',
    customizerOpen?'nt-customizer-open':'',
    mouseEdit?'nt-medit-active':'',
  ].filter(Boolean).join(' ');
  const startInlineStyle=prefs.ntBgStyle==='custom-gradient'
    ? {background:`linear-gradient(${prefs.ntBgAngle}deg, ${prefs.ntBgColorA}, ${prefs.ntBgColorB})`}
    : undefined;
  const wpFilterParts=[
    prefs.ntWallpaperBlur>0?`blur(${prefs.ntWallpaperBlur}px)`:'',
    prefs.ntBgBrightness!==100?`brightness(${prefs.ntBgBrightness}%)`:'',
    prefs.ntBgSaturation!==100?`saturate(${prefs.ntBgSaturation}%)`:'',
  ].filter(Boolean);
  const wpLayer=(
    <>
      {hasCustomWp&&(
        <>
          <div
            className="nt-wallpaper-layer"
            aria-hidden="true"
            style={{
              backgroundImage:`url("${prefs.ntWallpaperDataUrl}")`,
              backgroundSize:prefs.ntBgFit,
              backgroundPosition:prefs.ntBgPosition==='top'?'center top':prefs.ntBgPosition==='bottom'?'center bottom':'center center',
              filter:wpFilterParts.length?wpFilterParts.join(' '):undefined,
              transform:prefs.ntWallpaperBlur>0?'scale(1.06)':undefined,
            }}
          />
          <div
            className="nt-wallpaper-scrim"
            aria-hidden="true"
            style={{opacity:prefs.ntWallpaperDim/100}}
          />
        </>
      )}
      {prefs.ntBgPattern!=='none'&&<div className={`nt-pattern-layer ${prefs.ntBgPattern}`} aria-hidden="true"/>}
      {prefs.ntBgVignette>0&&<div className="nt-vignette-layer" aria-hidden="true" style={{opacity:prefs.ntBgVignette/100}}/>}
    </>
  );
  const customizeFab=(
    <div className="nt-fab-group">
      <button
        type="button"
        className={`nt-customize-fab ${mouseEdit?'active':''}`}
        aria-pressed={mouseEdit}
        title="Toggle Mouse Edit mode (Alt+M)"
        onClick={()=>setMouseEdit(v=>!v)}
      >
        <span>{mouseEdit?'Exit M-Edit':'M-Edit'}</span>
      </button>
      <button
        type="button"
        className="nt-customize-fab"
        aria-expanded={customizerOpen}
        onClick={()=>setCustomizerOpen(v=>!v)}
      >
        <Icon name="settings" size={14}/>
        <span>{customizerOpen?'Done':'Customize'}</span>
      </button>
    </div>
  );
  const drawer=customizerOpen&&(
    <NewTabCustomizer
      state={state}
      onClose={()=>setCustomizerOpen(false)}
      notify={notify}
      openPanel={openPanel}
      mouseEdit={mouseEdit}
      onStartMouseEdit={()=>setMouseEdit(v=>!v)}
      onEditShortcuts={()=>{setEditingLinks(true);setLinkDraft(null);setLinkError('');}}
    />
  );
  const sectionWidthStyle=(id:NewTabSectionId)=>{
    const s=prefs.ntSectionSizes[id];
    if(!s)return undefined;
    return {
      maxWidth:s.maxWidthPx?`${s.maxWidthPx}px`:undefined,
      minHeight:s.minHeight?`${s.minHeight}px`:undefined,
      width:'100%',
      marginLeft:prefs.ntAlign==='left'?0:'auto',
      marginRight:prefs.ntAlign==='left'?0:'auto',
    };
  };
  const resizeSectionWidth=(id:NewTabSectionId,dx:number,rect:DOMRect)=>{
    const next=Math.max(320,Math.min(1280,Math.round(rect.width+dx*(prefs.ntAlign==='center'?2:1))));
    updatePrefs({ntSectionSizes:{...prefs.ntSectionSizes,[id]:{...prefs.ntSectionSizes[id],maxWidthPx:next}}});
  };
  const widgetsBlock=<StartSpecialWidgets state={state} navigate={navigate} openPanel={openPanel} notify={notify} mouseEdit={mouseEdit} onBeforeMutate={pushUndo}/>;
  const effectiveOrder=isDashboard&&prefs.ntSectionOrder.indexOf('widgets')>prefs.ntSectionOrder.indexOf('hero')
    ? ['widgets' as const,...prefs.ntSectionOrder.filter(id=>id!=='widgets')]
    : prefs.ntSectionOrder;
  const renderSection=(id:NewTabSectionId)=>{
    if(id==='hero'){
      if(sectionHidden('hero'))return null;
      return <MEditFrame
        key="hero"
        active={mouseEdit}
        label="Hero section"
        className="hero"
        style={sectionWidthStyle('hero')}
        onCut={()=>hideSection('hero','Hero section')}
        onResizeStart={pushUndo}
        onResize={(dx,_dy,rect)=>resizeSectionWidth('hero',dx,rect)}
        resizeAxis="x"
        resizeLabel={prefs.ntSectionSizes.hero?.maxWidthPx?`${prefs.ntSectionSizes.hero.maxWidthPx}px`:undefined}
      >
        {prefs.ntShowHero&&(
          <MEditFrame
            active={mouseEdit}
            label="Greeting"
            className="nt-hero-copy"
            style={prefs.ntHeroScale!==100?{fontSize:`${prefs.ntHeroScale}%`}:undefined}
            onCut={()=>{pushUndo();updatePrefs({ntShowHero:false});notify('Cut greeting');}}
            onResizeStart={pushUndo}
            onResize={(_dx,dy)=>{
              const next=Math.max(75,Math.min(145,Math.round(prefs.ntHeroScale+dy*0.35)));
              updatePrefs({ntHeroScale:next});
            }}
            resizeAxis="y"
            resizeLabel={`${prefs.ntHeroScale}%`}
          >
            {prefs.ntShowOrnament&&ornament&&<div className="hero-ornament" aria-hidden="true"><span>{ornament}</span></div>}
            <p className="eyebrow">LESS NOISE. MORE POSSIBILITY.</p>
            <h1>{headingContent}</h1>
            {prefs.ntSubtitle.trim()&&<p className="hero-subtitle">{prefs.ntSubtitle}</p>}
          </MEditFrame>
        )}
        {prefs.ntShowSearch&&(
          <MEditFrame
            active={mouseEdit}
            label="Search bar"
            className="nt-search-frame"
            onCut={()=>{pushUndo();updatePrefs({ntShowSearch:false});notify('Cut search bar');}}
            onResizeStart={pushUndo}
            onResize={(dx,_dy,rect)=>{
              const base=prefs.ntSearchCustomWidth??Math.round(rect.width);
              const next=Math.max(260,Math.min(960,Math.round(base+dx*(prefs.ntAlign==='center'?2:1))));
              updatePrefs({ntSearchCustomWidth:next});
            }}
            resizeAxis="x"
            resizeLabel={prefs.ntSearchCustomWidth?`${prefs.ntSearchCustomWidth}px`:undefined}
          >
            <form
              className="start-search"
              style={prefs.ntSearchCustomWidth?{maxWidth:`${prefs.ntSearchCustomWidth}px`}:undefined}
              onSubmit={e=>{e.preventDefault();if(query.trim())navigate(query);}}
            >
              <Icon name="search" size={20}/>
              <SearchInput state={state} aria-label="Search the web" value={query} onChange={e=>setQuery(e.target.value)} placeholder={prefs.ntSearchPlaceholder}/>
              <button aria-label="Search" type="submit"><Icon name="arrow" size={19}/></button>
            </form>
            {!isMinimal&&<div className="search-caption">Search with {({duckduckgo:'DuckDuckGo',google:'Google',bing:'Bing'})[state.settings.searchEngine]}<span>·</span>Your search is sent when you press Enter</div>}
          </MEditFrame>
        )}
        {prefs.ntShowShortcuts&&(
          <MEditFrame
            active={mouseEdit}
            label="Shortcuts"
            className="quick-links-wrap"
            style={prefs.ntShortcutsScale!==100?{transform:`scale(${prefs.ntShortcutsScale/100})`,transformOrigin:prefs.ntAlign==='left'?'left top':'center top'}:undefined}
            onCut={()=>{pushUndo();updatePrefs({ntShowShortcuts:false});notify('Cut shortcuts');}}
            onResizeStart={pushUndo}
            onResize={(dx,dy)=>{
              const next=Math.max(75,Math.min(140,Math.round(prefs.ntShortcutsScale+(dx+dy)*0.15)));
              updatePrefs({ntShortcutsScale:next});
            }}
            resizeAxis="both"
            resizeLabel={`${prefs.ntShortcutsScale}%`}
          >
            <div className="quick-links">{state.settings.quickLinks.map((link,index)=><div className="quick-link-tile" key={link.url+link.name+index}><button className="quick-link-main" onClick={()=>editingLinks?setLinkDraft({index,name:link.name,url:link.url}):navigate(link.url)}><span className="quick-icon">{link.name.slice(0,1)}</span><span className="quick-label">{link.name}</span>{prefs.ntShortcutLayout==='cards'&&<small className="quick-domain">{domain(link.url)}</small>}</button>{editingLinks&&<div className="quick-link-actions"><button type="button" aria-label={`Edit ${link.name}`} title="Edit" onClick={()=>setLinkDraft({index,name:link.name,url:link.url})}>✎</button><button type="button" aria-label={`Remove ${link.name}`} title="Remove" onClick={()=>saveLinks(state.settings.quickLinks.filter((_,i)=>i!==index),'Shortcut removed')}>×</button></div>}</div>)}{state.settings.quickLinks.length<8&&<button className="quick-link-main" onClick={()=>{setLinkError('');setLinkDraft({index:null,name:'',url:''});}}><span className="quick-icon add"><Icon name="plus" size={22}/></span><span className="quick-label">Add site</span></button>}</div>
            <button type="button" className="quick-links-edit-toggle" onClick={()=>{setEditingLinks(v=>!v);setLinkDraft(null);setLinkError('');}}>{editingLinks?'Done editing':'Edit shortcuts'}</button>
            {linkDraft&&<form className="quick-link-form" onSubmit={submitLink}><input autoFocus aria-label="Shortcut name" maxLength={30} placeholder="Name (e.g. MDN)" value={linkDraft.name} onChange={e=>setLinkDraft({...linkDraft,name:e.target.value})}/><input aria-label="Shortcut URL" maxLength={2048} placeholder="https://example.com" value={linkDraft.url} onChange={e=>setLinkDraft({...linkDraft,url:e.target.value})}/><button type="submit" className="primary">{linkDraft.index===null?'Add':'Save'}</button><button type="button" onClick={()=>{setLinkDraft(null);setLinkError('');}}>Cancel</button><button type="button" className="quick-link-close" aria-label="Close shortcut form" onClick={()=>{setLinkDraft(null);setLinkError('');}}><Icon name="close" size={14}/></button>{linkError&&<span className="quick-link-error" role="alert">{linkError}</span>}</form>}
          </MEditFrame>
        )}
      </MEditFrame>;
    }
    if(id==='widgets'){
      if(isMinimal||sectionHidden('widgets'))return null;
      return <MEditFrame
        key="widgets"
        active={mouseEdit}
        label="Widgets grid"
        className={isDashboard?'nt-dashboard-widgets':''}
        style={sectionWidthStyle('widgets')}
        onCut={()=>hideSection('widgets','Widgets grid')}
        onResizeStart={pushUndo}
        onResize={(dx,_dy,rect)=>resizeSectionWidth('widgets',dx,rect)}
        resizeAxis="x"
        resizeLabel={prefs.ntSectionSizes.widgets?.maxWidthPx?`${prefs.ntSectionSizes.widgets.maxWidthPx}px`:undefined}
      >
        {widgetsBlock}
      </MEditFrame>;
    }
    if(id==='collections'){
      if(!showCollections)return null;
      return <MEditFrame
        key="collections"
        active={mouseEdit}
        label="Bookmarks & History"
        style={sectionWidthStyle('collections')}
        onCut={()=>hideSection('collections','Bookmarks & History')}
        onResizeStart={pushUndo}
        onResize={(dx,_dy,rect)=>resizeSectionWidth('collections',dx,rect)}
        resizeAxis="x"
        resizeLabel={prefs.ntSectionSizes.collections?.maxWidthPx?`${prefs.ntSectionSizes.collections.maxWidthPx}px`:undefined}
      >
        <div className="start-collections">
          {state.settings.showBookmarks&&(
            <MEditFrame
              active={mouseEdit}
              label="Bookmarks card"
              onCut={()=>{pushUndo();void send({type:'settings-patch',value:{showBookmarks:false}});notify('Cut bookmarks card');}}
            >
              <section><div className="section-heading"><h2><Icon name="star" size={16}/> Your bookmarks</h2><button onClick={()=>openPanel('bookmarks')}>View all <Icon name="forward" size={14}/></button></div>{state.bookmarks.length?<div className="preview-list">{state.bookmarks.slice(0,3).map(b=><button key={b.id} onClick={()=>navigate(b.url)}><SiteMark url={b.url}/><span><strong>{b.title}</strong><small>{domain(b.url)}</small></span><Icon name="arrow" size={15}/></button>)}</div>:<div className="empty-card"><span className="empty-icon"><Icon name="star" size={21}/></span><h3>Keep the good finds.</h3><p>Save a page with <kbd>Ctrl D</kbd>.<br/>Your favorites will feel at home here.</p></div>}</section>
            </MEditFrame>
          )}
          {state.settings.showRecent&&(
            <MEditFrame
              active={mouseEdit}
              label="History card"
              onCut={()=>{pushUndo();void send({type:'settings-patch',value:{showRecent:false}});notify('Cut history card');}}
            >
              <section><div className="section-heading"><h2><Icon name="history" size={16}/> Pick up where you left off</h2><button onClick={()=>openPanel('history')}>History <Icon name="forward" size={14}/></button></div>{recent.length?<div className="preview-list">{recent.map(h=><button key={h.id} onClick={()=>navigate(h.url)}><SiteMark url={h.url}/><span><strong>{h.title}</strong><small>{domain(h.url)}</small></span><Icon name="arrow" size={15}/></button>)}</div>:<div className="empty-card"><span className="empty-icon"><Icon name="globe" size={21}/></span><h3>Your next chapter starts here.</h3><p>{state.settings.recordHistory?'The places you visit will appear here.':'History recording is turned off.'}<br/>A clean slate, with room to wander.</p></div>}</section>
            </MEditFrame>
          )}
        </div>
      </MEditFrame>;
    }
    if(id==='modes'){
      if(isMinimal||isFocus||sectionHidden('modes')||studio.interfaceStyle!=='modern')return null;
      return <MEditFrame
        key="modes"
        active={mouseEdit}
        label="Mode links"
        style={sectionWidthStyle('modes')}
        onCut={()=>hideSection('modes','Mode links')}
        onResizeStart={pushUndo}
        onResize={(dx,_dy,rect)=>resizeSectionWidth('modes',dx,rect)}
        resizeAxis="x"
        resizeLabel={prefs.ntSectionSizes.modes?.maxWidthPx?`${prefs.ntSectionSizes.modes.maxWidthPx}px`:undefined}
      >
        <div className="start-mode-links"><button onClick={()=>openPanel('research')}><Icon name="folder" size={17}/><span>Research<small>Keep your ideas together</small></span><Icon name="forward" size={14}/></button><button onClick={()=>openPanel('study')}><Icon name="globe" size={17}/><span>Focus<small>A little less distraction</small></span><Icon name="forward" size={14}/></button></div>
      </MEditFrame>;
    }
    return null;
  };
  if(studio.dashboard&&!studio.cleanStart)return <div className={`${startClasses} dashboard-start`} style={startInlineStyle} data-background={state.settings.startBackground} data-wallpaper={!!state.settings.wallpaper||hasCustomWp}>{wpLayer}<form className="start-search" onSubmit={e=>{e.preventDefault();if(query.trim())navigate(query);}}><Icon name="search"/><SearchInput state={state} aria-label="Search the web" placeholder={prefs.ntSearchPlaceholder} value={query} onChange={e=>setQuery(e.target.value)}/><button type="submit">Go</button></form><WidgetBoard state={state}/><WidgetBoard state={state} zone="floating"/>{customizeFab}{drawer}</div>;
  return <div className={startClasses} style={startInlineStyle} data-background={state.settings.startBackground} data-wallpaper={!!state.settings.wallpaper||hasCustomWp}>
    {wpLayer}
    <div className="nt-inner">
      {prefs.ntShowTopBar&&(
        <MEditFrame active={mouseEdit} label="Top bar" onCut={()=>{pushUndo();updatePrefs({ntShowTopBar:false});notify('Cut top bar');}}>
          <div className="start-top"><span className="eyebrow"><span className="small-dot"/> A FRESH PERSPECTIVE</span><span>{now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</span></div>
        </MEditFrame>
      )}
      {effectiveOrder.map(renderSection)}
      {prefs.ntShowFooter&&(
        <MEditFrame active={mouseEdit} label="Footer bar" onCut={()=>{pushUndo();updatePrefs({ntShowFooter:false});notify('Cut footer bar');}}>
          <footer className="start-footer"><span><Icon name="shield" size={14}/> Local by default. Thoughtful by design.</span><div className="start-footer-actions"><button type="button" className={mouseEdit?'active':''} aria-pressed={mouseEdit} title="Toggle Mouse Edit mode (Alt+M)" onClick={()=>setMouseEdit(v=>!v)}>{mouseEdit?'Exit M-Edit':'M-Edit'}</button><button type="button" onClick={()=>setCustomizerOpen(v=>!v)}><Icon name="settings" size={14}/> Customize New Tab</button></div></footer>
        </MEditFrame>
      )}
    </div>
    {!prefs.ntShowFooter&&!mouseEdit&&customizeFab}
    {mouseEdit&&<MEditToolbar canUndo={undoStack.length>0} hiddenCount={hiddenCount} onUndo={handleUndo} onRestoreAll={handleRestoreAll} onResetSizes={handleResetSizes} onDone={()=>setMouseEdit(false)}/>}
    {drawer}
  </div>;
}

function LibraryPage({panel,state,navigate,notify,clear}:{panel:Panel;state:Snapshot;navigate:(url:string)=>void;notify:(s:string)=>void;clear:()=>void}) {
  const [query,setQuery]=useState('');
  const [dlFilter,setDlFilter]=useState<'all'|'active'|'completed'|'interrupted'>('all');
  const importBookmarksRef=useRef<HTMLInputElement>(null);
  useEffect(()=>{setQuery('');setDlFilter('all');},[panel]);
  const debouncedQuery=useDebouncedValue(query,150);
  const title=panel==='history'?'Your browsing history.':panel==='bookmarks'?'Worth coming back to.':'Your downloads.';
  const items=panel==='history'?state.history:state.bookmarks;
  const normalized=debouncedQuery.toLowerCase();
  const filtered=items.filter(item=>`${item.title} ${item.url}`.toLowerCase().includes(normalized));
  const downloads=state.downloads.filter(d=>{
    if(!`${d.filename} ${d.url}`.toLowerCase().includes(normalized))return false;
    if(dlFilter==='active')return d.state==='progressing'||d.state==='paused';
    if(dlFilter==='completed')return d.state==='completed';
    if(dlFilter==='interrupted')return d.state==='interrupted'||d.state==='cancelled';
    return true;
  });
  const handleImportBookmarks=async(file:File|undefined)=>{
    if(!file)return;
    try{
      const parsed=parseBookmarksHtml(await file.text());
      if(!parsed.length){notify('No valid web bookmarks found in file');return;}
      const existing=new Set(state.bookmarks.map(b=>b.url));
      const fresh=parsed.filter(b=>!existing.has(b.url));
      if(!fresh.length){notify('All bookmarks in this file are already saved');return;}
      const batch=fresh.slice(0,100);
      const ok=await send({type:'bookmarks-import',items:batch});
      if(ok)notify(`Imported ${batch.length} bookmarks`);
    }catch{
      notify('Could not read bookmarks HTML file');
    }
  };
  return <><h1>{title}</h1><p className="page-subtitle">{panel==='history'?'A local record of the places you’ve explored. Showing the latest 300 visits.':panel==='bookmarks'?'A personal collection of useful corners of the web. Showing up to 500 saved pages.':'Files you chose to save. Aster never opens downloads automatically.'}</p><div className="library-toolbar"><label className="filter-input"><Icon name="search" size={17}/><input aria-label={`Search ${panel}`} placeholder={`Search ${panel}`} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" className="input-clear-btn" aria-label={`Clear ${panel} search`} onClick={()=>setQuery('')}><Icon name="close" size={13}/></button>}</label>
    <div className="library-actions">
      {panel==='history'&&<>
        <button type="button" onClick={()=>void send({type:'restore-tab'}).then(ok=>notify(ok?'Closed tab reopened':'No recently closed tab'))}><Icon name="history" size={15}/> Reopen closed tab</button>
        <button type="button" className="text-button danger" onClick={clear} disabled={!state.history.length}><Icon name="trash" size={15}/> Delete browsing data</button>
      </>}
      {panel==='bookmarks'&&<>
        <button type="button" onClick={()=>importBookmarksRef.current?.click()}>Import HTML</button>
        <button type="button" disabled={!state.bookmarks.length} onClick={()=>{downloadTextFile('aster-bookmarks.html',exportBookmarksHtml(state.bookmarks),'text/html');notify('Bookmarks exported (Chrome-compatible HTML)');}}>Export HTML</button>
        <input ref={importBookmarksRef} hidden type="file" accept=".html,.htm,text/html" onChange={e=>{void handleImportBookmarks(e.target.files?.[0]);e.target.value='';}}/>
      </>}
    </div>
  </div>
    {panel==='downloads'&&<div className="dl-filter-row" role="tablist" aria-label="Filter downloads">{([['all','All'],['active','Active'],['completed','Completed'],['interrupted','Interrupted']] as const).map(([id,label])=><button key={id} type="button" role="tab" aria-selected={dlFilter===id} className={dlFilter===id?'active':''} onClick={()=>setDlFilter(id)}>{label}</button>)}</div>}
    {panel==='downloads'?<div className="record-list">{downloads.length?downloads.map(d=><div className="download-row" key={d.id}><span className="record-icon"><Icon name="download"/></span><div className="record-main"><strong>{d.filename}</strong><small>{domain(d.url)} · {new Date(d.started_at).toLocaleString()}</small><small>{d.state} · {bytes(d.received)}{d.total>0?` / ${bytes(d.total)}`:''}</small>{['progressing','paused'].includes(d.state)&&<progress max={d.total||1} value={d.received}/>}</div>{['progressing','paused'].includes(d.state)&&<><button onClick={()=>void send({type:'download-action',id:d.id,action:d.state==='paused'?'resume':'pause'})}>{d.state==='paused'?'Resume':'Pause'}</button><button onClick={()=>void send({type:'download-action',id:d.id,action:'cancel'})}>Cancel</button></>}{['interrupted','cancelled'].includes(d.state)&&<button onClick={()=>void send({type:'download-action',id:d.id,action:'retry'})}>Retry</button>}{d.state==='completed'&&<button onClick={()=>void send({type:'download-action',id:d.id,action:'open'})}>Open</button>}{d.state==='completed'&&<button onClick={()=>void send({type:'download-action',id:d.id,action:'reveal'})}><Icon name="folder" size={15}/> Show in folder</button>}</div>):<Empty icon="download" title={query||dlFilter!=='all'?'No matching downloads':'Nothing downloaded yet'} text="Saved files will appear here with their source and progress."/>}</div>:<div className="record-list">{filtered.length?filtered.map(item=><div className="record-row" key={item.id}><button className="record-link" onClick={()=>navigate(item.url)}><SiteMark url={item.url}/><span className="record-main"><strong>{item.title}</strong><small>{item.url}</small></span>{'visited_at' in item&&<time>{new Date(item.visited_at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>}<Icon name="arrow" size={16}/></button>{panel==='bookmarks'&&<IconButton icon="trash" label={`Remove ${item.title}`} onClick={()=>void send({type:'remove-bookmark',id:item.id})}/>}</div>):<Empty icon={panel==='history'?'history':'star'} title={query?'No matches found':panel==='history'?'A fresh start':'Save something worth keeping'} text={query?'Try another title or address.':panel==='history'?'Visit a website to begin your local history.':'Visit a page and click the star in the address bar, or press Ctrl+D.'}/>}</div>}
  </>;
}
function Empty({icon,title,text}:{icon:IconName;title:string;text:string}) {return <div className="empty-state"><Icon name={icon} size={30}/><h2>{title}</h2><p>{text}</p></div>;}
function MenuPage({tab,isContext,openPanel,find}:{tab:Tab;isContext:boolean;openPanel:(p:Panel)=>void;find:()=>void}) {
  const action=(type:'duplicate-tab'|'pin-tab'|'mute-tab'|'close-tab')=>{void send({type,id:tab.id});void send({type:'panel',value:'none'});};
  return <><h1>{isContext?'A place for every tab.':'A little more control.'}</h1><p className="page-subtitle">{isContext?tab.title:'The essentials, close at hand.'}</p><div className="organization-shortcuts"><button onClick={()=>openPanel('dashboard')}>Widgets</button><button onClick={()=>openPanel('studio')}>Customize Browser</button><button onClick={()=>openPanel('vault')}>Password vault</button><button onClick={()=>openPanel('developer')}>Developer tools</button><button onClick={()=>openPanel('palette')}>Command palette (Ctrl+K)</button><button onClick={()=>openPanel('reader')}>Reading mode (F9)</button><button onClick={()=>openPanel('notes')}>Notes</button><button onClick={()=>openPanel('reading')}>Reading list</button><button onClick={()=>openPanel('privacy')}>Privacy & permissions</button><button onClick={()=>void send({type:'private-window'})}>New private window</button><button onClick={()=>void send({type:'temporary-create'})}>Temporary container</button><button onClick={()=>openPanel('organize')}>Workspaces & groups</button><button onClick={()=>openPanel('sessions')}>Save or restore session</button><button disabled={tab.url==='aster://newtab'} onClick={()=>void send({type:tab.floating?'dock-tab':'float-tab',id:tab.id})}>{tab.floating?'Dock tab':'Float tab'}</button><button onClick={()=>void send({type:'split-set',mode:'columns'})}>Split view</button></div><div className="menu-grid"><section className="menu-card"><h2>Tabs & windows</h2><MenuAction icon="plus" label="New tab" shortcut="Ctrl T" action={()=>void send({type:'new-tab'})}/><MenuAction icon="copy" label="Duplicate tab" action={()=>action('duplicate-tab')}/><MenuAction icon="pin" label={tab.pinned?'Unpin tab':'Pin tab'} action={()=>action('pin-tab')}/><MenuAction icon="volume" label={tab.muted?'Unmute tab':'Mute tab'} action={()=>action('mute-tab')}/><MenuAction icon="history" label="Restore closed tab" shortcut="Ctrl Shift T" action={()=>void send({type:'restore-tab'})}/><MenuAction icon="external" label="New window" shortcut="Ctrl N" action={()=>void send({type:'new-window'})}/><MenuAction icon="close" label="Close tab" shortcut="Ctrl W" action={()=>action('close-tab')}/></section><section className="menu-card"><h2>This page</h2><MenuAction icon="search" label="Find in page" shortcut="Ctrl F" action={find}/><MenuAction icon="star" label="Bookmarks" action={()=>openPanel('bookmarks')}/><MenuAction icon="folder" label="Open file" shortcut="Ctrl O" action={()=>void send({type:'open-file'})}/><MenuAction icon="download" label="Save page" shortcut="Ctrl S" action={()=>void send({type:'save-page'})}/><MenuAction icon="copy" label="Print page" shortcut="Ctrl P" action={()=>void send({type:'print'})}/><MenuAction icon="maximize" label="Fullscreen" shortcut="F11" action={()=>{void send({type:'panel',value:'none'});void send({type:'fullscreen'});}}/><MenuAction icon="settings" label="Developer tools" shortcut="F12" action={()=>void send({type:'devtools'})}/><div className="zoom-control"><span>Page zoom</span><IconButton icon="minimize" label="Zoom out" onClick={()=>void send({type:'zoom',delta:-0.1})}/><button onClick={()=>void send({type:'zoom',delta:0})}>{Math.round(tab.zoom*100)}%</button><IconButton icon="plus" label="Zoom in" onClick={()=>void send({type:'zoom',delta:0.1})}/></div></section></div></>;
}
function MenuAction({icon,label,shortcut,action}:{icon:IconName;label:string;shortcut?:string;action:()=>void}) {return <button className="menu-action" onClick={action}><Icon name={icon} size={17}/><span>{label}</span>{shortcut&&<kbd>{shortcut}</kbd>}</button>;}
function SecurityPage({tab,privacy,openPrivacy}:{tab:Tab;privacy:Snapshot['privacy'];openPrivacy:()=>void}) {
  const secure=tab.url.startsWith('https:');
  const local=tab.url==='aster://newtab';
  const modeLabel=privacy.mode==='strict'?'Strict (blocks third-party cookies)':privacy.mode==='standard'?'Standard (ads & trackers)':'Off';
  const allowedCount=Object.values(privacy.permissions).filter(v=>v==='allow').length;
  const blockedCount=Object.values(privacy.permissions).filter(v=>v==='block').length;
  return <><h1>{local?'A space on your device.':secure?'An encrypted connection.':'This connection is not secure.'}</h1>
    <p className="page-subtitle">{local?'This page is part of Aster.':domain(tab.url)}</p>
    <div className="security-card">
      <Icon name="shield" size={32}/>
      <h2>{local?'Local browser page':secure?'HTTPS':'HTTP — not encrypted'}</h2>
      <p>{local?'Your bookmarks, history, notes and settings stay inside this browser workspace.':secure?'Your browser verifies the site certificate and encrypts data in transit. HTTPS does not guarantee a website is trustworthy.':'Information sent to this site can be read or changed by others on the network. Avoid entering sensitive information.'}</p>
      <div className="security-detail"><span>Protection mode</span><strong>{privacy.exception?'Paused for this site':modeLabel}</strong></div>
      <div className="security-detail"><span>Site permissions</span><strong>{allowedCount} allowed · {blockedCount} blocked</strong></div>
      <div className="security-detail"><span>Unrequested popups</span><strong>{privacy.permissions.popups==='allow'?'Allowed':'Blocked'}</strong></div>
      <div className="security-detail"><span>Workspace storage</span><strong>{privacy.temporary?'Memory only (temporary)':'Local workspace'}</strong></div>
      <div className="security-actions"><button className="primary" onClick={openPrivacy}>Manage privacy &amp; permissions</button></div>
    </div></>;
}
