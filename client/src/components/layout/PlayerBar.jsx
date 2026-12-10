import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import * as Slider from '@radix-ui/react-slider';
import * as Popover from '@radix-ui/react-popover';
import {
  Check,
  Disc3,
  Heart,
  Laptop,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, getDeviceId } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';
import { formatDuration } from '../../lib/format.js';
import { usePlayerStore } from '../../store/playerStore.js';
import { useUIStore } from '../../store/uiStore.js';
import { Artwork } from '../common/Artwork.jsx';

export function PlayerBar() {
  const qc = useQueryClient();
  const current = usePlayerStore((s) => s.current);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const positionMs = usePlayerStore((s) => s.positionMs);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const manualCount = usePlayerStore((s) => s.manualQueue.length);
  const devices = usePlayerStore((s) => s.devices);
  const activeDeviceId = usePlayerStore((s) => s.activeDeviceId);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.prev);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const transferDevice = usePlayerStore((s) => s.transferDevice);

  const rightPanelOpen = useUIStore((s) => s.rightPanelOpen);
  const rightPanelTab = useUIStore((s) => s.rightPanelTab);
  const toggleRightPanel = useUIStore((s) => s.toggleRightPanel);

  const [likedLocal, setLikedLocal] = useState(false);

  const track = current?.track;
  const durationMs = track?.durationMs || 180000;
  const selfId = getDeviceId();

  async function toggleLike() {
    if (!track?._id) return;
    try {
      if (likedLocal) {
        await api.delete('/library/tracks', { data: { trackIds: [track._id] } });
        setLikedLocal(false);
      } else {
        await api.put('/library/tracks', { trackIds: [track._id] });
        setLikedLocal(true);
        toast.success('Added to Liked Songs');
      }
      qc.invalidateQueries({ queryKey: ['library'] });
      qc.invalidateQueries({ queryKey: ['liked'] });
    } catch {
      toast.error('Could not update Liked Songs');
    }
  }

  return (
    <footer className="h-[84px] px-4 md:px-6 bg-[#12151B] border-t border-white/[0.07] grid grid-cols-[1fr_auto] md:grid-cols-[1fr_1.4fr_1fr] items-center gap-4 shrink-0">
      {/* Left: Now Playing Info */}
      <div className="flex items-center gap-3 min-w-0">
        {track ? (
          <>
            <button type="button" onClick={() => toggleRightPanel('nowPlaying')} className="shrink-0">
              <Artwork cover={track.cover} size="md" playing={isPlaying} />
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => toggleRightPanel('nowPlaying')}
                className="block text-sm font-semibold text-[#F3F5F8] hover:underline truncate text-left max-w-[190px]"
              >
                {track.title}
              </button>
              <div className="flex items-center gap-1 text-xs text-[#A1ABB8] truncate">
                {track.artistIds?.[0] ? (
                  <Link to={`/artist/${track.artistIds[0]}`} className="hover:text-white hover:underline truncate">
                    {track.artistNames?.join(', ')}
                  </Link>
                ) : (
                  <span className="truncate">{track.artistNames?.join(', ')}</span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={toggleLike}
              aria-label="Like track"
              className={cn(
                'p-1.5 rounded-full transition-colors shrink-0',
                likedLocal ? 'text-[#1ED760]' : 'text-[#748091] hover:text-white'
              )}
            >
              <Heart size={16} fill={likedLocal ? 'currentColor' : 'none'} />
            </button>
          </>
        ) : (
          <p className="text-xs text-[#748091]">Select any track to start listening</p>
        )}
      </div>

      {/* Center: Transport + Progress */}
      <div className="flex flex-col items-center gap-1.5 max-w-xl w-full mx-auto">
        <div className="flex items-center gap-3 md:gap-4">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Shuffle"
            className={cn('hidden sm:inline-flex p-1.5 rounded-full transition-colors', shuffle ? 'text-[#1ED760]' : 'text-[#A1ABB8] hover:text-white')}
          >
            <Shuffle size={16} />
          </button>
          <button type="button" onClick={prev} aria-label="Previous" className="hidden sm:inline-flex p-1.5 text-[#D1D8E3] hover:text-white">
            <SkipBack size={18} fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            disabled={!track}
            className="w-9 h-9 rounded-full bg-[#1ED760] hover:bg-[#2EE570] hover:scale-105 active:scale-95 text-[#07140C] flex items-center justify-center transition-all disabled:opacity-40 shadow-[0_0_20px_rgba(30,215,96,0.3)]"
          >
            {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
          </button>
          <button type="button" onClick={next} aria-label="Next" className="p-1.5 text-[#D1D8E3] hover:text-white">
            <SkipForward size={18} fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={cycleRepeat}
            aria-label="Repeat"
            className={cn('hidden sm:inline-flex p-1.5 rounded-full transition-colors', repeat !== 'off' ? 'text-[#1ED760]' : 'text-[#A1ABB8] hover:text-white')}
          >
            {repeat === 'track' ? <Repeat1 size={16} /> : <Repeat size={16} />}
          </button>
        </div>

        <div className="hidden md:flex items-center gap-2.5 w-full">
          <span className="text-[11px] text-[#748091] tabular-nums w-9 text-right">{formatDuration(positionMs)}</span>
          <Slider.Root
            value={[Math.min(positionMs, durationMs)]}
            max={durationMs}
            step={500}
            onValueChange={([v]) => seekTo(v)}
            className="relative flex items-center select-none touch-none w-full h-4 group cursor-pointer"
          >
            <Slider.Track className="bg-white/15 relative grow rounded-full h-1 group-hover:h-1.5 transition-all">
              <Slider.Range className="absolute bg-[#1ED760] rounded-full h-full" />
            </Slider.Track>
            <Slider.Thumb className="block w-3 h-3 bg-white rounded-full shadow opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity focus:outline-none" />
          </Slider.Root>
          <span className="text-[11px] text-[#748091] tabular-nums w-9">{formatDuration(durationMs)}</span>
        </div>
      </div>

      {/* Right: Now Playing, Queue, Devices, Volume */}
      <div className="hidden md:flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => toggleRightPanel('nowPlaying')}
          title="Toggle Now Playing Panel"
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
            rightPanelOpen && rightPanelTab === 'nowPlaying'
              ? 'bg-[#1ED760]/15 text-[#1ED760] border border-[#1ED760]/30'
              : 'text-[#A1ABB8] hover:text-white hover:bg-white/[0.05]'
          )}
        >
          <Disc3 size={15} />
          <span className="hidden lg:inline">Now Playing</span>
        </button>

        <button
          id="queue-toggle-btn"
          type="button"
          onClick={() => toggleRightPanel('queue')}
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
            rightPanelOpen && rightPanelTab === 'queue'
              ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
              : 'text-[#A1ABB8] hover:text-white hover:bg-white/[0.05]'
          )}
        >
          <ListMusic size={15} />
          <span>Queue</span>
          {manualCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#38BDF8]/25 text-[#7DD3FC] text-[10px] font-bold tabular-nums">
              {manualCount}
            </span>
          )}
        </button>

        {/* Device Picker */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Devices"
              className="p-2 rounded-lg text-[#A1ABB8] hover:text-white hover:bg-white/[0.05] transition-colors"
            >
              <Laptop size={16} />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={10} className="z-50 w-64 studio-glass rounded-xl p-3 shadow-2xl">
              <p className="text-xs font-semibold text-[#F3F5F8] mb-2">Connected Devices (Live Sync)</p>
              <div className="space-y-1">
                {(devices.length ? devices : [{ deviceId: selfId, name: 'This Browser', type: 'web' }]).map((d) => {
                  const isActive = d.deviceId === activeDeviceId;
                  const isSelf = d.deviceId === selfId;
                  return (
                    <button
                      key={d.deviceId}
                      type="button"
                      onClick={() => transferDevice(d.deviceId)}
                      className={cn(
                        'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors',
                        isActive ? 'bg-[#1ED760]/15 text-[#1ED760]' : 'hover:bg-white/[0.06] text-[#A1ABB8]'
                      )}
                    >
                      <span className="truncate">
                        {d.name} {isSelf && '(You)'}
                      </span>
                      {isActive && <Check size={14} />}
                    </button>
                  );
                })}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        {/* Volume */}
        <div className="flex items-center gap-1.5 w-28">
          <button type="button" onClick={toggleMute} className="p-1.5 text-[#A1ABB8] hover:text-white">
            {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <Slider.Root
            value={[muted ? 0 : Math.round(volume * 100)]}
            max={100}
            step={1}
            onValueChange={([v]) => setVolume(v / 100)}
            className="relative flex items-center select-none touch-none w-full h-4 group cursor-pointer"
          >
            <Slider.Track className="bg-white/15 relative grow rounded-full h-1">
              <Slider.Range className="absolute bg-[#F3F5F8] group-hover:bg-[#1ED760] rounded-full h-full transition-colors" />
            </Slider.Track>
            <Slider.Thumb className="block w-2.5 h-2.5 bg-white rounded-full opacity-0 group-hover:opacity-100 focus:outline-none" />
          </Slider.Root>
        </div>
      </div>
    </footer>
  );
}
