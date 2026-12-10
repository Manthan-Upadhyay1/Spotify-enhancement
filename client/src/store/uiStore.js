import { create } from 'zustand';
import { api, getDeviceId } from '../lib/api.js';

export const useUIStore = create((set) => ({
  rightPanelOpen: false,
  rightPanelTab: 'nowPlaying', // 'queue' | 'nowPlaying'
  sidebarFilter: 'all', // 'all' | 'playlists' | 'smart' | 'shared'
  sidebarTagId: null,
  modals: {
    createPlaylist: null, // null | { folderId?, trackIds? }
    createFolder: null, // null | { parentId? }
    addToPlaylist: null, // null | { trackIds: string[], title?: string }
    tagEditor: null, // null | { target: 'library'|'playlistItem'|'playlist', ids: string[], currentTagIds?: string[] }
    manageTags: false,
  },
  flyTrigger: null, // { key, fromRect } for GSAP fly-to-queue

  setRightPanelOpen: (open) => set({ rightPanelOpen: open }),
  toggleRightPanel: (tab) =>
    set((s) => {
      if (tab && s.rightPanelTab !== tab) return { rightPanelOpen: true, rightPanelTab: tab };
      return { rightPanelOpen: !s.rightPanelOpen };
    }),
  setRightPanelTab: (tab) => set({ rightPanelTab: tab, rightPanelOpen: true }),
  setSidebarFilter: (sidebarFilter) => set({ sidebarFilter }),
  setSidebarTagId: (sidebarTagId) => set((s) => ({ sidebarTagId: s.sidebarTagId === sidebarTagId ? null : sidebarTagId })),

  openModal: (name, payload = true) => set((s) => ({ modals: { ...s.modals, [name]: payload } })),
  closeModal: (name) => set((s) => ({ modals: { ...s.modals, [name]: name === 'manageTags' ? false : null } })),

  triggerFlyToQueue: (fromRect) => set({ flyTrigger: { key: Date.now(), fromRect } }),
}));

/** Save & restore scroll position + filters per route (fixes Spotify context/state loss). */
export const routeScrollCache = new Map();
export const deviceSelfId = () => getDeviceId();
