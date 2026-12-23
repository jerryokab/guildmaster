import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { FoundingPayload, GuildView } from '../../../packages/contracts/src/guild.js';
import type { LabeledAttribute, LabeledCandidate, RecruitView, RosterView } from '../../../packages/contracts/src/member.js';

type Page = 'Guild' | 'Roster' | 'Recruit';
type Snapshot = {roster:RosterView; recruit:RecruitView; sampledAt:number};
type Command = {path:string; body:{client_request_id:string; payload:FoundingPayload|{expected_price:string}}};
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
  INVALID_REQUEST:'The request was not valid.'
};
function message(e:unknown) {
  return e instanceof ApiError && Object.hasOwn(messages,e.code) ? messages[e.code]! : 'Unable to verify server state. Refresh and try again.';
}
async function request<T>(path:string, body?:Command['body']):Promise<T> {
  const response = await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(10000),...(body ? {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }: {})});
  const data = await response.json();
  if (!response.ok) throw new ApiError(response.status,data?.error?.code ?? 'UNAVAILABLE');
  return data as T;
}
async function load():Promise<Snapshot|null> {
  let guild:GuildView;
  try { guild=await request<GuildView>('/api/guild'); }
  catch(e) { if(e instanceof ApiError && e.status===404 && e.code==='NOT_FOUND') return null; throw e; }
  const path='/api/guild/'+guild.id;
  for(let i=0;i<3;i++){
    const [roster,recruit]=await Promise.all([request<RosterView>(path+'/members'),request<RecruitView>(path+'/recruitment')]);
    if(roster.guild.revision===recruit.revision) return {roster,recruit,sampledAt:performance.now()};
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
  const locked=useRef(false);
  const unresolved=useRef(false);
  const refresh=useCallback(async()=>{
    if(locked.current||unresolved.current)return;
    locked.current=true;setBusy(true);setError('');
    try{setSnapshot(await load());}
    catch(e){setSnapshot(undefined);setError(message(e));}
    finally{locked.current=false;setBusy(false);}
  },[]);
  useEffect(()=>{void refresh();const onFocus=()=>{if(document.visibilityState==='visible')void refresh();};
    window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);
    const interval=window.setInterval(()=>setTick(t=>t+1),1000);
    return()=>{window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);window.clearInterval(interval);};
  },[refresh]);
  const remaining=snapshot?Math.max(0,Math.ceil((Date.parse(snapshot.recruit.expires_at)-Date.parse(snapshot.recruit.server_now)-(performance.now()-snapshot.sampledAt))/1000)):0;
  useEffect(()=>{if(snapshot&&remaining===0&&!busy&&!retry)void refresh();},[snapshot,remaining,busy,retry,refresh,tick]);
  async function run(command:Command){
    if(locked.current)return;
    locked.current=true;setBusy(true);setError('');setNotice('');
    let confirmed=false;
    try{
      await request(command.path,command.body);confirmed=true;setRetry(null);unresolved.current=false;
      setNotice(command.path==='/api/guild'?'Guild created.':'Member recruited.');
      setPage(command.path==='/api/guild'?'Guild':'Roster');
      setSnapshot(await load());
    }catch(e){
      if(confirmed){setSnapshot(undefined);setError('Action confirmed by the server, but the latest state could not be loaded. Refresh.');}
      else if(e instanceof ApiError && e.status>=400&&e.status<500){
        setRetry(null);unresolved.current=false;setError(message(e));
        try{setSnapshot(await load());}catch{setSnapshot(undefined);}
      }else{
        unresolved.current=true;setRetry(command);setError(e instanceof ApiError&&e.code==='SYNCING'?message(e):'The result could not be verified. Retry the same action safely.');
      }
    }finally{locked.current=false;setBusy(false);}
  }
  function create(payload:FoundingPayload){void run({path:'/api/guild',body:{client_request_id:crypto.randomUUID(),payload}});}
  function hire(c:LabeledCandidate){
    if(!snapshot)return;
    void run({path:'/api/guild/'+snapshot.roster.guild.id+'/recruitment/'+c.id+'/hire',body:{client_request_id:crypto.randomUUID(),payload:{expected_price:c.price}}});
  }
  const disabled=busy||!!retry;
  const guild=snapshot?.roster.guild;
  const recruit=snapshot?.recruit;
  const firstFree=recruit?.candidates.some(c=>c.price==='0')??false;
  return <main className="game">
    <header className="masthead"><h1>Guildmaster</h1><button onClick={()=>void refresh()} disabled={disabled}>Refresh</button></header>
    {guild&&<nav className="navigation" aria-label="Guild navigation">{(['Guild','Roster','Recruit'] as const).map(x=><button key={x} aria-current={page===x?'page':undefined} onClick={()=>setPage(x)}>{x==='Roster'?'Members':x}</button>)}</nav>}
    <div className="game-scroll">
    {error&&<p role="alert" className="error">{error}</p>}
    <p role="status" className="status">{busy?'Contacting server…':notice}</p>
    {retry&&<button className="primary" disabled={busy} onClick={()=>void run(retry)}>Retry same action</button>}
    {snapshot===undefined&&!busy&&!error&&<p>Loading guild…</p>}
    {snapshot===null&&<NewGuild disabled={disabled} submit={create}/>}
    {guild&&recruit&&snapshot&&<>
      <section className="panel guild-summary" aria-label="Guild summary"><div><h2>{guild.name}</h2><p className="muted">{capitalize(guild.banner.color)} · {capitalize(guild.banner.pattern)} banner</p></div>
        <dl className="metrics"><div><dt>Guild level</dt><dd>{guild.level}</dd></div><div><dt>Guild XP</dt><dd>{guild.xp}</dd></div><div><dt>Gold</dt><dd>{guild.gold_balance}</dd></div><div><dt>Members</dt><dd>{guild.member_count} / {guild.member_capacity}</dd></div></dl></section>
      {page==='Guild'&&<section className="panel"><h2>Guild</h2>{guild.member_count===0?<><p>Your guild has no members yet.</p><button className="primary" onClick={()=>setPage('Recruit')}>Recruit your first member — Free</button></>:<><p>{guild.member_count} member{guild.member_count===1?'':'s'} in your guild.</p><button onClick={()=>setPage('Roster')}>View members</button></>}</section>}
      {page==='Roster'&&<section><div className="section-title"><h2>Members</h2><button onClick={()=>setPage('Recruit')}>Recruit</button></div>
        {snapshot.roster.members.length===0&&<p>No members. Recruit your first member for free.</p>}
        <div className="cards">{snapshot.roster.members.map(m=><article className="panel" key={m.id}><h3>{m.name}</h3><p>{m.class_label} · Level {m.level} · XP {m.xp}</p><p className="muted">Base attributes</p><Attrs values={m.attributes}/></article>)}</div></section>}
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
    </>}
    </div>
  </main>;
}
