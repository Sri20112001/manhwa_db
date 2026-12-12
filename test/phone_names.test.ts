import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  chapterDisplayPath,
  chapterFolderName,
  folderName,
  mimeTypeFor,
  nameFromUri,
  pageFileName,
} from '@/logic/downloads/phoneNames';

test('Phone names - chapter folders are zero-padded', () => {
  assert.equal(chapterFolderName(1), 'Chapter 001');
  assert.equal(chapterFolderName(12), 'Chapter 012');
  assert.equal(chapterFolderName(12.5), 'Chapter 012.5');
  assert.equal(chapterFolderName(1234), 'Chapter 1234');
});

test('Phone names - page files sort in reading order', () => {
  assert.equal(pageFileName(0, 40, '.jpg'), '001.jpg');
  assert.equal(pageFileName(9, 40, 'webp'), '010.webp');
  assert.equal(pageFileName(0, 1200, '.png'), '0001.png');
  assert.equal(pageFileName(4, 10, '.img'), '005.jpg');
});

test('Phone names - series titles become safe folder names', () => {
  assert.equal(folderName('Solo Leveling'), 'Solo Leveling');
  assert.equal(folderName('What/Is: This?  "Thing"'), 'What Is This Thing');
  assert.equal(folderName('...Hidden. '), 'Hidden');
  assert.equal(folderName('   '), 'Untitled');
  assert.equal(folderName('a'.repeat(200)).length, 80);
});

test('Phone names - display path', () => {
  assert.equal(chapterDisplayPath('Solo Leveling', 7), 'ManhwaDB/Solo Leveling/Chapter 007');
});

test('Phone names - SAF content URIs give the display name', () => {
  assert.equal(
    nameFromUri(
      'content://com.android.externalstorage.documents/tree/primary%3ADownload%2FManhwaDB/document/primary%3ADownload%2FManhwaDB%2FSolo%20Leveling',
    ),
    'Solo Leveling',
  );
  assert.equal(
    nameFromUri('content://com.android.externalstorage.documents/tree/primary%3AManhwaDB'),
    'ManhwaDB',
  );
  assert.equal(nameFromUri('file:///data/user/0/app/files/ManhwaDB/'), 'ManhwaDB');
});

test('Phone names - mime types', () => {
  assert.equal(mimeTypeFor('001.jpg'), 'image/jpeg');
  assert.equal(mimeTypeFor('001.webp'), 'image/webp');
  assert.equal(mimeTypeFor('001.bin'), 'application/octet-stream');
});
