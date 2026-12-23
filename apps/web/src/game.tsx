import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { FoundingPayload, GuildView } from '../../../packages/contracts/src/guild.js';
import type { LabeledAttribute, LabeledCandidate, RecruitView, RosterView } from '../../../packages/contracts/src/member.js';

import { Status,TrainingPanel,MissionBoard,ActiveMissions,Reports,secondsLeft,type Board,type Active,type Preview,type History,type Training,type Timed } from './core.js';

type Page = 'Guild' | 'Roster' | 'Recruit' | 'Board' | 'Active' | 'History';
type Snapshot = {roster:RosterView; recruit:RecruitView; sampledAt:number; board:Board; active:Timed<Active>; training:Timed<Training>[]; history:History; newest:History};
type Command = {path:string; body:{client_request_id:string; payload:FoundingPayload|Record<string,string>}; notice:string; page:Page};
class ApiError extends Error {
  constructor(readonly status:number, readonly code:string) { super(code); }
}
const messages: Record<string,string> = {
  INVALID_GUILD_NAME:'Use 3–32 letters A–Z or numbers, without spaces or punctuation.',
  INVALID_BANNER:'Choose a valid banner.',
  GUILD_EXISTS:'You already have a guild.',
  GUILD_FULL:'Your guild has reached its member limit.',
  INSUFFICIENT_GOLD:'You do not have enough gold.',
  PRICE_CHANGED:'The price changed. Review the current offer before hiring again.',
  CANDIDATE_UNAVAILABLE:'This candidate is no longer available.',
  RECEIPT_CONFLICT:'This request conflicts with an earlier action. Refresh and try again.',
  NOT_FOUND:'This guild or offer is unavailable.',
  UNAUTHENTICATED:'No verified session. Use the isolated local test environment.',
  SYNCING:'Your guild is synchronizing. Refresh or retry shortly.',
  INVALID_REQUEST:'The request was not valid.',
  MEMBER_BUSY:'This member is busy.',
  MEMBER_UNAVAILABLE:'This member is unavailable.',
  ACTIVITY_INVALID_STATE:'This activity can no longer be cancelled.',
  ACTIVITY_DUE:'This activity is already due. Refresh to see the result.',
  OFFER_UNAVAILABLE:'This offer is no longer available.',
  CLASS_REQUIRED:'The required class is not met.',
  MEMBER_LEVEL_REQUIRED:'The required member level is not met.',
  STALE_STATE:'The mission preview changed. Preview it again before starting.'
};
function message(e:unknown) {
  return e instanceof ApiError && Object.hasOwn(messages,e.code) ? messages[e.code]! : 'Unable to verify server state. Refresh and try again.';
}
async function request<T>(path:string, body?:Command['body']|{member_id:string}):Promise<T> {
  const response = await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(10000),...(body ? {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }: {})});
  const data = await response.json();
  if (!response.ok) throw new ApiError(response.status,data?.error?.code ?? 'UNAVAILABLE');
  return data as T;
}
async function timed<T>(path:string):Promise<Timed<T>> {
  const data=await request<T>(path);return {data,sampledAt:performance.now()};
}
async function load(cursor:string|null):Promise<Snapshot|null> {
  let guild:GuildView;
  try { guild=await request<GuildView>('/api/guild'); }
  catch(e) { if(e instanceof ApiError && e.status===404 && e.code==='NOT_FOUND') return null; throw e; }
  const path='/api/guild/'+guild.id;
  for(let i=0;i<3;i++){
    // The board and candidate pool may lazily mutate. Read them before collecting a revision-consistent snapshot.
    const r=await timed<RecruitView>(path+'/recruitment');
    const board=await request<Board>(path+'/mission-board');
    const [roster,active,newest]=await Promise.all([request<RosterView>(path+'/members'),timed<Active>(path+'/missions/active'),request<History>(path+'/mission-reports')]);
    const training=await Promise.all(roster.members.map(m=>timed<Training>(path+'/members/'+m.id+'/training')));
    const history=cursor?await request<History>(path+'/mission-reports?before='+encodeURIComponent(cursor)):newest;
    const revision=roster.guild.revision;
    if([r.data.revision,board.revision,active.data.revision,newest.revision,history.revision,...training.map(t=>t.data.revision)].every(x=>x===revision))
      return {roster,recruit:r.data,sampledAt:r.sampledAt,board,active,training,history,newest};
  }
  throw new Error('State changed concurrently');
}
const colors = ['red','blue','green','black','white','gold'] as const;
const patterns = ['solid','striped','divided'] as const;
function capitalize(text:string){return text.charAt(0).toUpperCase()+text.slice(1);}
function Attrs({values}:{values:LabeledAttribute[]}){
  return <dl className="attributes">{values.map(a=><div key={a.id}><dt>{a.label}</dt><dd>{a.value}</dd></div>)}</dl>;
}
function NewGuild({disabled,submit}:{disabled:boolean;submit:(payload:FoundingPayload)=>void}){
  const [name,setName]=useState('');
  const [color,setColor]=useState<FoundingPayload['banner']['color']>('blue');
  const [pattern,setPattern]=useState<FoundingPayload['banner']['pattern']>('solid');
  const valid=name.length>=3&&name.length<=32&&!/[^A-Za-z0-9]/.test(name);
  function onSubmit(e:FormEvent){e.preventDefault();if(valid)submit({name,banner:{color,pattern}});}
  return <section className="panel"><h2>Create your guild</h2><form onSubmit={onSubmit}>
    <label htmlFor="guild-name">Guild name</label>
    <input id="guild-name" value={name} onChange={e=>setName(e.target.value)} aria-describedby="name-help" aria-invalid={name.length>0&&!valid} disabled={disabled} required maxLength={32} autoComplete="off"/>
    <p id="name-help" className="muted">3–32 English letters or numbers. No spaces or punctuation.</p>
    <div className="form-grid"><div><label htmlFor="banner-color">Banner color</label><select id="banner-color" value={color} disabled={disabled} onChange={e=>setColor(e.target.value as typeof color)}>{colors.map(x=><option key={x} value={x}>{capitalize(x)}</option>)}</select></div>
    <div><label htmlFor="banner-pattern">Banner pattern</label><select id="banner-pattern" value={pattern} disabled={disabled} onChange={e=>setPattern(e.target.value as typeof pattern)}>{patterns.map(x=><option key={x} value={x}>{capitalize(x)}</option>)}</select></div></div>
    <button className="primary" type="submit" disabled={!valid||disabled}>Create guild</button>
  </form></section>;
}
export function Game(){
  const [snapshot,setSnapshot]=useState<Snapshot|null|undefined>(undefined);
  const [page,setPage]=useState<Page>('Guild');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [retry,setRetry]=useState<Command|null>(null);
  const [tick,setTick]=useState(0);
  const [memberId,setMemberId]=useState('');
  const [preview,setPreview]=useState<Preview|null>(null);
  const cursor=useRef<string|null>(null);
  const locked=useRef(false);
  const unresolved=useRef(false);
  const refresh=useCallback(async()=>{
    if(locked.current||unresolved.current)return;
    locked.current=true;setBusy(true);setError('');
    try{const next=await load(cursor.current);setSnapshot(next);setPreview(old=>old?.revision===next?.roster.guild.revision?old:null);}
    catch(e){setSnapshot(undefined);setError(message(e));}
    finally{locked.current=false;setBusy(false);}
  },[]);
  useEffect(()=>{void refresh();const onFocus=()=>{if(document.visibilityState==='visible')void refresh();};
    window.addEventListener('focus',onFocus);window.addEventListener('online',onFocus);document.addEventListener('visibilitychange',onFocus);
    const interval=window.setInterval(()=>setTick(t=>t+1),1000);
    const poll=window.setInterval(onFocus,20000);
    return()=>{window.removeEventListener('focus',onFocus);window.removeEventListener('online',onFocus);document.removeEventListener('visibilitychange',onFocus);window.clearInterval(interval);window.clearInterval(poll);};
  },[refresh]);
  const remaining=snapshot?Math.max(0,Math.ceil((Date.parse(snapshot.recruit.expires_at)-Date.parse(snapshot.recruit.server_now)-(performance.now()-snapshot.sampledAt))/1000)):0;
  const due=snapshot?.training.some(t=>secondsLeft(t.data.due_at,t.data.server_now,t.sampledAt)===0)??false;
  useEffect(()=>{if(snapshot&&(remaining===0||due)&&document.visibilityState==='visible')void refresh();},[remaining,due,tick,refresh,snapshot]);
  function chooseMember(id:string){setMemberId(id);setPreview(null);}
  async function inspect(offerId:string){
    if(locked.current||!snapshot||!memberId)return;
    locked.current=true;setBusy(true);setError('');setPreview(null);
    try{
      const p=await request<Preview>('/api/guild/'+snapshot.roster.guild.id+'/missions/offers/'+offerId+'/preview',{member_id:memberId});
      if(p.revision!==snapshot.roster.guild.revision){setSnapshot(await load(cursor.current));setError('The guild changed. Preview the mission again.');}
      else setPreview(p);
    }catch(e){setError(message(e));}
    finally{locked.current=false;setBusy(false);}
  }
  function historyPage(id:string|null){if(locked.current||unresolved.current)return;cursor.current=id;void refresh();}

  async function run(command:Command){
    if(locked.current)return;
    locked.current=true;setBusy(true);setError('');setNotice('');
    let confirmed=false;
    try{
      await request(command.path,command.body);confirmed=true;setRetry(null);unresolved.current=false;
      setNotice(command.notice);setPage(command.page);setPreview(null);
      setSnapshot(await load(cursor.current));
    }catch(e){
      if(confirmed){setSnapshot(undefined);setError('Action confirmed by the server, but the latest state could not be loaded. Refresh.');}
      else if(e instanceof ApiError && e.status>=400&&e.status<500){
        setRetry(null);unresolved.current=false;setError(message(e));
        try{const next=await load(cursor.current);setSnapshot(next);setPreview(old=>old?.revision===next?.roster.guild.revision?old:null);}catch{setSnapshot(undefined);}
      }else{
        unresolved.current=true;setRetry(command);setError(e instanceof ApiError&&e.code==='SYNCING'?message(e):'The result could not be verified. Retry the same action safely.');
      }
    }finally{locked.current=false;setBusy(false);}
  }
  function create(payload:FoundingPayload){void run({path:'/api/guild',body:{client_request_id:crypto.randomUUID(),payload},notice:'Guild created.',page:'Guild'});}
  function hire(c:LabeledCandidate){
    if(!snapshot)return;
    void run({path:'/api/guild/'+snapshot.roster.guild.id+'/recruitment/'+c.id+'/hire',body:{client_request_id:crypto.randomUUID(),payload:{expected_price:c.price}},notice:'Member recruited.',page:'Roster'});
  }
  function act(path:string,payload:Record<string,string>,notice:string){
    if(!snapshot)return;
    const next=path.endsWith('/start')?'Active':page;
    void run({path:'/api/guild/'+snapshot.roster.guild.id+path,body:{client_request_id:crypto.randomUUID(),payload},notice,page:next});
  }
  const disabled=busy||!!retry||due;

  const guild=snapshot?.roster.guild;
  const recruit=snapshot?.recruit;
  const firstFree=recruit?.candidates.some(c=>c.price==='0')??false;
  return <main className="game">
    <header className="masthead"><h1>Guildmaster</h1><button onClick={()=>void refresh()} disabled={busy||!!retry}>Refresh</button></header>
    {guild&&<nav className="navigation" aria-label="Guild navigation">{(['Guild','Roster','Board'] as const).map(x=><button key={x} aria-current={(x==='Roster'?['Roster','Recruit'].includes(page):x==='Board'?['Board','Active','History'].includes(page):page===x)?'page':undefined} onClick={()=>setPage(x)}>{x==='Roster'?'Members':x==='Board'?'Missions':x}</button>)}</nav>}
    <div className="game-scroll">
    {error&&<p role="alert" className="error">{error}</p>}
    <p role="status" className="status">{busy?'Contacting server…':notice}</p>
    {retry&&<button className="primary" disabled={busy} onClick={()=>void run(retry)}>Retry same action</button>}
    {snapshot===undefined&&!busy&&!error&&<p>Loading guild…</p>}
    {snapshot===null&&<NewGuild disabled={disabled} submit={create}/>}
    {guild&&recruit&&snapshot&&<>
      {['Board','Active','History'].includes(page)&&<nav className="subnavigation" aria-label="Mission navigation">{(['Board','Active','History'] as const).map(x=><button key={x} aria-current={page===x?'page':undefined} onClick={()=>{setPage(x);if(x==='History'&&cursor.current)historyPage(null);}}>{x}</button>)}</nav>}
      {['Roster','Recruit'].includes(page)&&<nav className="subnavigation" aria-label="Member navigation"><button aria-current={page==='Roster'?'page':undefined} onClick={()=>setPage('Roster')}>Roster</button><button aria-current={page==='Recruit'?'page':undefined} onClick={()=>setPage('Recruit')}>Recruit</button></nav>}

      <section className="panel guild-summary" aria-label="Guild summary"><div><h2>{guild.name}</h2><p className="muted">{capitalize(guild.banner.color)} · {capitalize(guild.banner.pattern)} banner</p></div>
        <dl className="metrics"><div><dt>Guild level</dt><dd>{guild.level}</dd></div><div><dt>Guild XP</dt><dd>{guild.xp}</dd></div><div><dt>Gold</dt><dd>{guild.gold_balance}</dd></div><div><dt>Members</dt><dd>{guild.member_count} / {guild.member_capacity}</dd></div></dl></section>
      {page==='Guild'&&<section className="panel"><h2>Guild</h2>{guild.member_count===0?<><p>Your guild has no members yet.</p><button className="primary" onClick={()=>setPage('Recruit')}>Recruit your first member — Free</button></>:<>{snapshot.newest.reports.some(r=>!r.read_at)&&<p><button onClick={()=>{setPage('History');historyPage(null);}}>Read new reports</button></p>}
        {snapshot.roster.members.map(m=><div className="overview-member" key={m.id}><strong>{m.name}</strong><Status value={snapshot.training.find(t=>t.data.member_id===m.id)!}/>
          <div className="subnavigation"><button onClick={()=>{chooseMember(m.id);setPage('Roster');}}>View member</button><button onClick={()=>{chooseMember(m.id);setPage('Board');}}>Choose mission</button></div></div>)}</>}</section>}
      {page==='Roster'&&<section><div className="section-title"><h2>Members</h2></div>
        {snapshot.roster.members.length===0&&<p>No members. Recruit your first member for free.</p>}
        <div className="cards">{snapshot.roster.members.map(m=><article className="panel" key={m.id}><h3>{m.name}</h3><p>{m.class_label} · Level {m.level} · XP {m.xp}</p><p className="muted">Base attributes</p><Attrs values={m.attributes}/><Status value={snapshot.training.find(t=>t.data.member_id===m.id)!}/><div className="subnavigation"><button onClick={()=>chooseMember(memberId===m.id?'':m.id)}>{memberId===m.id?'Close training':'Training'}</button><button onClick={()=>{chooseMember(m.id);setPage('Board');}}>Choose mission</button></div>
        {memberId===m.id&&<TrainingPanel member={m} value={snapshot.training.find(t=>t.data.member_id===m.id)!} disabled={disabled} act={act}/>}</article>)}</div></section>}
      {page==='Recruit'&&<section><h2>Recruit</h2>{firstFree&&<p>Your first recruitment is free.</p>}
        <p>New candidates in {Math.floor(remaining/3600)}h {Math.floor((remaining%3600)/60)}m {remaining%60}s</p>
        {recruit.member_count>=recruit.member_capacity&&<p>Guild full. No member slots available.</p>}
        {recruit.candidates.length===0&&<p>No available candidates. Wait for the next rotation.</p>}
        <div className="cards">{recruit.candidates.map(c=>{
          const full=recruit.member_count>=recruit.member_capacity, poor=BigInt(recruit.gold_balance)<BigInt(c.price);
          const reason=full?'Guild full':poor?'Need '+(BigInt(c.price)-BigInt(recruit.gold_balance)).toString()+' more gold':null;
          return <article className="panel candidate" key={c.id}><h3>{c.name}</h3><p>{c.class_label} · Level {c.level}</p><Attrs values={c.attributes}/><p className="price">{c.price==='0'?'Free':c.price+' gold'}</p>
            {reason&&<p className="muted">{reason}</p>}<button className="primary" disabled={disabled||remaining===0||!!reason} onClick={()=>hire(c)}>Recruit {c.name}</button></article>;
        })}</div></section>}
      {page==='Board'&&<MissionBoard board={snapshot.board} members={snapshot.roster.members} memberId={memberId} setMember={chooseMember} preview={preview} inspect={id=>void inspect(id)} disabled={disabled} act={act} reason={code=>messages[code]??'This member is unavailable.'}/>}
      {page==='Active'&&<ActiveMissions active={snapshot.active} members={snapshot.roster.members} training={snapshot.training}/>}
      {page==='History'&&<Reports history={snapshot.history} disabled={disabled} act={act} older={historyPage} newest={()=>historyPage(null)} hasCursor={cursor.current!==null}/>}
    </>}
    </div>
  </main>;
}
