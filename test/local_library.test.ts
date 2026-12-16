import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isSupportedImageName,
  parseTitleAndChapter,
  sortImageNames,
} from '@manhwa/logic/localLibrary/naming';
import { useLocalLibraryStore } from '@manhwa/logic/localLibrary/store';

test('Local library - parses title and chapter from CBZ/folder names', () => {
  assert.deepEqual(parseTitleAndChapter('Solo Leveling Ch. 42.cbz'), {
    title: 'Solo Leveling',
    chapterNumber: 42,
  });
  assert.deepEqual(parseTitleAndChapter('Omniscient_Reader_Chapter_12.5.zip'), {
    title: 'Omniscient Reader',
    chapterNumber: 12.5,
  });
  assert.deepEqual(parseTitleAndChapter('My Art Folder'), {
    title: 'My Art Folder',
    chapterNumber: 1,
  });
});

test('Local library - sorts image filenames in natural numeric order', () => {
  assert.deepEqual(sortImageNames(['10.jpg', '2.jpg', '1.png', '03.webp']), [
    '1.png',
    '2.jpg',
    '03.webp',
    '10.jpg',
  ]);
  assert.equal(isSupportedImageName('panel.webp'), true);
  assert.equal(isSupportedImageName('notes.txt'), false);
});

test('Local library store - adds, maps to series, and removes items', () => {
  useLocalLibraryStore.getState().clearAll();

  useLocalLibraryStore.getState().addItem({
    id: 'local-1',
    title: 'Solo Leveling',
    sourceType: 'cbz',
    chapterNumber: 42,
    pageCount: 2,
    bytes: 1024,
    importedAt: 1000,
    coverUri: 'file:///p1.jpg',
    pages: [
      { ordinal: 1, uri: 'file:///p1.jpg', width: 800, height: 1200 },
      { ordinal: 2, uri: 'file:///p2.jpg', width: 800, height: 1200 },
    ],
    mappedSeries: null,
  });

  useLocalLibraryStore.getState().mapToSeries('local-1', {
    id: 99,
    slug: 'solo-leveling',
    title: 'Solo Leveling',
    coverImage: 'https://example.com/cover.jpg',
  });

  const item = useLocalLibraryStore.getState().items['local-1'];
  assert.equal(item?.mappedSeries?.slug, 'solo-leveling');

  useLocalLibraryStore.getState().mapToSeries('local-1', null);
  assert.equal(useLocalLibraryStore.getState().items['local-1']?.mappedSeries, null);

  useLocalLibraryStore.getState().removeItem('local-1');
  assert.equal(useLocalLibraryStore.getState().items['local-1'], undefined);
});
