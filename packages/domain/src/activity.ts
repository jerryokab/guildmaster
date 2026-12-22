export const activityKinds = ['training','mission','recovery','returning'] as const;
export type ActivityKind = typeof activityKinds[number];
export type ActivityStatus = 'active' | 'awaiting_decision' | 'completed' | 'cancelled';
export type MemberState = 'available' | 'training' | 'on_mission' | 'awaiting_decision' | 'recovering' | 'returning';
export type ActivityPhase = {kind:ActivityKind;status:ActivityStatus;started_at:Date;due_at:Date|null;finished_at:Date|null};
export type Availability = {state:MemberState;dismissed:boolean};

export function utcDate(value:Date):Date {
  if(!(value instanceof Date)||!Number.isSafeInteger(value.getTime()))throw new RangeError('Invalid UTC timestamp');
  return new Date(value.getTime());
}
export function addMilliseconds(start:Date,milliseconds:number):Date {
  const ms=utcDate(start).getTime();
  if(!Number.isSafeInteger(milliseconds)||milliseconds<1||!Number.isSafeInteger(ms+milliseconds))throw new RangeError('Invalid time interval');
  return utcDate(new Date(ms+milliseconds));
}
export function timedDue(start:Date,seconds:number):Date {
  if(!Number.isSafeInteger(seconds)||seconds<1||!Number.isSafeInteger(seconds*1000))throw new RangeError('Invalid duration seconds');
  return addMilliseconds(start,seconds*1000);
}
export function availability(phase:ActivityPhase|null,dismissed:boolean):Availability {
  if(typeof dismissed!=='boolean')throw new Error('Invalid dismissal marker');
  if(!phase)return {state:'available',dismissed};
  if(!activityKinds.includes(phase.kind))throw new Error('Invalid activity kind');
  const start=utcDate(phase.started_at).getTime();
  if(phase.status==='active'){
    if(phase.due_at===null||utcDate(phase.due_at).getTime()<=start||phase.finished_at!==null||dismissed)throw new Error('Invalid active activity');
    const states:Record<ActivityKind,MemberState>={training:'training',mission:'on_mission',recovery:'recovering',returning:'returning'};
    return {state:states[phase.kind],dismissed:false};
  }
  if(phase.status==='awaiting_decision'){
    if(phase.kind!=='mission'||phase.due_at!==null||phase.finished_at!==null||dismissed)throw new Error('Invalid pending decision activity');
    return {state:'awaiting_decision',dismissed:false};
  }
  if(phase.status==='completed'||phase.status==='cancelled'){
    if(phase.due_at!==null||phase.finished_at===null||utcDate(phase.finished_at).getTime()<start)throw new Error('Invalid terminal activity');
    return {state:'available',dismissed};
  }
  throw new Error('Invalid activity status');
}
