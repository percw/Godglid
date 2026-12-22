import test from 'node:test';
import assert from 'node:assert/strict';
import { knockoutResults } from '../src/lib/knockout';
import { knockoutFromWatch, readPairingCode, readyForWatch } from '../src/lib/watch';

test('duels from the watch give the same result as tapping them in the app', () => {
  const channel = {
    testId: 't1',
    names: ['12', '7', 'K3', '9'],
    resultFor: 't1',
    duels: '1:10 2:5 2:15',
  };
  const knockout = knockoutFromWatch(channel, 't1')!;
  assert.deepEqual(knockout.winners, { r1_0: '7', r1_1: 'K3', r2_0: 'K3' });
  assert.deepEqual(knockoutResults(knockout)!.map((r) => [r.ski_id, r.diff_cm]), [['K3', 0], ['9', 5], ['7', 15], ['12', 25]]);
});

test('a half finished test shows the duels so far', () => {
  const channel = { testId: 't1', names: ['1', '2', '3', '4'], resultFor: 't1', duels: '0:20' };
  const knockout = knockoutFromWatch(channel, 't1')!;
  assert.deepEqual(knockout.winners, { r1_0: '1' });
  assert.equal(knockoutResults(knockout), null);
});

test('duels for another test are left out', () => {
  const channel = { testId: 't2', names: ['1', '2'], resultFor: 't1', duels: '0:0' };
  assert.equal(knockoutFromWatch(channel, 't2'), null);
  assert.equal(knockoutFromWatch(channel, undefined), null);
});

test('the code can be typed with spaces and small letters', () => {
  assert.equal(readPairingCode('k7m 2p'), null);
  assert.equal(readPairingCode('k7m 2pq'), 'K7M2PQ');
  assert.equal(readPairingCode('O0I1AB'), null);
});

test('the watch needs two or more different pairs', () => {
  assert.equal(readyForWatch(['1', '2']), true);
  assert.equal(readyForWatch(['1', '1']), false);
  assert.equal(readyForWatch(['1', '2', '3', '']), false);
});

test('with three pairs the one that rested comes first in the final', () => {
  const channel = { testId: 't1', names: ['1', '2', '3'], resultFor: 't1', duels: '1:10 2:20' };
  const knockout = knockoutFromWatch(channel, 't1')!;
  assert.deepEqual(knockoutResults(knockout)!.map((r) => [r.ski_id, r.diff_cm]), [['3', 0], ['2', 20], ['1', 30]]);
});
