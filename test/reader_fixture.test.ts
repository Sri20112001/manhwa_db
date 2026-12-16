import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  isReaderFormatError,
  parseReaderHtml,
  ReaderError,
  ReaderFormatError,
} from '@manhwa/api/endpoints/reader';

/**
 * test/fixtures/reader-chapter.html mirrors a real reader page: the Next.js
 * flight payload is split across several pushes, and decoy objects with their
 * own "pages" arrays come before the chapter. When the reader site changes,
 * save one of its chapter pages over this file (`npm run check:reader` shows
 * whether the live site still parses) and update the expectations below.
 */
const fixture = readFileSync(join(__dirname, 'fixtures', 'reader-chapter.html'), 'utf8');

test('Reader fixture - parses a full chapter page', () => {
  const chapter = parseReaderHtml(fixture);

  assert.equal(chapter.number, 12);
  assert.equal(chapter.title, 'Chapter 12 – “Late Night”');
  assert.equal(chapter.series.slug, 'fixture-series');
  assert.equal(chapter.series.pornhwaId, 191);
  assert.equal(chapter.pages.length, 4);
  assert.deepEqual(
    chapter.pages.map((page) => page.ordinal),
    [1, 2, 3, 4],
  );
  for (const page of chapter.pages) {
    assert.match(page.url, /^https:\/\/media\.example\.test\/pages\/12\/\d\.webp$/);
    assert.ok(page.width > 0 && page.height > 0);
  }
});

test('Reader fixture - skips decoy "pages" arrays and prefers the standard edition', () => {
  const chapter = parseReaderHtml(fixture);
  assert.equal(chapter.next?.id, 'n-std');
  assert.equal(chapter.availableNext?.length, 2);
  assert.equal(chapter.previous?.number, 11);
});

test('Reader fixture - a page with no chapter payload is a format error', () => {
  const html = '<html><body><script>self.__next_f.push([1,"0:[\\"$\\",\\"div\\",null,{}]"])</script></body></html>';
  assert.throws(
    () => parseReaderHtml(html),
    (err: unknown) => err instanceof ReaderFormatError && isReaderFormatError(err),
  );
});

test('Reader fixture - pages without image URLs are a format error', () => {
  const html = fixture.replace(/https:\/\/media\.example\.test\/pages\/12\/\d\.webp/g, '');
  assert.throws(
    () => parseReaderHtml(html),
    (err: unknown) => err instanceof ReaderError && isReaderFormatError(err),
  );
});
