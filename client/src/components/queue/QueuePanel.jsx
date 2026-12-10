import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as Slider from '@radix-ui/react-slider';
import gsap from 'gsap';
import {
  BookmarkPlus,
  GripVertical,
  History,
  ListPlus,
  Pause,
  Play,
  Repeat,
  Repeat1,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn.js';
import { formatDuration } from '../../lib/format.js';
import { usePlayerStore } from '../../store/playerStore.js';
import { useUIStore } from '../../store/uiStore.js';
import { useAuthStore } from '../../store/authStore.js';
import { Artwork } from '../common/Artwork.jsx';

function SortableQueueRow({ item, section, onPlay, onRemove, draggable = false }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.uid,
    disabled: !draggable,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-2 p-1.5 rounded-xl hover:bg-white/[0.05] transition-colors',
        isDragging && 'bg-[#1F2229] shadow-xl ring-1 ring-[#3B82F6]/40 z-20 opacity-95'
      )}
    >
      {draggable ? (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
          className="p-1 text-[#748091] hover:text-white cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical size={14} />
        </button>
      ) : (
        <span className="w-4 shrink-0" />
      )}

      <button type="button" onClick={onPlay} className="relative shrink-0 group/art">
        <Artwork cover={item.track?.cover} size="xs" />
        <span className="absolute inset-0 bg-black/55 rounded-lg opacity-0 group-hover/art:opacity-100 flex items-center justify-center transition-opacity">
          <Play size={13} fill="white" className="text-white ml-0.5" />
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[#F3F5F8] truncate">{item.track?.title}</p>
        <p className="text-[11px] text-[#748091] truncate">{item.track?.artistNames?.join(', ')}</p>
      </div>

      <span className="text-[11px] text-[#748091] tabular-nums hidden sm:inline">{formatDuration(item.track?.durationMs)}</span>

      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove from queue"
        className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#748091] hover:text-[#F43F5E] transition-opacity"
      >
        <X size={13} />
      </button>
    </div>
  );
}

export function QueueContent({ fullPage = false }) {
  const qc = useQueryClient();
  const glowRef = useRef(null);
  const current = usePlayerStore((s) => s.current);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const positionMs = usePlayerStore((s) => s.positionMs);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const audioLevel = usePlayerStore((s) => s.audioLevel);
  const context = usePlayerStore((s) => s.context);
  const manualQueue = usePlayerStore((s) => s.manualQueue);
  const contextQueue = usePlayerStore((s) => s.contextQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.prev);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const reorderManualQueue = usePlayerStore((s) => s.reorderManualQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const clearManualQueue = usePlayerStore((s) => s.clearManualQueue);
  const promoteToPlay = usePlayerStore((s) => s.promoteToPlay);
  const saveQueueAsPlaylist = usePlayerStore((s) => s.saveQueueAsPlaylist);
  const saveQueueSnapshot = usePlayerStore((s) => s.saveQueueSnapshot);

  const rightPanelTab = useUIStore((s) => s.rightPanelTab);
  const setRightPanelTab = useUIStore((s) => s.setRightPanelTab);
  const setRightPanelOpen = useUIStore((s) => s.setRightPanelOpen);
  const openModal = useUIStore((s) => s.openModal);
  const confirmQueueReplace = useAuthStore((s) => s.user?.preferences?.confirmQueueReplace !== false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // Subtle audio-reactive ambient glow on Now Playing tab
  useEffect(() => {
    if (!glowRef.current) return;
    gsap.to(glowRef.current, {
      opacity: isPlaying ? 0.16 + audioLevel * 0.1 : 0.08,
      scale: isPlaying ? 0.96 + audioLevel * 0.06 : 0.95,
      duration: 0.3,
      ease: 'sine.out',
    });
  }, [audioLevel, isPlaying]);

  function onDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = manualQueue.findIndex((i) => i.uid === active.id);
    const newIdx = manualQueue.findIndex((i) => i.uid === over.id);
    if (oldIdx !== -1 && newIdx !== -1) reorderManualQueue(oldIdx, newIdx);
  }

  async function handleSavePlaylist() {
    const pl = await saveQueueAsPlaylist();
    if (pl) qc.invalidateQueries({ queryKey: ['library'] });
  }

  const activeTab = fullPage ? 'queue' : rightPanelTab;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
        {!fullPage ? (
          <div className="flex items-center gap-1 bg-[#0D0E11] p-1 rounded-xl border border-white/[0.07]">
            {[
              ['queue', 'Queue'],
              ['nowPlaying', 'Now Playing'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRightPanelTab(k)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors',
                  activeTab === k ? 'bg-[#1F2229] text-white' : 'text-[#6B7280] hover:text-[#9DA3AE]'
                )}
              >
                {label}
                {k === 'queue' && manualQueue.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#1E293B] text-[#93C5FD] text-[10px] font-bold tabular-nums">
                    {manualQueue.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        ) : (
          <h1 className="text-xl font-bold text-white">Intelligent Queue</h1>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Save queue as playlist"
            onClick={handleSavePlaylist}
            className="p-1.5 rounded-lg text-[#9DA3AE] hover:text-[#60A5FA] hover:bg-white/[0.06]"
          >
            <ListPlus size={15} />
          </button>
          <button
            type="button"
            title="Save snapshot to Queue History"
            onClick={() => saveQueueSnapshot()}
            className="p-1.5 rounded-lg text-[#9DA3AE] hover:text-[#93C5FD] hover:bg-white/[0.06]"
          >
            <BookmarkPlus size={15} />
          </button>
          {!fullPage && (
            <button
              type="button"
              aria-label="Close panel"
              onClick={() => setRightPanelOpen(false)}
              className="p-1.5 rounded-lg text-[#6C7382] hover:text-white hover:bg-white/[0.06]"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {activeTab === 'nowPlaying' ? (
        <div className="flex-1 overflow-y-auto p-5 flex flex-col justify-between gap-5">
          {current?.track ? (
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9DA3AE]">Now Playing</span>
                  {isPlaying && (
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#93C5FD] bg-[#1E293B] px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6] animate-pulse" />
                      Playing
                    </span>
                  )}
                </div>

                {/* Full-width square artwork with subtle ambient tint */}
                <div className="relative">
                  <div
                    ref={glowRef}
                    className="absolute inset-4 rounded-3xl blur-3xl pointer-events-none"
                    style={{ background: current.track.cover?.from || '#3B82F6' }}
                  />
                  <Artwork cover={current.track.cover} size="full" playing={isPlaying} rounded="rounded-2xl" className="relative z-10 shadow-xl" />
                </div>

                {/* Prominent Track Title & Artist */}
                <div className="space-y-0.5 pt-1">
                  <h3 className="text-2xl font-extrabold text-white tracking-tight leading-tight truncate">{current.track.title}</h3>
                  <div className="flex items-center gap-1.5 text-sm text-[#A1ABB8] truncate">
                    {current.track.artistIds?.[0] ? (
                      <Link to={`/artist/${current.track.artistIds[0]}`} className="hover:text-white hover:underline truncate">
                        {current.track.artistNames?.join(', ')}
                      </Link>
                    ) : (
                      <span className="truncate">{current.track.artistNames?.join(', ')}</span>
                    )}
                    {current.track.albumTitle && (
                      <>
                        <span className="text-[#748091]">·</span>
                        <Link
                          to={current.track.albumId ? `/album/${current.track.albumId}` : '#'}
                          className="text-xs text-[#748091] hover:text-white hover:underline truncate"
                        >
                          {current.track.albumTitle}
                        </Link>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Progress Slider */}
                <div className="space-y-1.5 pt-1">
                  <Slider.Root
                    value={[Math.min(positionMs, current.track.durationMs || 180000)]}
                    max={current.track.durationMs || 180000}
                    step={500}
                    onValueChange={([v]) => seekTo(v)}
                    aria-label="Track progress"
                    className="relative flex items-center select-none touch-none w-full h-4 group cursor-pointer"
                  >
                    <Slider.Track className="bg-white/15 relative grow rounded-full h-[3px]">
                      <Slider.Range className="absolute bg-[#3B82F6] rounded-full h-full" />
                    </Slider.Track>
                    <Slider.Thumb className="block w-2.5 h-2.5 bg-white rounded-full shadow focus:outline-none" />
                  </Slider.Root>
                  <div className="flex items-center justify-between text-[11px] text-[#9DA3AE] tabular-nums">
                    <span>{formatDuration(positionMs)}</span>
                    <span>{formatDuration(current.track.durationMs || 180000)}</span>
                  </div>
                </div>

                {/* Centered Transport Controls */}
                <div className="flex items-center justify-center gap-5 pt-1">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    aria-label="Shuffle"
                    className={cn('p-1.5 rounded-full transition-colors', shuffle ? 'text-[#60A5FA]' : 'text-[#6B7280] hover:text-white')}
                  >
                    <Shuffle size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={prev}
                    aria-label="Previous track"
                    className="p-2 text-[#D1D5DB] hover:text-white transition-colors"
                  >
                    <SkipBack size={19} fill="currentColor" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-12 h-12 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white flex items-center justify-center transition-colors shadow-lg"
                  >
                    {isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" className="ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={next}
                    aria-label="Next track"
                    className="p-2 text-[#D1D5DB] hover:text-white transition-colors"
                  >
                    <SkipForward size={19} fill="currentColor" />
                  </button>
                  <button
                    type="button"
                    onClick={cycleRepeat}
                    aria-label="Repeat"
                    className={cn('p-1.5 rounded-full transition-colors', repeat !== 'off' ? 'text-[#60A5FA]' : 'text-[#6B7280] hover:text-white')}
                  >
                    {repeat === 'track' ? <Repeat1 size={15} /> : <Repeat size={15} />}
                  </button>
                </div>
              </div>

              {/* Quick Actions + Context */}
              <div className="space-y-3 pt-4 border-t border-white/[0.06]">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openModal('addToPlaylist', { trackIds: [current.track._id] })}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-[#F3F4F6]"
                  >
                    <ListPlus size={14} /> Add to Playlist
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('tagEditor', { target: 'library', ids: [current.track._id], currentTagIds: [] })}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#273549] text-xs font-semibold text-[#93C5FD]"
                  >
                    <Tag size={14} /> Tag Track
                  </button>
                </div>

                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">Session Context</p>
                    <p className="text-xs text-[#D1D5DB] truncate">{context?.name || 'Direct Playback'}</p>
                  </div>
                  <Link to="/history" className="shrink-0 inline-flex items-center gap-1 text-xs text-[#60A5FA] hover:underline">
                    <History size={12} /> History
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-[#748091] text-center py-12">Nothing playing right now.</p>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
          {/* Protection banner */}
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#1E293B]/70 border border-[#3B82F6]/25 text-[11px] text-[#93C5FD]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ShieldCheck size={13} />
              Queue Protection {confirmQueueReplace ? 'On' : 'Off'}
            </span>
            <Link to="/history" className="text-[#60A5FA] hover:underline">
              History
            </Link>
          </div>

          {/* 1. Now Playing */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] px-1">Now Playing</h3>
            {current?.track ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#3B82F6]/12 border border-[#3B82F6]/25">
                <Artwork cover={current.track.cover} size="sm" playing={isPlaying} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#93C5FD] truncate">{current.track.title}</p>
                  <p className="text-[11px] text-[#9DA3AE] truncate">{current.track.artistNames?.join(', ')}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#6B7280] px-1">Pick a song to begin.</p>
            )}
          </section>

          {/* 2. Up Next (Manual Queue — draggable) */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">Up Next (Manual)</h3>
                <span className="px-1.5 py-0.2 rounded-full bg-[#1E293B] text-[#93C5FD] text-[10px] font-bold tabular-nums">
                  {manualQueue.length}
                </span>
              </div>
              {manualQueue.length > 0 && (
                <button
                  type="button"
                  onClick={clearManualQueue}
                  className="inline-flex items-center gap-1 text-[11px] text-[#748091] hover:text-[#FDA4AF]"
                >
                  <Trash2 size={11} /> Clear
                </button>
              )}
            </div>

            {manualQueue.length > 0 ? (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={manualQueue.map((i) => i.uid)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-0.5">
                    {manualQueue.map((item) => (
                      <SortableQueueRow
                        key={item.uid}
                        item={item}
                        section="manual"
                        draggable
                        onPlay={() => promoteToPlay('manual', item.uid)}
                        onRemove={() => removeFromQueue('manual', item.uid)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            ) : (
              <p className="text-xs text-[#748091] px-2 py-3 rounded-xl bg-white/[0.02] border border-dashed border-white/[0.06]">
                Songs you add with “Play Next” or “Add to Queue” appear here and stay protected.
              </p>
            )}
          </section>

          {/* 3. Next From Context */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#748091] px-1 truncate">
              Next From: {context?.name || 'Autoplay'}
            </h3>
            {contextQueue.length > 0 ? (
              <div className="space-y-0.5">
                {contextQueue.slice(0, 40).map((item) => (
                  <SortableQueueRow
                    key={item.uid}
                    item={item}
                    section="context"
                    onPlay={() => promoteToPlay('context', item.uid)}
                    onRemove={() => removeFromQueue('context', item.uid)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#748091] px-1">End of context queue.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export function QueuePanel() {
  return (
    <aside className="hidden lg:flex flex-col w-[320px] xl:w-[340px] shrink-0 studio-panel overflow-hidden">
      <QueueContent />
    </aside>
  );
}
