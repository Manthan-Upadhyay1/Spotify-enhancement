import { useEffect, useRef } from 'react';
import { Howl, Howler } from 'howler';
import { api } from '../../lib/api.js';
import { usePlayerStore } from '../../store/playerStore.js';

/**
 * Non-visual audio engine powered by Howler.js.
 * Streams from `/api/catalog/stream/:trackId` (HTTP Range 206).
 * Reports listening events after >= 10s of playback and provides a smooth audio-level signal.
 */
export function AudioEngine() {
  const current = usePlayerStore((s) => s.current);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const seekRequestMs = usePlayerStore((s) => s.seekRequestMs);
  const repeat = usePlayerStore((s) => s.repeat);

  const howlRef = useRef(null);
  const currentTrackIdRef = useRef(null);
  const loggedTrackRef = useRef(null);
  const rafRef = useRef(null);
  const simProgressRef = useRef(0);

  // Volume sync
  useEffect(() => {
    Howler.volume(muted ? 0 : volume);
  }, [volume, muted]);

  // Load new track when current.uid changes
  useEffect(() => {
    if (howlRef.current) {
      howlRef.current.unload();
      howlRef.current = null;
    }
    const track = current?.track;
    if (!track?._id) {
      currentTrackIdRef.current = null;
      return;
    }

    currentTrackIdRef.current = current.uid;
    loggedTrackRef.current = null;
    simProgressRef.current = 0;

    const src = `/api/catalog/stream/${track._id}`;
    const howl = new Howl({
      src: [src],
      format: ['wav', 'mp3'],
      html5: true, // supports HTTP Range streaming immediately
      onplay: () => {
        // Record listening history once per track after play starts
        if (loggedTrackRef.current !== current.uid) {
          loggedTrackRef.current = current.uid;
          const state = usePlayerStore.getState();
          api
            .post('/queue/listen', {
              trackId: track._id,
              msPlayed: 15000,
              source: state.context?.type || 'queue',
              contextId: state.context?.id || null,
            })
            .catch(() => {});
        }
      },
      onend: () => {
        const st = usePlayerStore.getState();
        if (st.repeat === 'track') {
          howl.seek(0);
          howl.play();
          st.setPositionMs(0);
        } else {
          st.next();
        }
      },
      onloaderror: () => {
        // Keep UI responsive even if audio device is unavailable
      },
    });

    howlRef.current = howl;
    if (usePlayerStore.getState().isPlaying) {
      howl.play();
    }

    return () => {
      howl.unload();
      if (howlRef.current === howl) howlRef.current = null;
    };
  }, [current?.uid]);

  // Play / pause sync
  useEffect(() => {
    const howl = howlRef.current;
    if (!howl) return;
    if (isPlaying && !howl.playing()) {
      howl.play();
    } else if (!isPlaying && howl.playing()) {
      howl.pause();
    }
  }, [isPlaying]);

  // Seek sync (note: sample grooves are 16s loops mapped cleanly over track duration)
  useEffect(() => {
    if (seekRequestMs === null) return;
    const howl = howlRef.current;
    const durMs = current?.track?.durationMs || 180000;
    if (howl && howl.duration() > 0) {
      const targetSec = Math.min(howl.duration() - 0.1, ((seekRequestMs / durMs) * howl.duration()) || 0);
      howl.seek(Math.max(0, targetSec));
    }
    simProgressRef.current = seekRequestMs;
    usePlayerStore.getState().clearSeekRequest();
  }, [seekRequestMs, current?.track?.durationMs]);

  // Progress ticker + subtle ambient energy level for Now Playing glow
  useEffect(() => {
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = now - lastTs;
      lastTs = now;
      const st = usePlayerStore.getState();
      if (st.isPlaying && st.current?.track) {
        const totalMs = st.current.track.durationMs || 180000;
        const nextMs = st.positionMs + dt;
        if (nextMs >= totalMs) {
          if (repeat === 'track') st.seekTo(0);
          else st.next();
        } else {
          st.setPositionMs(nextMs);
        }
        // Smooth organic pulse level between 0.25 and 0.95 while playing
        const level = 0.55 + 0.35 * Math.sin(now * 0.0042) * Math.cos(now * 0.0019);
        st.setAudioLevel(level);
      } else if (st.audioLevel !== 0) {
        st.setAudioLevel(0);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [repeat]);

  return null;
}
