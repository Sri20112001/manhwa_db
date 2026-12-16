import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import { filtersToParams } from '@manhwa/logic/hooks/useBrowse';
import { DEFAULT_FILTERS } from '@manhwa/shared/types/filters';

test('Browse filters - sends year and chapter ranges as API bracket params', () => {
  const params = filtersToParams({
    ...DEFAULT_FILTERS,
    year: { min: 2010, max: 2020 },
    chapters: { min: 10, max: 100 },
  });

  assert.equal(params['releaseYear[gte]'], 2010);
  assert.equal(params['releaseYear[lte]'], 2020);
  assert.equal(params['chapterCount[gte]'], 10);
  assert.equal(params['chapterCount[lte]'], 100);
});

test('Browse filters - omits ranges that are still at their defaults', () => {
  const params = filtersToParams({ ...DEFAULT_FILTERS });

  assert.equal('releaseYear[gte]' in params, false);
  assert.equal('releaseYear[lte]' in params, false);
  assert.equal('chapterCount[gte]' in params, false);
  assert.equal('chapterCount[lte]' in params, false);
  assert.equal('characterTags' in params, false);
});

test('Browse filters - joins character tags for the API', () => {
  const params = filtersToParams({
    ...DEFAULT_FILTERS,
    characterTags: ['Milf', 'Office'],
  });

  assert.equal(params.characterTags, 'Milf,Office');
});
