import assert from 'node:assert/strict';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { log } from 'node:console';

const unavailable = process.argv[2] === 'unavailable';
const game = ['game-desktop','game-mobile'].includes(process.argv[2]);
const base = 'http://127.0.0.1:9515';
const elementKey = 'element-6066-11e4-a52e-4f735466cecf';

async function request(method, path, body) {
  const response = await globalThis.fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: globalThis.AbortSignal.timeout(15000)
  });
  const result = await response.json();
  if (!response.ok || result.value?.error) {
    throw new Error(`${method} ${path}: ${result.value?.message ?? response.status}`);
  }
  return result.value;
}

async function until(fn, label) {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    try { const result = await fn(); if (result) return result; } catch { /* wait for readiness */ }
    await delay(150);
  }
  throw new Error(`Timed out: ${label}`);
}

await until(async () => (await request('GET', '/status')).ready, 'ChromeDriver');
for (const viewport of game ? (process.argv[2] === 'game-mobile' ? [{width:390,height:844,mobile:true}] : [{width:1280,height:800,mobile:false}]) : unavailable ? [{ width: 1280, height: 800, mobile: false }] : [
  { width: 1280, height: 800, mobile: false },
  { width: 390, height: 844, mobile: true }
]) {
  const options = { args: ['--headless=new', '--disable-dev-shm-usage', '--no-sandbox',
    `--window-size=${viewport.width},${viewport.height}`] };
  if (viewport.mobile) options.mobileEmulation = {
    deviceMetrics: { width: viewport.width, height: viewport.height, pixelRatio: 2, mobile: true, touch: true }
  };
  const session = await request('POST', '/session', {
    capabilities: { alwaysMatch: { browserName: 'chrome', 'goog:chromeOptions': options } }
  });
  const path = '/session/' + session.sessionId;
  try {
    const execute = (script) => request('POST', path + '/execute/sync', { script, args: [] });
    if(game){
      const find = (value,using='css selector') => request('POST',path+'/element',{using,value});
      const click = async(value,using='css selector') => {
        const element=await find(value,using);
        await request('POST',path+'/element/'+element[elementKey]+'/click',{});
      };
      const clickText = text=>click('//button[normalize-space(.)='+JSON.stringify(text)+']','xpath');
      await request('POST',path+'/url',{url:'http://127.0.0.1:5173/'});
      await until(()=>execute("return !!document.querySelector('#guild-name')"),'New Guild');
      const name=await find('#guild-name');
      const keys=text=>request('POST',path+'/element/'+name[elementKey]+'/value',{text});
      await keys("Å-");
      assert.equal(await execute("return document.querySelector('button[type=submit]').disabled"),true);
      await request('POST',path+'/element/'+name[elementKey]+'/clear',{});
      await keys('Ironwood');
      await until(()=>execute("return !document.querySelector('button[type=submit]').disabled"),'valid name');
      await click('button[type=submit]');
      await until(()=>execute("return document.querySelector('.guild-summary h2')?.textContent==='Ironwood' && !document.querySelector('.masthead button').disabled"),'guild created');
      await clickText('Recruit your first member — Free');
      await until(()=>execute("return document.querySelectorAll('.candidate').length===3"),'three candidates');
      const initial=await execute("return Array.from(document.querySelectorAll('.candidate')).map(c=>({name:c.querySelector('h3').textContent,stats:Array.from(c.querySelectorAll('dd')).map(d=>Number(d.textContent)),price:c.querySelector('.price').textContent}))");
      assert.ok(initial.every(c=>c.price==='Free'));
      const best=initial.reduce((b,c,i)=>c.stats.reduce((a,v)=>a+v,0)>initial[b].stats.reduce((a,v)=>a+v,0)?i:b,0);
      assert.ok(await execute("return document.documentElement.scrollWidth<=innerWidth"));
      for(let i=1;i<=3;i++){
        assert.ok(await execute("const b=document.querySelector('.candidate:nth-child("+i+") button'); b.scrollIntoView({block:'end'}); const r=b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));"),'Candidate '+i+' button must not be obscured by navigation');
      }
      await click('.candidate:nth-child('+(best+1)+') button');
      await until(()=>execute("return document.querySelector('[role=status]').textContent==='Member recruited.' && !!document.querySelector('.cards article h3')"),'member recruited');
      assert.equal(await execute("return document.querySelector('.cards article h3').textContent"),initial[best].name);
      assert.deepEqual(await execute("return Array.from(document.querySelectorAll('.cards article dd')).map(d=>Number(d.textContent))"),initial[best].stats);
      await request('POST',path+'/url',{url:'http://127.0.0.1:5173/'});
      await until(()=>execute("return document.querySelector('.guild-summary h2')?.textContent==='Ironwood'"),'persisted guild reload');
      await clickText('Members');
      assert.equal(await execute("return document.querySelector('.cards article h3').textContent"),initial[best].name);
      await clickText('Recruit');
      assert.equal(await execute("return document.querySelectorAll('.candidate').length"),2);
      assert.ok(await execute("return Array.from(document.querySelectorAll('.candidate')).every(c=>c.querySelector('button').disabled&&c.textContent.includes('more gold'))"));
      assert.ok(await execute("return document.documentElement.scrollWidth<=innerWidth"));
      await clickText('Members');
      await clickText('Training');
      await until(()=>execute("return document.querySelectorAll('.training-options button').length===3"),'three training options');
      await clickText('Train Strength');
      await until(()=>execute("return document.querySelector('.member-status')?.textContent.includes('Training') && !document.querySelector('.masthead button').disabled"),'training active');
      await clickText('Choose mission');
      await click('.mission-offer button');
      await until(()=>execute("return document.querySelector('.mission-preview .error')?.textContent.includes('busy')"),'busy mission preview');
      assert.equal(await execute("return document.querySelector('.mission-preview button').disabled"),true);
      await clickText('Members');
      await clickText('Cancel training');
      await until(()=>execute("return document.querySelector('[role=status]').textContent==='Training cancelled.' && !document.querySelector('.masthead button').disabled"),'cancel training');
      assert.deepEqual(await execute("return Array.from(document.querySelectorAll('.cards article dd')).map(d=>Number(d.textContent))"),initial[best].stats);
      await clickText('Train Strength');
      await until(()=>execute("return document.querySelector('.member-status')?.textContent.includes('Training') && !document.querySelector('.masthead button').disabled"),'training restarted');
      const pid=Number(process.env.BROWSER_FIXTURE_PID);
      assert.ok(Number.isInteger(pid)&&pid>1,'Expected isolated fixture PID');
      process.kill(pid,'SIGUSR2');await delay(200);
      await request('POST',path+'/url',{url:'http://127.0.0.1:5173/'});
      await until(()=>execute("return document.querySelector('.member-status')?.textContent==='Available'"),'offline training complete');
      await clickText('Members');
      const afterTrain=await execute("return Array.from(document.querySelectorAll('.cards article dl div')).map(d=>[d.querySelector('dt').textContent,Number(d.querySelector('dd').textContent)])");
      const strength=afterTrain.findIndex(x=>x[0]==='Strength');
      assert.ok(strength>=0);
      assert.equal(afterTrain[strength][1],initial[best].stats[strength]+1);
      await clickText('Choose mission');
      await until(()=>execute("return document.querySelector('.mission-offer button') && !document.querySelector('.mission-offer button').disabled"),'mission board');
      const mission=await execute("return document.querySelector('.mission-offer h3').textContent");
      await click('.mission-offer button');
      await until(()=>execute("return !!document.querySelector('.mission-preview button')&&!document.querySelector('.mission-preview button').disabled"),'eligible mission quote');
      assert.match(await execute("return document.querySelector('.mission-preview strong').textContent"),/\d+(?:\.\d+)?% · /);
      await clickText('Start mission');
      await until(()=>execute("return document.querySelector('[role=status]').textContent==='Mission started.' && document.querySelector('.game-scroll section:last-child h3')?.textContent==="+JSON.stringify(mission)),'active mission');
      await request('POST',path+'/url',{url:'http://127.0.0.1:5173/'});
      await until(()=>execute("return document.querySelector('.member-status')?.textContent.includes('On mission')"),'active after reload');
      process.kill(pid,'SIGUSR2');await delay(200);
      await request('POST',path+'/url',{url:'http://127.0.0.1:5173/'});
      await until(()=>execute("return Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Read new reports')"),'offline mission report');
      await clickText('Read new reports');
      await until(()=>execute("return document.querySelector('.mission-report h3')?.textContent==="+JSON.stringify(mission)+" && !document.querySelector('.masthead button').disabled"),'mission history');
      assert.match(await execute("return document.querySelector('.mission-report').textContent"),/Awarded: \d+ gold/);
      const gold=await execute("return document.querySelector('.guild-summary .metrics div:nth-child(3) dd').textContent");
      await clickText('Mark as read');
      await until(()=>execute("return document.querySelector('.mission-report')?.textContent.endsWith('Read') && !document.querySelector('.masthead button').disabled"),'report read');
      assert.equal(await execute("return document.querySelector('.guild-summary .metrics div:nth-child(3) dd').textContent"),gold);
      assert.ok(await execute("return document.documentElement.scrollWidth<=innerWidth"));
      log('PASS: DEV-022 Chrome '+viewport.width+'px, founding, free hire, training/cancel, busy preview, offline training, mission quote/start/reload, offline report/read and no horizontal overflow');
      continue;
    }
    await request('POST', path + '/url', { url: 'http://127.0.0.1:5173/foundation' });
    await until(() => execute("return document.querySelector('h1')?.textContent === 'Guildmaster'"), 'React render');
    const before = await execute("return { heading: document.querySelector('h1').textContent, status: document.querySelector('[role=status]').textContent, width: innerWidth, scroll: document.documentElement.scrollWidth, button: document.querySelector('button').getBoundingClientRect().toJSON() }");
    assert.equal(before.heading, 'Guildmaster');
    assert.equal(before.status, 'API not checked.');
    assert.equal(before.width, viewport.width);
    assert.ok(before.scroll <= before.width, 'Horizontal overflow');
    assert.ok(before.button.width > 0 && before.button.height > 0 && before.button.right <= before.width);
    const button = await request('POST', path + '/element', { using: 'css selector', value: 'button' });
    await request('POST', path + '/element/' + button[elementKey] + '/click', {});
    const expected = unavailable ? 'API unavailable. Start the local API and retry.' : 'API connected.';
    await until(() => execute(`return document.querySelector('[role=status]').textContent === ${JSON.stringify(expected)} && !document.querySelector('button').disabled`), expected);
    log(`PASS: Chrome ${session.capabilities.browserVersion}, ${viewport.width}px, ${expected}`);
  } finally { await request('DELETE', path); }
}
