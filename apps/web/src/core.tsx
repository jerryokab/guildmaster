import type { MemberView } from '../../../packages/contracts/src/member.js';
import type { readTraining } from '../../../packages/persistence/src/training.js';
import type { readStarterBoard } from '../../../packages/persistence/src/mission-board.js';
import type { previewMission,readActiveMissions } from '../../../packages/persistence/src/missions.js';

export type Training = Awaited<ReturnType<typeof readTraining>>;
export type Board = Awaited<ReturnType<typeof readStarterBoard>>;
export type Preview = Awaited<ReturnType<typeof previewMission>>;
export type Active = Awaited<ReturnType<typeof readActiveMissions>>;
type ReportSnapshot = {
  mission:{title:string}; participant:{name:string}; chance:{display_percent:string;risk_label:string};
  result:'success'|'failure'; text:string; rewards:{gold:number;member_xp:number;guild_xp:number};
  progression:{guild:{before:{level:number};after:{level:number}};member:{before:{level:number};after:{level:number}}};
  recovery_seconds:number;available_at:string;
};
export type History = {revision:string;reports:{id:string;resolved_at:string;read_at:string|null;snapshot:ReportSnapshot}[];next_before:string|null};
export type Timed<T>={data:T;sampledAt:number};
export function secondsLeft(due:string|null,serverNow:string,sampledAt:number){
  return due===null?null:Math.max(0,Math.ceil((Date.parse(due)-Date.parse(serverNow)-(performance.now()-sampledAt))/1000));
}
export function duration(seconds:number){
  return [Math.floor(seconds/3600)?Math.floor(seconds/3600)+'h':'',Math.floor(seconds%3600/60)?Math.floor(seconds%3600/60)+'m':'',seconds%60?seconds%60+'s':''].filter(Boolean).join(' ')||'0s';
}
const states:Record<Training['state'],string>={available:'Available',training:'Training',on_mission:'On mission',recovering:'Recovering',returning:'Returning',awaiting_decision:'Awaiting decision'};
export function Status({value}:{value:Timed<Training>}){
  const t=value.data,left=secondsLeft(t.due_at,t.server_now,value.sampledAt);
  return <p className="member-status"><strong>{states[t.state]}</strong>{left!==null&&<> · {left===0?'Awaiting server update':duration(left)}</>}</p>;
}
type Action=(path:string,payload:Record<string,string>,notice:string)=>void;
export function TrainingPanel({member,value,disabled,act}:{member:MemberView;value:Timed<Training>;disabled:boolean;act:Action}){
  const t=value.data;
  return <section className="training-panel"><h4>Training</h4>
    {t.active?<><p>Training {member.attributes.find(a=>a.id===t.active?.attribute_id)?.label??t.active.attribute_id}.</p>
      <p className="muted">Cancelling forfeits this attribute increase.</p><button disabled={disabled||secondsLeft(t.due_at,t.server_now,value.sampledAt)===0} onClick={()=>act('/activities/'+t.active!.activity_id+'/cancel-training',{},'Training cancelled.')}>Cancel training</button></>:
      t.state==='available'?<><p>Train one attribute for free. Your member will be busy until training finishes.</p><div className="training-options">{t.options.map(o=>{
        const label=member.attributes.find(a=>a.id===o.attribute_id)?.label??o.attribute_id;
        return <div key={o.attribute_id}><p>{label}: {o.base_value} → {(BigInt(o.base_value)+1n).toString()} · {duration(o.duration_seconds)}</p><button disabled={disabled} onClick={()=>act('/members/'+member.id+'/train',{attribute_id:o.attribute_id},'Training started.')}>Train {label}</button></div>;
      })}</div></>:<p>Training is unavailable while this member is busy.</p>}
  </section>;
}
export function MissionBoard({board,members,memberId,setMember,preview,inspect,disabled,act,reason}:{board:Board;members:MemberView[];memberId:string;setMember:(id:string)=>void;preview:Preview|null;inspect:(id:string)=>void;disabled:boolean;act:Action;reason:(code:string)=>string}){
  return <section><h2>Mission board</h2>{members.length===0?<p>Recruit a member to unlock missions.</p>:<><label htmlFor="mission-member">Select a member</label><select id="mission-member" value={memberId} onChange={e=>setMember(e.target.value)} disabled={disabled}><option value="">Choose a member</option>{members.map(m=><option key={m.id} value={m.id}>{m.name} · {m.class_label} L{m.level}</option>)}</select></>}
    {board.offers.length===0&&members.length>0&&<p>No current offers.</p>}
    <div className="cards">{board.offers.map(o=>{
      const p=preview?.offer_id===o.id&&preview.member_id===memberId?preview:null;
      return <article className="panel mission-offer" key={o.id}><h3>{o.title}</h3><p className="muted">{o.category} · {duration(o.duration_seconds)}</p><p>{o.description}</p>
        <p>Requires {o.allowed_classes.map(c=>c.label).join(' / ')} · Member level {o.member_level_min} · Guild level {o.guild_level_min}</p><p>{o.main_attribute.label} · Difficulty {o.difficulty}</p>
        <p>Success: {o.success_rewards.gold} gold · {o.success_rewards.memberXp} member XP · {o.success_rewards.guildXp} guild XP</p>
        <button disabled={disabled||!memberId} onClick={()=>inspect(o.id)}>Preview mission</button>
        {p&&<div className="mission-preview"><p><strong>{p.chance.display_percent} · {p.chance.risk_label}</strong></p><p>On failure: {p.failure_member_xp} member XP, no gold or guild XP{p.failure_recovery_seconds>0?', '+duration(p.failure_recovery_seconds)+' recovery':''}.</p>
          {!p.eligible&&<p className="error">{p.reasons.map(reason).join(' ')}</p>}
          <button className="primary" disabled={disabled||!p.eligible} onClick={()=>act('/missions/offers/'+o.id+'/start',{member_id:memberId,expected_quote:p.expected_quote},'Mission started.')}>Start mission</button></div>}
      </article>;
    })}</div></section>;
}
export function ActiveMissions({active,members,training}:{active:Timed<Active>;members:MemberView[];training:Timed<Training>[]}){
  return <section><h2>Active missions</h2>{active.data.active.length===0&&<p>No missions in progress.</p>}
    {active.data.active.map(a=><article className="panel" key={a.run_id}><h3>{a.title}</h3><p>{members.find(m=>m.id===a.member_id)?.name} · {a.chance.display_percent} success chance</p><p>{duration(secondsLeft(a.due_at,active.data.server_now,active.sampledAt)??0)} remaining</p></article>)}
    {training.filter(t=>t.data.state==='recovering').map(t=><article className="panel" key={t.data.member_id}><h3>{members.find(m=>m.id===t.data.member_id)?.name}</h3><Status value={t}/></article>)}</section>;
}
export function Reports({history,disabled,act,older,newest,hasCursor}:{history:History;disabled:boolean;act:Action;older:(id:string)=>void;newest:()=>void;hasCursor:boolean}){
  return <section><h2>Mission history</h2>{history.reports.length===0&&<p>No completed missions yet.</p>}
    {history.reports.map(r=>{const s=r.snapshot;return <article className="panel mission-report" key={r.id}><h3>{s.mission.title}</h3><p>{s.participant.name} · {new Date(r.resolved_at).toLocaleString()} · <strong>{s.result==='success'?'Success':'Failed'}</strong></p>
      <p>{s.text}</p><p>Accepted chance: {s.chance.display_percent} · {s.chance.risk_label}</p><p>Awarded: {s.rewards.gold} gold · {s.rewards.member_xp} member XP · {s.rewards.guild_xp} guild XP</p>
      <p>Member level {s.progression.member.after.level} · Guild level {s.progression.guild.after.level}</p>{s.recovery_seconds>0&&<p>Recovery: {duration(s.recovery_seconds)} · Available at {new Date(s.available_at).toLocaleString()}</p>}
      {r.read_at?<p>Read</p>:<button disabled={disabled} onClick={()=>act('/mission-reports/'+r.id+'/read',{},'Report marked as read.')}>Mark as read</button>}</article>;})}
    <div className="section-title">{hasCursor&&<button disabled={disabled} onClick={newest}>Newest reports</button>}{history.next_before&&<button disabled={disabled} onClick={()=>older(history.next_before!)}>Older reports</button>}</div></section>;
}
