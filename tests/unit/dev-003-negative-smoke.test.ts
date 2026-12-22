import assert from 'node:assert/strict';
import test from 'node:test';

// Deliberate failure for DEV-003 CI verification only. Never merge this branch.
test('DEV-003 deliberate negative CI smoke (DO NOT MERGE)', () => {
  assert.fail('DEV-003 intentional CI failure');
});
