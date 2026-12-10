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
    <footer className="h-[76px] px-4 md:px-6 bg-[#15171C] border-t border-white/[0.07] flex items-center justify-between gap-4 shrink-0">
      {/* Left: Circular Thumbnail + Title/Artist */}
      <div className="flex items-center gap-3 min-w-0 w-48 lg:w-64">
        {track ? (
          <>
            <button type="button" onClick={() => toggleRightPanel('nowPlaying')} className="shrink-0">
              <Artwork cover={track.cover} size="sm" playing={isPlaying} rounded="rounded-full" />
            </button>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => toggleRightPanel('nowPlaying')}
                className="block text-[13px] font-semibold text-[#F1F3F6] hover:underline truncate text-left max-w-[160px]"
              >
                {track.title}
              </button>
              <div className="text-[11px] text-[#9CA3B2] truncate">
                {track.artistIds?.[0] ? (
                  <Link to={`/artist/${track.artistIds[0]}`} className="hover:text-white hover:underline truncate">
                    {track.artistNames?.join(', ')}
                  </Link>
                ) : (
                  <span>{track.artistNames?.join(', ')}</span>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#6C7382]">Select any song to listen</p>
        )}
      </div>

      {/* Center: Transport + Thin Minimalist Seek Slider matching reference */}
      <div className="flex items-center gap-5 flex-1 max-w-2xl justify-center">
        <div className="flex items-center gap-2.5 shrink-0">
          <button type="button" onClick={prev} aria-label="Previous" className="p-1.5 text-[#9CA3B2] hover:text-white transition-colors">
            <SkipBack size={16} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            disabled={!track}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors disabled:opacity-40"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
          </button>
          <button type="button" onClick={next} aria-label="Next" className="p-1.5 text-[#9CA3B2] hover:text-white transition-colors">
            <SkipForward size={16} />
          </button>
        </div>

        <div className="hidden md:flex flex-col gap-1 flex-1 max-w-md pt-2">
          <Slider.Root
            value={[Math.min(positionMs, durationMs)]}
            max={durationMs}
            step={500}
            onValueChange={([v]) => seekTo(v)}
            className="relative flex items-center select-none touch-none w-full h-3 group cursor-pointer"
          >
            <Slider.Track className="bg-white/15 relative grow rounded-full h-[3px]">
              <Slider.Range className="absolute bg-[#F1F3F6] rounded-full h-full" />
            </Slider.Track>
            <Slider.Thumb className="block w-2.5 h-2.5 bg-white rounded-full shadow focus:outline-none" />
          </Slider.Root>
          <div className="flex items-center justify-between text-[10px] text-[#6C7382] tabular-nums">
            <span>{formatDuration(positionMs)}</span>
            <span>{formatDuration(durationMs)}</span>
          </div>
        </div>
      </div>

      {/* Right: Clean Icon Actions */}
      <div className="hidden md:flex items-center justify-end gap-1.5 w-64">
        <button
          type="button"
          onClick={toggleLike}
          aria-label="Like track"
          className={cn('p-2 rounded-lg transition-colors', likedLocal ? 'text-[#3B82F6]' : 'text-[#9DA3AE] hover:text-white')}
        >
          <Heart size={16} fill={likedLocal ? 'currentColor' : 'none'} />
        </button>

        <button
          type="button"
          onClick={toggleShuffle}
          aria-label="Shuffle"
          className={cn('p-2 rounded-lg transition-colors', shuffle ? 'text-[#60A5FA]' : 'text-[#9DA3AE] hover:text-white')}
        >
          <Shuffle size={15} />
        </button>

        <button
          type="button"
          onClick={cycleRepeat}
          aria-label="Repeat"
          className={cn('p-2 rounded-lg transition-colors', repeat !== 'off' ? 'text-[#60A5FA]' : 'text-[#9DA3AE] hover:text-white')}
        >
          {repeat === 'track' ? <Repeat1 size={15} /> : <Repeat size={15} />}
        </button>

        <button
          id="queue-toggle-btn"
          type="button"
          title="Queue Panel"
          onClick={() => toggleRightPanel('queue')}
          className={cn(
            'relative p-2 rounded-lg transition-colors',
            rightPanelOpen && rightPanelTab === 'queue' ? 'text-[#60A5FA] bg-white/[0.06]' : 'text-[#9DA3AE] hover:text-white'
          )}
        >
          <ListMusic size={16} />
          {manualCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#3B82F6] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
              {manualCount}
            </span>
          )}
        </button>

        <button
          type="button"
          title="Now Playing Card"
          onClick={() => toggleRightPanel('nowPlaying')}
          className={cn(
            'p-2 rounded-lg transition-colors',
            rightPanelOpen && rightPanelTab === 'nowPlaying' ? 'text-[#60A5FA] bg-white/[0.06]' : 'text-[#9DA3AE] hover:text-white'
          )}
        >
          <Disc3 size={16} />
        </button>

        {/* Device Picker */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <button type="button" aria-label="Devices" className="p-2 rounded-lg text-[#9DA3AE] hover:text-white transition-colors">
              <Laptop size={15} />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={10} className="z-50 w-64 studio-glass rounded-xl p-3 shadow-2xl">
              <p className="text-xs font-semibold text-[#F3F4F6] mb-2">Connected Devices</p>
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
                        isActive ? 'bg-[#3B82F6]/20 text-[#93C5FD]' : 'hover:bg-white/[0.06] text-[#9DA3AE]'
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
        <Popover.Root>
          <Popover.Trigger asChild>
            <button type="button" aria-label="Volume" className="p-2 rounded-lg text-[#9DA3AE] hover:text-white transition-colors">
              {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={10} className="z-50 w-40 studio-glass rounded-xl p-3 shadow-2xl flex items-center gap-2">
              <button type="button" onClick={toggleMute} className="text-[#9DA3AE] hover:text-white">
                {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              <Slider.Root
                value={[muted ? 0 : Math.round(volume * 100)]}
                max={100}
                step={1}
                onValueChange={([v]) => setVolume(v / 100)}
                className="relative flex items-center select-none touch-none w-full h-4 cursor-pointer"
              >
                <Slider.Track className="bg-white/15 relative grow rounded-full h-1">
                  <Slider.Range className="absolute bg-[#3B82F6] rounded-full h-full" />
                </Slider.Track>
                <Slider.Thumb className="block w-3 h-3 bg-white rounded-full focus:outline-none" />
              </Slider.Root>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </footer>
  );
}
