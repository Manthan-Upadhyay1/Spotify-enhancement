import { useEffect, useRef } from 'react';
import { Howl, Howler } from 'howler';
import { api } from '../../lib/api.js';
import { usePlayerStore } from '../../store/playerStore.js';

/**
 * Non-visual audio engine powered by Howler.js.
 * Streams from `/api/catalog/stream/:trackId` (HTTP Range 206).
 * Reads real `.mp3` / `.wav` duration on load and tracks actual playback position.
 */
export function AudioEngine() {
  const current = usePlayerStore((s) => s.current);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const seekRequestMs = usePlayerStore((s) => s.seekRequestMs);
  const repeat = usePlayerStore((s) => s.repeat);

  const howlRef = useRef(null);
  const loggedTrackRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    Howler.volume(muted ? 0 : volume);
  }, [volume, muted]);

  useEffect(() => {
    if (howlRef.current) {
      howlRef.current.unload();
      howlRef.current = null;
    }
    const track = current?.track;
    if (!track?._id) return undefined;

    loggedTrackRef.current = null;
    const src = `/api/catalog/stream/${track._id}`;
    const ext = track.audioUrl?.toLowerCase().endsWith('.wav') ? ['wav', 'mp3'] : ['mp3', 'wav'];

    const howl = new Howl({
      src: [src],
      format: ext,
      html5: true,
      onload: () => {
        const realSec = howl.duration();
        if (realSec && Number.isFinite(realSec) && realSec > 1) {
          usePlayerStore.getState().setTrackDuration(Math.round(realSec * 1000));
        }
      },
      onplay: () => {
        const realSec = howl.duration();
        if (realSec && Number.isFinite(realSec) && realSec > 1) {
          usePlayerStore.getState().setTrackDuration(Math.round(realSec * 1000));
        }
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

  useEffect(() => {
    const howl = howlRef.current;
    if (!howl) return;
    if (isPlaying && !howl.playing()) {
      howl.play();
    } else if (!isPlaying && howl.playing()) {
      howl.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (seekRequestMs === null) return;
    const howl = howlRef.current;
    if (howl) {
      howl.seek(Math.max(0, seekRequestMs / 1000));
    }
    usePlayerStore.getState().clearSeekRequest();
  }, [seekRequestMs]);

  useEffect(() => {
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = now - lastTs;
      lastTs = now;
      const st = usePlayerStore.getState();
      const howl = howlRef.current;

      if (st.isPlaying && st.current?.track) {
        const realSec = howl && howl.playing() ? howl.seek() : null;
        if (typeof realSec === 'number' && Number.isFinite(realSec) && howl.duration() > 0) {
          st.setPositionMs(Math.round(realSec * 1000));
        } else {
          const totalMs = st.current.track.durationMs || 180000;
          const nextMs = st.positionMs + dt;
          if (nextMs >= totalMs) {
            if (repeat === 'track') st.seekTo(0);
            else st.next();
          } else {
            st.setPositionMs(nextMs);
          }
        }
        const level = 0.45 + 0.35 * Math.sin(now * 0.0042) * Math.cos(now * 0.0019);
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
