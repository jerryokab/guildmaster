"""Reproducible offline design simulation, not game implementation.
Run beside Content-Package.md. Output JSON to stdout."""
from pathlib import Path
import math, random, re, statistics, json, sys
from dataclasses import dataclass
from collections import Counter
H=7*1440
N=int(sys.argv[1]) if len(sys.argv)>1 else 200
@dataclass(frozen=True)
class Mission:
    id:str; ml:int; gl:int; stat:int; diff:int; duration:int; gold:int; mxp:int; gxp:int; deadline:int; decision:bool; recovery:int
rec=[0,3,0,0,2,5,0,4,4,3,15,15,5,0,20,0,35,25,40,10]
M={}
for l in Path(__file__).with_name('Content-Package.md').read_text().splitlines():
    if not re.match(r'^\| M\d{3} \|',l): continue
    a=[x.strip() for x in l.split('|')[1:-1]]
    mid=int(a[0][1:])
    M[mid]=Mission(a[0],int(a[3]),int(a[4]),['STR','AGI','INT'].index(a[5]),*map(int,a[6:11]),int(a[11].split()[0]) if a[11]!='—' else 0,a[12].startswith('End'),rec[mid-1])
assert len(M)==20
PROFILES=[(9,5,4),(9,6,5),(8,7,7)]
CAND=[(s,a,i) for s in range(7,12) for a in range(4,9) for i in range(3,8) if 18<=s+a+i<=22]
def cap(gl): return 2 if gl==1 else 3 if gl<4 else 4 if gl<6 else 5 if gl<8 else 6 if gl<10 else 7
def need(l,guild=False): return math.ceil((40 if guild else 50)*l**(1.6 if guild else 1.5))
def train_time(v):
    pts=[(1,2),(5,5),(10,15),(20,45),(30,90),(50,240)]
    for (a,b),(c,d) in zip(pts,pts[1:]):
        if v<=c: return math.ceil(b+(v-a)*(d-b)/(c-a))
    return 240+10*(v-50)
def visits(profile):
    # All start with a short introduction. Hours since founding, not clock times.
    if profile=='frequent': return sorted(set(list(range(0,61,5))+[120,240,480,720]+[d*1440+h for d in range(1,7) for h in (0,240,480,720,960)] + [H]))
    if profile=='casual': return [0,5,240,480,720]+[d*1440+h for d in range(1,7) for h in (0,360,720)]+[H]
    # Stress test: intense first hour then visits every hour for 16 hours/day.
    return sorted(set(list(range(0,61,2))+[d*1440+h for d in range(7) for h in range(60,961,60)]+[H]))
class Run:
    def __init__(self,seed,strategy,profile,variant='base'):
        self.r=random.Random(seed); self.strategy=strategy; self.profile=profile; self.variant=variant
        self.t=0; self.gold=0; self.earned=0; self.gl=1; self.gxp=0
        self.members=[self.member(PROFILES[seed%3])]
        self.board=[(i,None) for i in (1,2,3,4,10)]
        self.cool=[]; self.pool=[]; self.pool_epoch=-1; self.wins=self.losses=self.started=self.trained=self.declines=self.expired=self.urgent_started=0
        self.gear_buys=self.recruits=self.loot=0; self.first_win=self.first_invest=self.first_recruit=self.first_gear=self.gl2=self.ml2=None
        self.waits=0; self.blocked=0; self.idle_visits=0; self.actions=0; self.history=Counter(); self.tot_train=0; self.mission_time=0
    def member(self,stats):
        return {'s':list(stats),'g':0,'glvl':0,'l':1,'xp':0,'act':None}
    def p(self,m,mid):
        q=M[mid]; return min(1,(m['s'][q.stat]+(m['g'] if q.stat==0 else 0))/q.diff)
    def level(self,m,x):
        m['xp']+=x
        while m['xp']>=need(m['l']):
            m['xp']-=need(m['l']);m['l']+=1
            if m['l']>=2 and self.ml2 is None:self.ml2=self.t
    def finish(self,m,id,boost=0):
        q=M[id]; p=min(1,max(0,self.p(m,id)+boost))
        win=self.r.random()<p
        if win:
            self.gold+=q.gold;self.earned+=q.gold;self.wins+=1;self.history[id]+=1
            if self.first_win is None:self.first_win=self.t
            self.level(m,q.mxp); self.gxp+=q.gxp
            while self.gxp>=need(self.gl,True):
                self.gxp-=need(self.gl,True);self.gl+=1
                if self.gl>=2 and self.gl2 is None:self.gl2=self.t
            if id==11:
                self.loot+=1
                # Free recovered +1 STR can be equipped if no gear.
                if m['g']==0:m['g']=1
            if id==16:self.loot+=1 # INT quill retained, no auto-equip in STR-only purchase policy
            m['act']=None
        else:
            self.losses+=1; self.level(m,q.mxp//5)
            m['act']=('rest',self.t+q.recovery,0,0) if q.recovery else None
    def fill(self):
        # Weighted by roster, not just free members. Normal / urgent distinct IDs on board.
        existing={i for i,_ in self.board}; possible=[i for i,m in M.items() if i!=1 and m.gl<=self.gl and i not in existing]
        urgent=[i for i in possible if M[i].deadline]
        normal=[i for i in possible if not M[i].deadline]
        allowed=urgent if urgent and not any(M[i].deadline for i,_ in self.board) and self.r.random() < .05 else normal
        if not allowed: return
        weights=[]
        for i in allowed:
            eligible=[m for m in self.members if m['l']>=M[i].ml]
            v=max([self.p(m,i) for m in eligible],default=0)
            w=.15 if not eligible else .30+v
            if self.variant=='uniform':w=1
            # test variant with 1.5x emphasis on challenging / advanced content
            if self.variant=='advanced' and M[i].gl>1:w*=1.5
            weights.append(w)
        i=self.r.choices(allowed,weights=weights,k=1)[0]
        self.board.append((i,self.t+M[i].deadline if M[i].deadline else None))
    def advance(self,to):
        # Chronological auto-resolution and expiration while offline.
        while True:
            times=[m['act'][1] for m in self.members if m['act'] and m['act'][0]!='decision'] + [d for _,d in self.board if d is not None] + self.cool
            nxt=min(times,default=H+1)
            if nxt>to:break
            self.t=nxt
            for m in self.members:
                act=m['act']
                if not act or act[0]=='decision' or act[1]!=nxt:continue
                kind,_,id,boost=act
                if kind=='train':
                    m['s'][0]+=1; self.trained+=1; m['act']=None
                elif kind=='rest':m['act']=None
                elif kind=='mission' and M[id].decision:m['act']=('decision',nxt,id,0)
                else:self.finish(m,id,boost)
            exp=[(i,d) for i,d in self.board if d is not None and d<=nxt]
            for obj in exp:
                self.board.remove(obj);self.expired+=1;self.fill()
            while nxt in self.cool:
                self.cool.remove(nxt);self.fill()
        self.t=to
    def refresh_pool(self):
        epoch=self.t//360
        if epoch!=self.pool_epoch:
            self.pool=self.r.sample(CAND,3);self.pool_epoch=epoch
    def buy_recruit(self):
        if len(self.members)>=cap(self.gl):return False
        self.refresh_pool()
        if not self.pool:return False
        c=max(self.pool,key=lambda p:(p[0]+.15*(p[1]+p[2]),sum(p)))
        price=math.floor(30*(1+(sum(c)-20)*.05)+.5)
        if self.gold<price:return False
        self.gold-=price;self.pool.remove(c);self.members.append(self.member(c));self.recruits+=1
        if self.first_invest is None:self.first_invest=self.t
        if self.first_recruit is None:self.first_recruit=self.t
        return True
    def buy_equip(self):
        # Fixed +3 STR item, deliberately no cycling or sale. Rotating gear omitted.
        m=next((m for m in self.members if m['act'] is None and m['g']<3),None)
        if m is None or self.gold<30:return False
        self.gold-=30; m['g']=3;self.gear_buys+=1
        if self.first_invest is None:self.first_invest=self.t
        if self.first_gear is None:self.first_gear=self.t
        return True
    def invest(self):
        for _ in range(15):
            if self.strategy=='equipment':
                # Equip all unequipped members before expanding. If no free eligible member
                # reserve the gold instead of changing the strategy while they are busy.
                if any(m['g']<3 for m in self.members):ok=self.buy_equip()
                else:ok=self.buy_recruit()
            else:
                if len(self.members)<cap(self.gl):ok=self.buy_recruit()
                else:ok=self.buy_equip()
            if not ok:break
    def train(self,m):
        dt=train_time(m['s'][0]);m['act']=('train',self.t+dt,0,0);self.tot_train+=dt
    def visit(self,t,delta):
        self.advance(t)
        if t==H:return
        # Resolve pending decisions at the next visit. Decline all optional side objectives;
        # choose normal M009 safe tracks (+3 min); M018 standard route.
        for m in self.members:
            a=m['act']
            if a and a[0]=='decision':
                mid=a[2];self.waits+=self.t-a[1]
                if mid==9:
                    m['act']=('extra',t+3,mid,0);self.mission_time+=3
                else:self.finish(m,mid)
        self.invest()
        had_idle=False; hybrid_trained=False
        for m in self.members:
            if m['act'] is not None:continue
            had_idle=True
            # Training-first: complete intro before training, then STR target tied to guild level.
            if self.strategy=='training' and self.wins>0 and m['s'][0]<11+2*(self.gl-1):
                self.train(m);continue
            if self.strategy=='hybrid' and len(self.members)>=2 and delta>=120 and not hybrid_trained and m['s'][0]<11+2*(self.gl-1):
                self.train(m);hybrid_trained=True;continue
            opts=[x for x in self.board if M[x[0]].ml<=m['l']]
            if not opts:
                self.blocked+=1
                # Decline one ineligible normal offer per member; waiting slot starts now.
                bad=next((x for x in self.board if M[x[0]].ml>m['l'] and M[x[0]].deadline==0),None)
                if bad:self.board.remove(bad);self.cool.append(t+15);self.declines+=1
                self.train(m);continue
            if m is self.members[0] and self.started==0 and any(i==1 for i,d in opts): chosen=next(x for x in opts if x[0]==1)
            else:
                # Favor expected gold per real visit interval; penalize closing decision requiring another visit.
                # Prefer reasonable chances if any; still take a low-chance mission rather than lock up.
                safe=[x for x in opts if self.p(m,x[0])>=.55]
                def score(x):
                    i=x[0];q=M[i];p=self.p(m,i);occupied=max(delta,q.duration)+(delta if q.decision else 0)
                    return (p*q.gold/occupied,p,q.mxp,-i)
                chosen=max(safe or opts,key=score)
            mid=chosen[0];q=M[mid]
            self.board.remove(chosen); self.started+=1
            if q.deadline:self.urgent_started+=1
            self.fill()
            m['act']=('mission',t+q.duration,mid,0); self.mission_time+=q.duration
        self.actions+=1
        if not had_idle:self.idle_visits+=1
    def run(self):
        vs=visits(self.profile)
        for k,t in enumerate(vs):self.visit(t,vs[k+1]-t if k+1<len(vs) else 1)
        return dict(win=self.wins,fail=self.losses,started=self.started,earned=self.earned,gold=self.gold,gl=self.gl,roster=len(self.members),
                    trained=self.trained,gear=self.gear_buys,first_win=self.first_win,first_invest=self.first_invest,first_recruit=self.first_recruit,first_gear=self.first_gear,
                    gl2=self.gl2,ml2=self.ml2,max_str=max(m['s'][0]+m['g'] for m in self.members),blocked=self.blocked,expired=self.expired,
                    urgent=self.urgent_started,wait_minutes=self.waits,decision_wait=self.waits,declines=self.declines,training_minutes=self.tot_train,
                    level=max(m['l'] for m in self.members),loot=self.loot,history=dict(self.history),idle_visits=self.idle_visits)
def q(xs,p):
    a=sorted(xs);return a[math.floor((len(a)-1)*p)] if a else None
def summarize(rs):
    out={}
    for key in ['first_win','first_invest','first_recruit','first_gear','gl2','ml2']:
        vals=[r[key] for r in rs if r[key] is not None]
        out[key]={'reached':round(len(vals)/len(rs)*100,1),'median':q(vals,.5),'p10':q(vals,.1),'p90':q(vals,.9)}
    for key in ['win','fail','started','earned','gold','gl','roster','trained','gear','max_str','blocked','expired','urgent','wait_minutes','declines','training_minutes','level','loot','idle_visits']:
        vals=[r[key] for r in rs];out[key]={'mean':round(statistics.mean(vals),2),'median':q(vals,.5),'p10':q(vals,.1),'p90':q(vals,.9)}
    for key,cutoff in [('first_win',5),('first_invest',30),('first_invest',60),('gl2',1440),('first_recruit',60)]:
        out[f'{key}_by_{cutoff}']=round(100*sum(r[key] is not None and r[key]<=cutoff for r in rs)/len(rs),1)
    out['success_rate']=round(100*sum(r['win'] for r in rs)/max(1,sum(r['win']+r['fail'] for r in rs)),1)
    hist=Counter()
    for r in rs:hist.update(r['history'])
    out['wins_by_mission']=dict(hist)
    return out
if __name__=='__main__':
    result={}
    for variant,profiles,n in [('base',['frequent','casual','intensive'],N),('uniform',['frequent'],N//2),('advanced',['frequent'],N//2)]:
        result[variant]={}
        for profile in profiles:
            result[variant][profile]={}
            for strategy in ('recruitment','equipment','training'):
                result[variant][profile][strategy]=summarize([Run(10000+i,strategy,profile,variant).run() for i in range(n)])
                print(f'{variant} {profile} {strategy} ({n} runs)',file=sys.stderr,flush=True)
    for profile in ('frequent','casual'):
        result['base'][profile]['hybrid']=summarize([Run(10000+i,'hybrid',profile).run() for i in range(N)])
    print(json.dumps({'runs_base_per_case':N,'sensitivity_runs_per_case':N//2,'profiles':{p:visits(p) for p in ['frequent','casual','intensive']},'results':result},indent=2))
