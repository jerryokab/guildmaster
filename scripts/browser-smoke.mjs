import assert from 'node:assert/strict';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { log } from 'node:console';

const unavailable = process.argv[2] === 'unavailable';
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
for (const viewport of unavailable ? [{ width: 1280, height: 800, mobile: false }] : [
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
    await request('POST', path + '/url', { url: 'http://127.0.0.1:5173/' });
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
