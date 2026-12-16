import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  findWaifuCharacterForSeries,
  getWaifuToon,
  getWaifuToonByPornhwaId,
  normalizeWaifuName,
  searchWaifus,
  waifuImageUrl,
  waifuIndex,
} from '@manhwa/logic/waifudb';

test('WaifuDB index - contains the crawled catalogue', () => {
  assert.ok(waifuIndex.toons.length > 100);
  assert.ok(waifuIndex.characterCount > 1000);
  assert.ok(waifuIndex.imageCount > 4000);
});

test('WaifuDB index - toon lookup by slug and catalogue id', () => {
  const toon = getWaifuToon('100-personal');
  assert.equal(toon?.pornhwaId, 596);
  assert.equal(getWaifuToonByPornhwaId(596)?.slug, '100-personal');
  assert.equal(getWaifuToon('does-not-exist'), null);
});

test('WaifuDB index - character name matching tolerates punctuation', () => {
  assert.equal(normalizeWaifuName('Eun A‑yeon'), 'eunayeon');
  assert.equal(normalizeWaifuName('  Ha-neul! '), 'haneul');

  const match = findWaifuCharacterForSeries(596, 'Hanna');
  assert.equal(match?.character.name, 'Hanna');
  assert.ok((match?.character.images.length ?? 0) > 0);
});

test('WaifuDB index - returns nothing for unknown series or names', () => {
  assert.equal(findWaifuCharacterForSeries(null, 'Hanna'), null);
  assert.equal(findWaifuCharacterForSeries(596, 'Nobody Here'), null);
});

test('WaifuDB search - finds toons and characters', () => {
  const result = searchWaifus('hanna');
  assert.ok(result.characters.some(({ character }) => character.name === 'Hanna'));

  const toonResult = searchWaifus('100% personal');
  assert.ok(toonResult.toons.some((toon) => toon.slug === '100-personal'));
  assert.deepEqual(searchWaifus('a'), { toons: [], characters: [] });
});

test('WaifuDB image URL - uses the site image route with a relative source', () => {
  assert.equal(
    waifuImageUrl('100% Personal _ Selfishness 100%/Hanna_PS.webp', 384),
    'https://waifudb.org/_next/image?url=%2Fapi%2Fasset%2Fwaifus%2F100%2525%2520Personal%2520_%2520Selfishness%2520100%2525%2FHanna_PS.webp&w=384&q=75',
  );
});
