import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import { galleryPath } from '@manhwa/shared/lib/galleryLink';

test('Gallery link - opens the full gallery without filters', () => {
  assert.equal(galleryPath(), '/gallery');
  assert.equal(galleryPath({}), '/gallery');
});

test('Gallery link - filters by series', () => {
  assert.equal(
    galleryPath({ pornhwaId: 7, pornhwaTitle: 'Solo Leveling' }),
    '/gallery?pornhwaId=7&pornhwaTitle=Solo%20Leveling',
  );
});

test('Gallery link - filters by character', () => {
  assert.equal(
    galleryPath({ characterId: 12, characterName: 'Hae-In / Cha' }),
    '/gallery?characterId=12&characterName=Hae-In%20%2F%20Cha',
  );
});

test('Gallery link - ignores empty values', () => {
  assert.equal(galleryPath({ pornhwaTitle: '' }), '/gallery');
});
