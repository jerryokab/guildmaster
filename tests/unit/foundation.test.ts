import assert from 'node:assert/strict';
import test from 'node:test';
import { createApi } from '../../apps/api/src/server.js';
import { assertTestEnvironment, readEnvironment } from '../../packages/application/src/environment.js';
import { createTestClock, createTestRandom } from '../../packages/test-support/src/fixtures.js';
import { createTestPool } from '../../packages/persistence/src/connection.js';

test('MS0 API exposes only a basic health contract', async () => {
  const app = createApi();
  try {
    const response = await app.inject({ method: 'GET', url: '/api/health' });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: 'ok', service: 'api', milestone: 'MS0' });
    assert.equal((await app.inject({ url: '/api/test/grant' })).statusCode, 404);
  } finally { await app.close(); }
});

test('MS0 clock advances and resets deterministically without mutating caller Date', () => {
  const baseline = new Date('2030-01-15T10:00:00Z');
  const fixture = createTestClock(baseline, 'test');
  fixture.advanceBy(300_000);
  assert.equal(fixture.clock.now().toISOString(), '2030-01-15T10:05:00.000Z');
  assert.equal(baseline.toISOString(), '2030-01-15T10:00:00.000Z');
  fixture.reset();
  assert.equal(fixture.clock.now().getTime(), baseline.getTime());
  assert.throws(() => fixture.advanceBy(-1));
});

test('MS0 random fixture is bounded and does not silently repeat', () => {
  const random = createTestRandom([0, 0.8, 0.999], 'test');
  assert.deepEqual([random.next(), random.next(), random.next()], [0, 0.8, 0.999]);
  assert.throws(() => random.next());
  assert.throws(() => createTestRandom([1], 'test'));
});

test('MS0 fails closed for invalid environments and test helpers', () => {
  assert.throws(() => readEnvironment(undefined));
  assert.throws(() => assertTestEnvironment('production'));
  assert.throws(() => createTestClock(new Date(), 'development'));
  assert.throws(() => createTestRandom([0], 'production'));
  assert.throws(() => createTestPool('postgresql://localhost/guildmaster_dev', 'test'));
  assert.throws(() => createTestPool('postgresql://database.example/guildmaster_test', 'test'));
  assert.throws(() => createTestPool(undefined, 'test'));
});


test('MS0 requests have distinct server request correlation IDs', async () => {
  const app = createApi();
  const observed: string[] = [];
  app.addHook('onRequest', (request, _reply, done) => { observed.push(request.id); done(); });
  try {
    assert.equal((await app.inject({ url: '/api/health' })).statusCode, 200);
    assert.equal((await app.inject({ url: '/api/health' })).statusCode, 200);
    assert.equal(observed.length, 2);
    assert.notEqual(observed[0], observed[1]);
    for (const id of observed) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  } finally { await app.close(); }
});
