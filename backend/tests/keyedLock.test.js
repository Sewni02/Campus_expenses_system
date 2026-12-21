const test = require('node:test');
const assert = require('node:assert/strict');
const { withLock } = require('../utils/keyedLock');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('jobs with the same key never overlap, and run in order', async () => {
  const log = [];
  await Promise.all([
    withLock('k', async () => { log.push('1 start'); await sleep(30); log.push('1 end'); }),
    withLock('k', async () => { log.push('2 start'); await sleep(5); log.push('2 end'); }),
  ]);
  assert.deepEqual(log, ['1 start', '1 end', '2 start', '2 end']);
});

test('different keys run in parallel', async () => {
  const log = [];
  await Promise.all([
    withLock('x', async () => { log.push('x start'); await sleep(30); log.push('x end'); }),
    withLock('y', async () => { log.push('y start'); await sleep(5); log.push('y end'); }),
  ]);
  assert.equal(log[0], 'x start');
  assert.equal(log[1], 'y start');
  assert.equal(log[2], 'y end');
});

test('a failing job does not block the next one, and its error is still returned', async () => {
  const failing = withLock('f', async () => { throw new Error('boom'); });
  const next = withLock('f', async () => 'still runs');
  await assert.rejects(failing, /boom/);
  assert.equal(await next, 'still runs');
});

test('the simultaneous "check balance then save" problem is gone', async () => {
  let balance = 100;
  const spend = (amount) =>
    withLock('acct', async () => {
      const current = balance; // read
      await sleep(10); // other work (database round trip)
      if (current < amount) return false;
      balance = current - amount; // write
      return true;
    });
  const results = await Promise.all([spend(80), spend(80)]);
  assert.deepEqual(results.sort(), [false, true]); // only one can succeed
  assert.equal(balance, 20);
});