import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addJobs,
  nextQueuedJob,
  pickNextChapters,
  requeueInterrupted,
  type QueueJob,
} from '@manhwa/logic/downloads/queueModel';

const job = (id: string, status: QueueJob['status'] = 'queued'): QueueJob => ({
  id,
  slug: 's',
  chapter: Number(id),
  seriesTitle: 'S',
  status,
  error: status === 'failed' ? 'boom' : null,
  attempts: 0,
  addedAt: 0,
});

test('adding jobs skips downloaded and queued chapters and requeues failed ones', () => {
  const { jobs, added } = addJobs(
    [job('1'), job('2', 'failed')],
    [
      { id: '1', slug: 's', chapter: 1, seriesTitle: 'S' },
      { id: '2', slug: 's', chapter: 2, seriesTitle: 'S' },
      { id: '3', slug: 's', chapter: 3, seriesTitle: 'S' },
      { id: '4', slug: 's', chapter: 4, seriesTitle: 'S' },
    ],
    new Set(['4']),
    10,
  );
  assert.equal(added, 2);
  assert.deepEqual(
    jobs.map((j) => [j.id, j.status]),
    [
      ['1', 'queued'],
      ['2', 'queued'],
      ['3', 'queued'],
    ],
  );
});

test('the queue runs in order and restarts interrupted downloads', () => {
  assert.equal(nextQueuedJob([job('1', 'failed'), job('2'), job('3')])?.id, '2');
  assert.equal(nextQueuedJob([job('1', 'failed')]), null);
  assert.deepEqual(
    requeueInterrupted([job('1', 'downloading'), job('2', 'failed')]).map((j) => j.status),
    ['queued', 'failed'],
  );
});

test('next chapters come after the last read one, in order, without duplicates', () => {
  assert.deepEqual(pickNextChapters([5, 3, 4, 4, 1, 2], 2, 2), [3, 4]);
  assert.deepEqual(pickNextChapters([3, 1, 2], null, 5), [1, 2, 3]);
  assert.deepEqual(pickNextChapters([1, 2], 2, 3), []);
});
