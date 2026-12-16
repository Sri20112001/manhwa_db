import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import { albumName } from '@manhwa/logic/downloads/galleryNames';

test('Gallery names - series titles become safe album names', () => {
  assert.equal(albumName('Solo Leveling'), 'Solo Leveling');
  assert.equal(albumName('What/Is: This?  "Thing"'), 'What Is This Thing');
  assert.equal(albumName('...Hidden. '), 'Hidden');
  assert.equal(albumName('   '), 'Untitled');
  assert.equal(albumName('a'.repeat(200)).length, 80);
});
