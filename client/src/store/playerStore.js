import { create } from 'zustand';
import { api, getDeviceId } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { useAuthStore } from './authStore.js';
import { toast } from 'sonner';

const uid = () => `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function toTrackSnapshot(t) {
  if (!t) return null;
  return {
    _id: String(t._id),
    title: t.title,
    artistNames: t.artistNames || [],
    artistIds: (t.artistIds || []).map(String),
    albumId: t.albumId ? String(t.albumId) : null,
    albumTitle: t.albumTitle || null,
    durationMs: t.durationMs || 0,
    audioUrl: t.audioUrl || null,
    explicit: Boolean(t.explicit),
    cover: t.cover ? { ...t.cover } : { from: '#1F2229', to: '#15171C', glyph: 'disc' },
  };
}

const makeQItem = (track, ord = 0) => ({ uid: uid(), ord, track: toTrackSnapshot(track) });

function shuffleArr(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const usePlayerStore = create((set, get) => {
  const persistQueue = (patch) => {
    const s = get();
    const state = {
      current: s.current,
      context: s.context,
      manualQueue: s.manualQueue,
      contextQueue: s.contextQueue,
      played: s.played.slice(-40),
      shuffle: s.shuffle,
      repeat: s.repeat,
      ...patch,
    };
    const socket = getSocket();
    const baseVersion = s.version;
    const deviceId = getDeviceId();

    const handleAck = (res) => {
      if (!res) return;
      if (res.ok) {
        set({ version: res.version, syncStatus: 'synced' });
      } else if (res.conflict && res.session) {
        const latest = res.session;
        set({
          current: latest.current,
          context: latest.context || { type: null, id: null, name: null },
          manualQueue: latest.manualQueue || [],
          contextQueue: latest.contextQueue || [],
          played: latest.played || [],
          shuffle: Boolean(latest.shuffle),
          repeat: latest.repeat || 'off',
          version: latest.version || 0,
          syncStatus: 'rebased',
        });
      }
    };

    if (socket?.connected) {
      set({ syncStatus: 'syncing' });
      socket.emit('queue:update', { baseVersion, state, deviceId }, handleAck);
    } else {
      api
        .put('/queue', { baseVersion, state })
        .then((r) => handleAck(r.data))
        .catch((e) => {
          if (e.response?.status === 409 && e.response?.data) handleAck(e.response.data);
        });
    }
  };

  return {
    current: null,
    isPlaying: false,
    positionMs: 0,
    seekRequestMs: null,
    volume: 0.78,
    muted: false,
    audioLevel: 0, // 0..1 live analyser energy for subtle Now Playing glow
    context: { type: null, id: null, name: null },
    manualQueue: [],
    contextQueue: [],
    played: [],
    shuffle: false,
    repeat: 'off', // 'off' | 'context' | 'track'
    version: 0,
    devices: [],
    activeDeviceId: getDeviceId(),
    syncStatus: 'synced',
    pendingReplace: null, // { tracks, startIndex, contextMeta }

    async hydrateSession() {
      try {
        const { data } = await api.get('/queue');
        const sess = data.session;
        if (!sess) return;
        set({
          current: sess.current || null,
          positionMs: sess.positionMs || 0,
          isPlaying: false, // never auto-blast audio on initial page load
          context: sess.context || { type: null, id: null, name: null },
          manualQueue: sess.manualQueue || [],
          contextQueue: sess.contextQueue || [],
          played: sess.played || [],
          shuffle: Boolean(sess.shuffle),
          repeat: sess.repeat || 'off',
          version: sess.version || 0,
          activeDeviceId: sess.activeDeviceId || getDeviceId(),
        });
      } catch {
        // ignore if unauthenticated
      }
    },

    bindSocketListeners(socket) {
      if (!socket) return () => {};
      const onSync = ({ version, state, origin }) => {
        if (origin === getDeviceId()) return;
        set((s) => ({
          ...s,
          ...state,
          version: version ?? s.version,
          syncStatus: 'synced',
        }));
      };
      const onPlayerState = ({ isPlaying, positionMs, origin }) => {
        if (origin === getDeviceId()) return;
        set((s) => ({
          isPlaying: typeof isPlaying === 'boolean' ? isPlaying : s.isPlaying,
          positionMs: typeof positionMs === 'number' ? positionMs : s.positionMs,
          seekRequestMs: typeof positionMs === 'number' ? positionMs : s.seekRequestMs,
        }));
      };
      const onDevices = ({ devices, activeDeviceId }) => {
        set((s) => ({
          devices: devices || [],
          activeDeviceId: activeDeviceId || s.activeDeviceId,
        }));
      };
      const onTransferred = ({ activeDeviceId }) => {
        set({ activeDeviceId });
        if (activeDeviceId === getDeviceId()) toast.success('Playback transferred to this browser');
      };

      socket.on('queue:sync', onSync);
      socket.on('player:state', onPlayerState);
      socket.on('devices:list', onDevices);
      socket.on('device:transferred', onTransferred);

      return () => {
        socket.off('queue:sync', onSync);
        socket.off('player:state', onPlayerState);
        socket.off('devices:list', onDevices);
        socket.off('device:transferred', onTransferred);
      };
    },

    setPositionMs: (positionMs) => set({ positionMs }),
    setTrackDuration: (durationMs) =>
      set((s) =>
        s.current?.track && durationMs > 0
          ? { current: { ...s.current, track: { ...s.current.track, durationMs } } }
          : s
      ),
    setAudioLevel: (audioLevel) => set({ audioLevel }),
    clearSeekRequest: () => set({ seekRequestMs: null }),

    seekTo(ms) {
      set({ positionMs: ms, seekRequestMs: ms });
      getSocket()?.emit('player:state', { positionMs: ms, deviceId: getDeviceId() });
    },

    togglePlay() {
      const s = get();
      if (!s.current) return;
      const nextPlaying = !s.isPlaying;
      set({ isPlaying: nextPlaying });
      getSocket()?.emit('player:state', { isPlaying: nextPlaying, positionMs: s.positionMs, deviceId: getDeviceId() });
    },

    setVolume(volume) {
      set({ volume, muted: volume === 0 });
    },

    toggleMute() {
      set((s) => ({ muted: !s.muted }));
    },

    /** Starts playing a track list/context — triggers Queue Protection if manualQueue has songs. */
    playContext(tracks, startIndex = 0, contextMeta = { type: 'playlist', id: null, name: 'Queue' }) {
      if (!tracks?.length) return;
      const s = get();
      const confirmEnabled = useAuthStore.getState().user?.preferences?.confirmQueueReplace !== false;
      if (s.manualQueue.length > 0 && confirmEnabled && contextMeta?.forceReplace !== true) {
        set({ pendingReplace: { tracks, startIndex, contextMeta } });
        return;
      }
      get()._applyPlayContext(tracks, startIndex, contextMeta, { keepManual: false });
    },

    _applyPlayContext(tracks, startIndex, contextMeta, { keepManual = false } = {}) {
      const s = get();
      const chosen = tracks[startIndex] || tracks[0];
      const current = makeQItem(chosen, startIndex);
      const rest = tracks.slice(startIndex + 1).map((t, idx) => makeQItem(t, startIndex + 1 + idx));
      const contextQueue = s.shuffle ? shuffleArr(rest) : rest;
      const manualQueue = keepManual ? s.manualQueue : [];
      const context = { type: contextMeta?.type || 'playlist', id: contextMeta?.id || null, name: contextMeta?.name || 'Playlist' };
      const played = s.current ? [...s.played, s.current].slice(-40) : s.played;

      set({
        current,
        context,
        contextQueue,
        manualQueue,
        played,
        isPlaying: true,
        positionMs: 0,
        seekRequestMs: 0,
        pendingReplace: null,
      });
      persistQueue({ current, context, contextQueue, manualQueue, played });
    },

    async resolvePendingReplace(mode) {
      const pending = get().pendingReplace;
      if (!pending) return;
      const { tracks, startIndex, contextMeta } = pending;
      if (mode === 'cancel') {
        set({ pendingReplace: null });
        return;
      }
      if (mode === 'keep') {
        get()._applyPlayContext(tracks, startIndex, contextMeta, { keepManual: true });
        toast.success('Kept your Up Next queue');
        return;
      }
      if (mode === 'saveAndReplace') {
        const s = get();
        const snapTracks = [s.current?.track, ...s.manualQueue.map((m) => m.track)].filter(Boolean);
        if (snapTracks.length) {
          await api
            .post('/queue/history', {
              label: `Saved before “${contextMeta?.name || 'New session'}”`,
              contextName: s.context?.name || null,
              reason: 'replaced',
              tracks: snapTracks,
            })
            .catch(() => {});
          toast.success('Previous queue saved to Queue History');
        }
      }
      get()._applyPlayContext(tracks, startIndex, contextMeta, { keepManual: false });
    },

    playNext(track) {
      if (!track) return;
      const s = get();
      const item = makeQItem(track, 0);
      if (!s.current) {
        set({ current: item, isPlaying: true, positionMs: 0, seekRequestMs: 0 });
        persistQueue({ current: item });
        return;
      }
      const manualQueue = [item, ...s.manualQueue];
      set({ manualQueue });
      persistQueue({ manualQueue });
      toast.success(`Playing “${track.title}” next`);
    },

    addToQueue(trackOrTracks) {
      const list = Array.isArray(trackOrTracks) ? trackOrTracks : [trackOrTracks];
      if (!list.length) return;
      const s = get();
      const items = list.map((t, i) => makeQItem(t, s.manualQueue.length + i));
      if (!s.current) {
        const [first, ...rest] = items;
        set({ current: first, manualQueue: rest, isPlaying: true, positionMs: 0, seekRequestMs: 0 });
        persistQueue({ current: first, manualQueue: rest });
      } else {
        const manualQueue = [...s.manualQueue, ...items];
        set({ manualQueue });
        persistQueue({ manualQueue });
      }
      toast.success(list.length === 1 ? `Added “${list[0].title}” to Up Next` : `Added ${list.length} songs to Up Next`);
    },

    next() {
      const s = get();
      if (!s.current && !s.manualQueue.length && !s.contextQueue.length) return;
      const played = s.current ? [...s.played, s.current].slice(-40) : s.played;

      if (s.manualQueue.length > 0) {
        const [nextItem, ...restManual] = s.manualQueue;
        set({ current: nextItem, manualQueue: restManual, played, isPlaying: true, positionMs: 0, seekRequestMs: 0 });
        persistQueue({ current: nextItem, manualQueue: restManual, played });
        return;
      }
      if (s.contextQueue.length > 0) {
        const [nextItem, ...restCtx] = s.contextQueue;
        set({ current: nextItem, contextQueue: restCtx, played, isPlaying: true, positionMs: 0, seekRequestMs: 0 });
        persistQueue({ current: nextItem, contextQueue: restCtx, played });
        return;
      }
      if (s.repeat === 'context' && played.length > 0) {
        const [first, ...rest] = played;
        set({ current: first, contextQueue: rest, played: [], isPlaying: true, positionMs: 0, seekRequestMs: 0 });
        persistQueue({ current: first, contextQueue: rest, played: [] });
        return;
      }
      set({ isPlaying: false, positionMs: 0, seekRequestMs: 0 });
    },

    prev() {
      const s = get();
      if (s.positionMs > 3000) {
        get().seekTo(0);
        return;
      }
      if (s.played.length === 0) {
        get().seekTo(0);
        return;
      }
      const prevItem = s.played[s.played.length - 1];
      const played = s.played.slice(0, -1);
      const contextQueue = s.current ? [s.current, ...s.contextQueue] : s.contextQueue;
      set({ current: prevItem, played, contextQueue, isPlaying: true, positionMs: 0, seekRequestMs: 0 });
      persistQueue({ current: prevItem, played, contextQueue });
    },

    reorderManualQueue(oldIdx, newIdx) {
      if (oldIdx === newIdx || oldIdx < 0 || newIdx < 0) return;
      const s = get();
      const next = [...s.manualQueue];
      const [moved] = next.splice(oldIdx, 1);
      next.splice(newIdx, 0, moved);
      set({ manualQueue: next });
      persistQueue({ manualQueue: next });
    },

    removeFromQueue(section, targetUid) {
      const s = get();
      if (section === 'manual') {
        const manualQueue = s.manualQueue.filter((i) => i.uid !== targetUid);
        set({ manualQueue });
        persistQueue({ manualQueue });
      } else {
        const contextQueue = s.contextQueue.filter((i) => i.uid !== targetUid);
        set({ contextQueue });
        persistQueue({ contextQueue });
      }
    },

    promoteToPlay(section, targetUid) {
      const s = get();
      const played = s.current ? [...s.played, s.current].slice(-40) : s.played;
      if (section === 'manual') {
        const idx = s.manualQueue.findIndex((i) => i.uid === targetUid);
        if (idx === -1) return;
        const chosen = s.manualQueue[idx];
        const manualQueue = s.manualQueue.slice(idx + 1);
        set({ current: chosen, manualQueue, played, isPlaying: true, positionMs: 0, seekRequestMs: 0 });
        persistQueue({ current: chosen, manualQueue, played });
      } else {
        const idx = s.contextQueue.findIndex((i) => i.uid === targetUid);
        if (idx === -1) return;
        const chosen = s.contextQueue[idx];
        const contextQueue = s.contextQueue.slice(idx + 1);
        set({ current: chosen, contextQueue, played, isPlaying: true, positionMs: 0, seekRequestMs: 0 });
        persistQueue({ current: chosen, contextQueue, played });
      }
    },

    clearManualQueue() {
      set({ manualQueue: [] });
      persistQueue({ manualQueue: [] });
      toast.success('Cleared Up Next queue');
    },

    toggleShuffle() {
      const s = get();
      const shuffle = !s.shuffle;
      const contextQueue = shuffle
        ? shuffleArr(s.contextQueue)
        : [...s.contextQueue].sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0));
      set({ shuffle, contextQueue });
      persistQueue({ shuffle, contextQueue });
    },

    cycleRepeat() {
      const order = ['off', 'context', 'track'];
      const s = get();
      const repeat = order[(order.indexOf(s.repeat) + 1) % order.length];
      set({ repeat });
      persistQueue({ repeat });
    },

    async saveQueueAsPlaylist(name) {
      const s = get();
      const trackIds = [s.current?.track?._id, ...s.manualQueue.map((i) => i.track?._id), ...s.contextQueue.map((i) => i.track?._id)].filter(Boolean);
      if (!trackIds.length) {
        toast.error('Queue is empty');
        return null;
      }
      const { data } = await api.post('/playlists', {
        name: name || `Queue Snapshot (${new Date().toLocaleDateString()})`,
        description: `Saved from live queue (${trackIds.length} tracks)`,
        trackIds,
      });
      toast.success(`Saved “${data.playlist.name}”`);
      return data.playlist;
    },

    async saveQueueSnapshot(label) {
      const s = get();
      const tracks = [s.current?.track, ...s.manualQueue.map((i) => i.track), ...s.contextQueue.map((i) => i.track)].filter(Boolean);
      if (!tracks.length) {
        toast.error('Queue is empty');
        return;
      }
      await api.post('/queue/history', {
        label: label || undefined,
        contextName: s.context?.name || null,
        reason: 'manual',
        tracks,
      });
      toast.success('Session saved to Queue History');
    },

    restoreHistorySession(tracks, label) {
      if (!tracks?.length) return;
      get()._applyPlayContext(tracks, 0, { type: 'history', id: null, name: label || 'Restored Session' }, { keepManual: false });
      toast.success(`Restored “${label || 'session'}”`);
    },

    transferDevice(targetDeviceId) {
      getSocket()?.emit('device:transfer', { targetDeviceId });
    },
  };
});
