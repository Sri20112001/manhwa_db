import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import type { GalleryPanel } from '@manhwa/api/endpoints/gallery';
import { useRootStore } from '@manhwa/logic/store';

function makePanel(id: number): GalleryPanel {
  return {
    id,
    user_id: 'user-1',
    uploader_username: 'artist',
    image_path: `/panels/${id}.webp`,
    title: `Panel ${id}`,
    pornhwa_title: `Series ${id}`,
    pornhwa_id: id * 10,
    pornhwa_slug: `series-${id}`,
    exact_chapter: id,
    chapter_sort: id,
    panel_type: 'panel',
    aspect_ratio: '0.7',
    uploaded_at: '2026-01-01T00:00:00Z',
    total_likes: 5,
    chapter_start: id,
    chapter_end: null,
    gallery_chapter_number: id,
    panel_tags: [],
    user_has_liked: false,
  };
}

test('Gallery favorites - toggle adds newest first and removes on second call', () => {
  useRootStore.getState().clearFavoritePanels();
  const p1 = makePanel(1);
  const p2 = makePanel(2);

  useRootStore.getState().toggleFavoritePanel(p1);
  useRootStore.getState().toggleFavoritePanel(p2);
  assert.deepEqual(
    useRootStore.getState().favoritePanels.map((p) => p.id),
    [2, 1],
  );

  useRootStore.getState().toggleFavoritePanel(p2);
  assert.deepEqual(
    useRootStore.getState().favoritePanels.map((p) => p.id),
    [1],
  );
});

test('Gallery favorites - addFavoritePanels deduplicates existing entries', () => {
  useRootStore.getState().clearFavoritePanels();
  const p1 = makePanel(1);
  const p2 = makePanel(2);
  const p3 = makePanel(3);

  useRootStore.getState().toggleFavoritePanel(p1);
  useRootStore.getState().addFavoritePanels([p1, p2, p3]);
  assert.deepEqual(
    useRootStore.getState().favoritePanels.map((p) => p.id),
    [2, 3, 1],
  );
});
