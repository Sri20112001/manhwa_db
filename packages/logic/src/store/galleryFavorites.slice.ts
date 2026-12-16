import type { StateCreator } from 'zustand';

import type { GalleryPanel } from '@manhwa/api/endpoints/gallery';

export interface GalleryFavoritesSlice {
  favoritePanels: GalleryPanel[];
  toggleFavoritePanel: (panel: GalleryPanel) => void;
  addFavoritePanels: (panels: GalleryPanel[]) => void;
  clearFavoritePanels: () => void;
}

export const createGalleryFavoritesSlice: StateCreator<
  GalleryFavoritesSlice,
  [],
  [],
  GalleryFavoritesSlice
> = (set) => ({
  favoritePanels: [],
  toggleFavoritePanel: (panel) =>
    set((state) => {
      const exists = state.favoritePanels.some((item) => item.id === panel.id);
      return {
        favoritePanels: exists
          ? state.favoritePanels.filter((item) => item.id !== panel.id)
          : [panel, ...state.favoritePanels],
      };
    }),
  addFavoritePanels: (panels) =>
    set((state) => {
      const existingIds = new Set(state.favoritePanels.map((item) => item.id));
      const additions = panels.filter((panel) => !existingIds.has(panel.id));
      if (additions.length === 0) return state;
      return { favoritePanels: [...additions, ...state.favoritePanels] };
    }),
  clearFavoritePanels: () => set({ favoritePanels: [] }),
});
