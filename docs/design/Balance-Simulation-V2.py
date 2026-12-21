"""Second Monte Carlo design model. No game code. Run beside prior script and Content-Package.md."""
import math, json, random, re, sys, bisect
from dataclasses import replace
from pathlib import Path
from collections import Counter
import importlib.util
spec=importlib.util.spec_from_file_location('balance_v1',Path(__file__).with_name('Balance-Simulation.py'))
v1=importlib.util.module_from_spec(spec);sys.modules[spec.name]=v1;spec.loader.exec_module(v1)
N=int(sys.argv[1]) if len(sys.argv)>1 else 100
BASE=dict(v1.M)
# Hypothetical long alternatives: standalone nonurgent offers, not changes to original content.
# ID, min member level, guild level, attribute, difficulty, duration, gold, member XP, guild XP, recovery.
LONG=[(21,1,1,0,9,120,18,22,7,5),(22,1,1,1,8,180,22,26,8,4),
      (23,1,1,2,7,240,26,30,9,0),(24,2,2,0,14,240,42,45,14,15),
      (25,2,2,1,13,360,48,50,16,5),(26,3,3,2,20,480,76,80,26,10)]
for i,ml,gl,st,dur_diff,dt,g,x,gx,rec in LONG:
    assert dt>=120
LONG_M={i:v1.Mission(f'X{i:03}',ml,gl,st,di,dt,g,x,gx,0,False,rec) for i,ml,gl,st,di,dt,g,x,gx,rec in LONG}
ITEMS={}
for l in Path(__file__).with_name('Content-Package.md').read_text().splitlines():
    if not re.match(r'^\| I\d{3} \|',l):continue
    a=[x.strip() for x in l.split('|')[1:-1]]
    ITEMS[int(a[0][1:])]=dict(stats=tuple(map(int,a[2:5])),price=int(a[5]),gl=int(a[6]),rot=a[7]=='Rotating')
ITEMS[0]=dict(stats=(0,0,0),price=0,gl=1,rot=False)
assert len(ITEMS)==11
def total(i):return sum(ITEMS[i]['stats'])
class Run(v1.Run):
    def __init__(self,seed,strategy,profile,variant='base'):
        # Assignment of initial and recruited specializations is independent of spending policy.
        super().__init__(seed,strategy,profile,'base')
        self.long_variant=variant
        self.vs=v1.visits(profile);self.shop_epoch=-1;self.shop=[];self.shop_gl=0
        self.shop_rng=random.Random(seed+987654);self.inv=Counter()
        self.gear_spend=self.recruit_spend=self.resale=0;self.loot=0
        self.long_count=self.long_finished=0;self.long_earn=0;self.started_by_stat=Counter();self.trained_by_stat=Counter()
        self.long_declined=0;self.all_declined=0;self.owned=Counter()
        self.pair_times={}
    def member(self,stats):
        # Give first Knight STR; later recruits rotate AGI/INT/STR.
        role=len(getattr(self,'members',[]))%3
        return {'s':list(stats),'g':0,'glvl':0,'l':1,'xp':0,'act':None,'role':role}
    def effective(self,m,stat,item=None):
        return m['s'][stat]+ITEMS[m['g'] if item is None else item]['stats'][stat]
    def p(self,m,mid):
        q=v1.M[mid];return min(1,self.effective(m,q.stat)/q.diff)
    def future_delta(self,dt,decision=False):
        key=(self.t,dt,decision)
        if key in self.pair_times:return self.pair_times[key]
        k=bisect.bisect_left(self.vs,self.t+dt)
        when=self.vs[k] if k<len(self.vs) else v1.H+dt
        # A decision is resolved on the next visit, with M009 extra three minutes.
        # Apply small generic extra visit penalty to favor nondecision tasks;
        # normal decision resolves at return and same visit can issue another.
        if decision: when+=min(15,max(0,when-self.t))*.25
        res=max(1,when-self.t);self.pair_times[key]=res;return res
    def score_for(self,m,mid,item=None):
        q=v1.M[mid]; p=min(1,self.effective(m,q.stat,item)/q.diff)
        # Expected time until next availability, considering failure recovery separately.
        dt=(p*self.future_delta(q.duration,q.decision)+(1-p)*self.future_delta(q.duration+q.recovery,q.decision))
        return p*q.gold/max(1,dt)
    def finish(self,m,id,boost=0):
        q=v1.M[id];p=min(1,max(0,self.p(m,id)+boost));win=self.r.random()<p
        if id>=21:self.long_finished+=1
        if win:
            self.gold+=q.gold;self.earned+=q.gold;self.wins+=1;self.history[id]+=1
            if id>=21:self.long_earn+=q.gold
            if self.first_win is None:self.first_win=self.t
            self.level(m,q.mxp);self.gxp+=q.gxp
            while self.gxp>=v1.need(self.gl,True):
                self.gxp-=v1.need(self.gl,True);self.gl+=1
                if self.gl2 is None:self.gl2=self.t
            if id in (11,16):
                it=1 if id==11 else 6;self.inv[it]+=1;self.loot+=1
            m['act']=None
        else:
            self.losses+=1;self.level(m,q.mxp//5)
            m['act']=('rest',self.t+q.recovery,0,0) if q.recovery else None
    def advance(self,to):
        while True:
            times=[m['act'][1] for m in self.members if m['act'] and m['act'][0]!='decision']+[d for _,d in self.board if d is not None]+self.cool
            nxt=min(times,default=v1.H+1)
            if nxt>to:break
            self.t=nxt
            for m in self.members:
                a=m['act']
                if not a or a[0]=='decision' or a[1]!=nxt:continue
                kind,_,id,boost=a
                if kind=='train':
                    m['s'][id]+=1;self.trained+=1;self.trained_by_stat[id]+=1;m['act']=None
                elif kind=='rest':m['act']=None
                elif kind=='mission' and v1.M[id].decision:m['act']=('decision',nxt,id,0)
                else:self.finish(m,id,boost)
            exp=[(i,d) for i,d in self.board if d is not None and d<=nxt]
            for obj in exp:
                self.board.remove(obj);self.expired+=1;self.fill()
            while nxt in self.cool:
                self.cool.remove(nxt);self.fill()
        self.t=to
    def buy_recruit(self):
        old=self.gold;ok=super().buy_recruit()
        if ok:self.recruit_spend+=old-self.gold
        return ok
    def shop_refresh(self):
        epoch=self.t//360
        if epoch!=self.shop_epoch:
            pool=[i for i,it in ITEMS.items() if it['rot'] and it['gl']<=self.gl]
            self.shop=self.shop_rng.sample(pool,min(3,len(pool)));self.shop_epoch=epoch
        return [i for i,it in ITEMS.items() if i and not it['rot'] and it['gl']<=self.gl]+self.shop
    def item_value(self,m,i):
        # A portfolio value with emphasis on member's role and alternate attributes.
        b=ITEMS[i]['stats'];return sum(b[s]*(1.0 if s==m['role'] else .45) for s in range(3))
    def equip(self,m,i):
        if m['g']==i:return
        if m['g']:self.inv[m['g']]+=1
        self.inv[i]-=1;m['g']=i
    def best_free(self,m):
        avail=[i for i,count in self.inv.items() if count>0]+[m['g']]
        return max(avail,key=lambda i:(self.item_value(m,i),total(i),-ITEMS[i]['price']))
    def buy_equip(self,upgrade=False):
        shop=self.shop_refresh()
        # First get the best available inventory item for each idle member.
        for m in self.members:
            if m['act'] is None:
                self.equip(m,self.best_free(m))
        candidates=[]
        for m in self.members:
            if m['act'] is not None:continue
            val=self.item_value(m,m['g'])
            for i in shop:
                it=ITEMS[i];v=self.item_value(m,i)
                if self.gold<it['price']:continue
                # Buy standard +3 for a member, then +4 only where it gives a meaningful
                # improvement. No repetitive swaps of equal-grade items.
                if not upgrade and (total(m['g'])>=3 or total(i)!=3):continue
                if upgrade and (total(i)!=4 or total(m['g'])>=4):continue
                if v<=val:continue
                candidates.append((v-val,v,-it['price'],m,i))
        if not candidates:return False
        _,_,_,m,i=max(candidates,key=lambda x:x[:3])
        self.gold-=ITEMS[i]['price'];self.gear_spend+=ITEMS[i]['price'];self.gear_buys+=1
        self.inv[i]+=1;self.equip(m,i)
        if ITEMS[i]['rot']:self.shop.remove(i)
        if self.first_invest is None:self.first_invest=self.t
        if self.first_gear is None:self.first_gear=self.t
        return True
    def invest(self):
        for _ in range(20):
            if self.strategy=='equipment':
                # Prioritize standard gear to current roster, then expansion, then upgrades.
                if any(total(m['g'])<3 for m in self.members):ok=self.buy_equip()
                elif len(self.members)<v1.cap(self.gl):ok=self.buy_recruit()
                else:ok=self.buy_equip(upgrade=True)
            else:
                if len(self.members)<v1.cap(self.gl):ok=self.buy_recruit()
                else:ok=self.buy_equip() or self.buy_equip(upgrade=True)
            if not ok:break
        # Sell excess unused gear, keep one spare per distinct item type for flexible allocation.
        for i,count in list(self.inv.items()):
            if count>1:
                sale=(count-1)*(ITEMS[i]['price']//2)
                self.gold+=sale;self.resale+=sale;self.inv[i]=1
    def train(self,m):
        stat=m['role'];dt=v1.train_time(m['s'][stat])
        m['act']=('train',self.t+dt,stat,0);self.tot_train+=dt
    def target(self,m):return (11,9,8)[m['role']]+2*(self.gl-1)
    def visit(self,t,delta):
        self.advance(t)
        if t==v1.H:return
        for m in self.members:
            a=m['act']
            if a and a[0]=='decision':
                mid=a[2];self.waits+=self.t-a[1]
                if mid==9:
                    m['act']=('extra',t+3,mid,0);self.mission_time+=3
                else:self.finish(m,mid)
        self.shop_refresh();self.invest()
        had_idle=False;hybrid_trained=False
        # Move equipment from available members to shared inventory before selection.
        # Busy members keep their gear. The chosen item is locked for the whole mission.
        for m in self.members:
            if m['act'] is None and m['g']:
                self.inv[m['g']]+=1;m['g']=0
        for m in self.members:
            if m['act'] is not None:continue
            had_idle=True
            if self.strategy=='training' and self.wins>0 and m['s'][m['role']]<self.target(m):
                self.equip(m,self.best_free(m));self.train(m);continue
            if self.strategy=='hybrid' and len(self.members)>=2 and delta>=120 and not hybrid_trained and m['s'][m['role']]<self.target(m):
                self.equip(m,self.best_free(m));self.train(m);hybrid_trained=True;continue
            opts=[x for x in self.board if v1.M[x[0]].ml<=m['l']]
            if not opts:
                self.blocked+=1
                bad=next((x for x in self.board if v1.M[x[0]].ml>m['l'] and v1.M[x[0]].deadline==0),None)
                if bad:self.board.remove(bad);self.cool.append(t+15);self.declines+=1
                self.equip(m,self.best_free(m));self.train(m);continue
            if m is self.members[0] and self.started==0 and any(i==1 for i,d in opts):
                chosen=next(x for x in opts if x[0]==1);gear=self.best_free(m)
            else:
                choices=[]
                available=[0]+[i for i,c in self.inv.items() if c>0]
                for x in opts:
                    mid=x[0];q=v1.M[mid]
                    # choose the item with best stat for the mission; break ties by role fit
                    i=max(available,key=lambda i:(ITEMS[i]['stats'][q.stat],self.item_value(m,i)))
                    p=min(1,self.effective(m,q.stat,i)/q.diff)
                    choices.append((self.score_for(m,mid,i),p,q.mxp,-mid,x,i))
                safe=[x for x in choices if x[1]>=.55]
                best=max(safe or choices,key=lambda x:x[:4]);chosen,gear=best[4:]
            # Keep long alternatives from filling the entire board for fast visitors:
            # no special rule is applied; only decline one inconvenient long offer when other short jobs absent.
            # This is measured in long-variant as candidate behavior, not a game rule.
            if delta<60 and self.long_variant in ('long','long_trimmed') and v1.M[chosen[0]].duration>=120 and any(x[0]<21 for x in opts):
                short=[a for a in choices if a[4][0]<21 and a[1]>=.55]
                if short:best=max(short,key=lambda x:x[:4]);chosen,gear=best[4:]
            mid=chosen[0];q=v1.M[mid]
            self.equip(m,gear)
            self.board.remove(chosen);self.started+=1;self.started_by_stat[q.stat]+=1
            if mid>=21:self.long_count+=1
            if q.deadline:self.urgent_started+=1
            self.fill();m['act']=('mission',t+q.duration,mid,0);self.mission_time+=q.duration
        self.actions+=1
        if not had_idle:self.idle_visits+=1
    def run(self):
        for k,t in enumerate(self.vs):self.visit(t,self.vs[k+1]-t if k+1<len(self.vs) else 1)
        # Gold accounting and inventory nonnegative assertions.
        assert self.gold==self.earned+self.resale-self.recruit_spend-self.gear_spend
        assert all(c>=0 for c in self.inv.values())
        assert len(self.board)+len(self.cool)<=5
        assert self.urgent_started<=self.started
        assert sum(self.started_by_stat.values())==self.started
        assert sum(self.trained_by_stat.values())==self.trained
        return dict(win=self.wins,fail=self.losses,started=self.started,earned=self.earned,gold=self.gold,gl=self.gl,roster=len(self.members),
                    trained=self.trained,gear=self.gear_buys,first_win=self.first_win,first_invest=self.first_invest,first_recruit=self.first_recruit,first_gear=self.first_gear,
                    gl2=self.gl2,ml2=self.ml2,max_str=max(self.effective(m,0) for m in self.members),
                    max_agi=max(self.effective(m,1) for m in self.members),max_int=max(self.effective(m,2) for m in self.members),
                    maxbase_str=max(m['s'][0] for m in self.members),maxbase_agi=max(m['s'][1] for m in self.members),maxbase_int=max(m['s'][2] for m in self.members),
                    blocked=self.blocked,expired=self.expired,urgent=self.urgent_started,wait_minutes=self.waits,declines=self.declines,
                    training_minutes=self.tot_train,level=max(m['l'] for m in self.members),loot=self.loot,history=dict(self.history),idle_visits=self.idle_visits,
                    long=self.long_count,long_finished=self.long_finished,long_gold=self.long_earn,gear_spend=self.gear_spend,recruit_spend=self.recruit_spend,resale=self.resale,
                    sid=0,starts_str=self.started_by_stat[0],starts_agi=self.started_by_stat[1],starts_int=self.started_by_stat[2],train_str=self.trained_by_stat[0],train_agi=self.trained_by_stat[1],train_int=self.trained_by_stat[2])
def summarize(rs):
    out=v1.summarize(rs)
    for k in ('long','long_finished','long_gold','gear_spend','recruit_spend','resale','starts_str','starts_agi','starts_int','train_str','train_agi','train_int','max_agi','max_int','maxbase_str','maxbase_agi','maxbase_int'):
        a=[r[k] for r in rs];out[k]={'median':v1.q(a,.5),'p10':v1.q(a,.1),'p90':v1.q(a,.9),'mean':round(sum(a)/len(a),2)}
    return out
if __name__=='__main__':
    all_result={}
    for variant in ('base','long','long_trimmed'):
        v1.M.clear();v1.M.update(BASE)
        if variant=='long':v1.M.update(LONG_M)
        if variant=='long_trimmed':v1.M.update({i:replace(q,gold=math.floor(q.gold*.8+.5)) for i,q in LONG_M.items()})
        all_result[variant]={}
        for p in ('frequent','casual'):
            all_result[variant][p]={}
            for strategy in (('recruitment','hybrid') if variant=='long_trimmed' else ('recruitment','equipment','training','hybrid')):
                rs=[Run(20000+i,strategy,p,variant).run() for i in range(N)]
                all_result[variant][p][strategy]=summarize(rs)
                print(f'{variant} {p} {strategy} {N}',file=sys.stderr,flush=True)
    print(json.dumps({'n_per_case':N,'runs':N*20,'long_test_templates':LONG,'results':all_result},indent=2))
