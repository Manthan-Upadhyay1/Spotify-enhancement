import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  CheckSquare,
  ChevronDown,
  Copy,
  FolderInput,
  GripVertical,
  Heart,
  ListEnd,
  ListPlus,
  MoreHorizontal,
  Play,
  Square,
  Tag,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';
import { formatDuration } from '../../lib/format.js';
import { usePlayerStore } from '../../store/playerStore.js';
import { useUIStore } from '../../store/uiStore.js';
import { useLibrary } from '../../hooks/useLibrary.js';
import { Artwork } from '../common/Artwork.jsx';
import { showUndoToast } from '../common/UndoToast.jsx';

function TrackRow({
  row,
  index,
  selected,
  onToggleSelect,
  onPlay,
  isCurrent,
  isPlaying,
  canReorder,
  isCollaborative,
  playlistId,
  tagMap,
  onLikeToggle,
  onRemoveItem,
  onVote,
}) {
  const track = row.track || row;
  const rowId = row._id || track._id;
  const openModal = useUIStore((s) => s.openModal);
  const triggerFlyToQueue = useUIStore((s) => s.triggerFlyToQueue);
  const playNext = usePlayerStore((s) => s.playNext);
  const addToQueue = usePlayerStore((s) => s.addToQueue);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: rowId,
    disabled: !canReorder,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const tagIds = (playlistId ? row.tagIds : track.libraryTagIds) || [];
  const tags = tagIds.map((id) => tagMap.get(String(id))).filter(Boolean);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group grid items-center gap-3 px-3 py-2 rounded-xl border border-transparent transition-colors',
        isCollaborative
          ? 'grid-cols-[24px_28px_minmax(0,1.8fr)_minmax(0,1fr)_90px_84px_64px_36px]'
          : 'grid-cols-[24px_28px_minmax(0,2fr)_minmax(0,1.1fr)_96px_64px_36px]',
        selected ? 'bg-[#8B7CF6]/12 border-[#8B7CF6]/30' : 'hover:bg-white/[0.04]',
        isCurrent && 'bg-[#1ED760]/[0.08]',
        isDragging && 'bg-[#212733] shadow-2xl ring-1 ring-[#1ED760]/40 z-20'
      )}
    >
      {/* Checkbox */}
      <button
        type="button"
        onClick={(e) => onToggleSelect(rowId, index, e.shiftKey)}
        aria-label="Select track"
        className={cn(
          'flex items-center justify-center transition-opacity',
          selected ? 'text-[#A78BFA] opacity-100' : 'text-[#748091] opacity-40 group-hover:opacity-100 hover:text-white'
        )}
      >
        {selected ? <CheckSquare size={16} /> : <Square size={16} />}
      </button>

      {/* Drag handle or index / play */}
      <div className="flex items-center justify-center">
        {canReorder ? (
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="hidden group-hover:flex p-1 text-[#748091] hover:text-white cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={15} />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onPlay}
          className={cn(
            'text-xs tabular-nums',
            canReorder && 'group-hover:hidden',
            isCurrent ? 'text-[#1ED760] font-bold' : 'text-[#748091]'
          )}
        >
          <span className="group-hover:hidden">{index + 1}</span>
          <Play size={14} fill="currentColor" className="hidden group-hover:inline text-white" />
        </button>
      </div>

      {/* Title + Artist + Tags */}
      <div className="flex items-center gap-3 min-w-0">
        <button type="button" onClick={onPlay} className="shrink-0">
          <Artwork cover={track.cover} size="sm" playing={isCurrent && isPlaying} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onPlay}
              className={cn('text-sm font-medium truncate hover:underline text-left', isCurrent ? 'text-[#1ED760]' : 'text-[#F3F5F8]')}
            >
              {track.title}
            </button>
            {track.versionLabel && track.versionLabel !== 'Album Version' && (
              <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#A1ABB8]">
                {track.versionLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#A1ABB8] truncate">
            {track.artistIds?.[0] ? (
              <Link to={`/artist/${track.artistIds[0]}`} className="hover:text-white hover:underline truncate">
                {track.artistNames?.join(', ')}
              </Link>
            ) : (
              <span className="truncate">{track.artistNames?.join(', ')}</span>
            )}
            {tags.slice(0, 2).map((tg) => (
              <span
                key={tg._id}
                className="hidden sm:inline-flex items-center px-1.5 py-0.2 rounded-full text-[10px] font-medium border border-white/10"
                style={{ color: tg.color }}
              >
                #{tg.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Album */}
      <div className="hidden md:block min-w-0">
        {track.albumId ? (
          <Link to={`/album/${track.albumId}`} className="text-xs text-[#A1ABB8] hover:text-white hover:underline truncate block">
            {track.albumTitle}
          </Link>
        ) : (
          <span className="text-xs text-[#748091] truncate block">{track.albumTitle}</span>
        )}
      </div>

      {/* BPM / Audio features */}
      <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#748091] tabular-nums">
        {track.audioFeatures?.bpm && <span>{track.audioFeatures.bpm} BPM</span>}
      </div>

      {/* Collaborative Voting */}
      {isCollaborative && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onVote(row._id, row.myVote === 1 ? 0 : 1)}
            className={cn('p-1 rounded hover:bg-white/10', row.myVote === 1 ? 'text-[#1ED760]' : 'text-[#748091]')}
          >
            <ThumbsUp size={13} />
          </button>
          <span className="text-xs tabular-nums w-5 text-center text-[#D1D8E3]">{row.voteScore ?? 0}</span>
          <button
            type="button"
            onClick={() => onVote(row._id, row.myVote === -1 ? 0 : -1)}
            className={cn('p-1 rounded hover:bg-white/10', row.myVote === -1 ? 'text-[#F43F5E]' : 'text-[#748091]')}
          >
            <ThumbsDown size={13} />
          </button>
        </div>
      )}

      {/* Like + Duration */}
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => onLikeToggle(track)}
          className={cn('p-1 rounded transition-opacity', track.liked ? 'text-[#1ED760] opacity-100' : 'text-[#748091] opacity-0 group-hover:opacity-100 hover:text-white')}
        >
          <Heart size={14} fill={track.liked ? 'currentColor' : 'none'} />
        </button>
        <span className="text-xs text-[#748091] tabular-nums">{formatDuration(track.durationMs)}</span>
      </div>

      {/* Row overflow menu */}
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Track actions"
            className="p-1 rounded-lg text-[#748091] hover:text-white hover:bg-white/10 opacity-60 group-hover:opacity-100"
          >
            <MoreHorizontal size={15} />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" className="z-50 min-w-48 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
            <DropdownMenu.Item
              onSelect={(e) => {
                playNext(track);
                triggerFlyToQueue(e.currentTarget?.getBoundingClientRect?.());
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
            >
              <Play size={13} className="text-[#38BDF8]" /> Play Next
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onSelect={(e) => {
                addToQueue(track);
                triggerFlyToQueue(e.currentTarget?.getBoundingClientRect?.());
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
            >
              <ListEnd size={13} className="text-[#38BDF8]" /> Add to Up Next
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onSelect={() => openModal('addToPlaylist', { trackIds: [track._id] })}
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
            >
              <ListPlus size={13} className="text-[#1ED760]" /> Add to Playlist
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onSelect={() =>
                openModal('tagEditor', {
                  target: playlistId ? 'playlistItem' : 'library',
                  ids: [playlistId ? row._id : track._id],
                  currentTagIds: tagIds,
                })
              }
              className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
            >
              <Tag size={13} className="text-[#8B7CF6]" /> Edit Tags
            </DropdownMenu.Item>
            {onRemoveItem && (
              <DropdownMenu.Item
                onSelect={() => onRemoveItem(row)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#F43F5E]/20 text-[#FDA4AF] cursor-pointer outline-none"
              >
                <Trash2 size={13} /> Remove from Playlist
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}

/**
 * Reusable TrackTable supporting:
 * - Multi-select (checkbox + Shift+Click range)
 * - GSAP-animated floating BulkActionToolbar (Move, Copy, Tag, Queue, Remove + Undo)
 * - Drag-and-drop reorder using dnd-kit + fractional indexing
 * - Collaborative upvote / downvote
 */
export function TrackTable({
  rows = [],
  contextMeta,
  playlistId = null,
  canEdit = false,
  canReorder = false,
  isCollaborative = false,
  onReorderLocal,
  onUnlikeBulk,
}) {
  const qc = useQueryClient();
  const { data: lib } = useLibrary();
  const currentId = usePlayerStore((s) => s.current?.track?._id);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playContext = usePlayerStore((s) => s.playContext);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const openModal = useUIStore((s) => s.openModal);

  const [selected, setSelected] = useState(new Set());
  const lastClickedIdx = useRef(null);
  const toolbarRef = useRef(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const tagMap = useMemo(() => new Map((lib?.tags || []).map((t) => [String(t._id), t])), [lib?.tags]);
  const editablePlaylists = useMemo(
    () => (lib?.playlists || []).filter((p) => p.type !== 'smart' && String(p._id) !== String(playlistId)),
    [lib?.playlists, playlistId]
  );

  useGSAP(
    () => {
      if (selected.size > 0 && toolbarRef.current) {
        gsap.fromTo(toolbarRef.current, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: 'power3.out' });
      }
    },
    { dependencies: [selected.size > 0] }
  );

  function toggleSelect(id, idx, shiftKey) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (shiftKey && lastClickedIdx.current !== null) {
        const [a, b] = [Math.min(lastClickedIdx.current, idx), Math.max(lastClickedIdx.current, idx)];
        for (let i = a; i <= b; i += 1) {
          const r = rows[i];
          if (r) next.add(String(r._id || r.track?._id));
        }
      } else {
        if (next.has(String(id))) next.delete(String(id));
        else next.add(String(id));
      }
      lastClickedIdx.current = idx;
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === rows.length) setSelected(new Set());
    else setSelected(new Set(rows.map((r) => String(r._id || r.track?._id))));
  }

  const selectedRows = useMemo(() => rows.filter((r) => selected.has(String(r._id || r.track?._id))), [rows, selected]);
  const selectedTrackIds = useMemo(() => selectedRows.map((r) => String(r.track?._id || r._id)), [selectedRows]);

  async function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id || !playlistId) return;
    const oldIdx = rows.findIndex((r) => String(r._id) === String(active.id));
    const newIdx = rows.findIndex((r) => String(r._id) === String(over.id));
    if (oldIdx === -1 || newIdx === -1) return;

    const reordered = [...rows];
    const [moved] = reordered.splice(oldIdx, 1);
    reordered.splice(newIdx, 0, moved);

    const prevPosition = reordered[newIdx - 1]?.position ?? null;
    const nextPosition = reordered[newIdx + 1]?.position ?? null;
    onReorderLocal?.(reordered);

    try {
      const { data } = await api.patch(`/playlists/${playlistId}/items/reorder`, {
        itemId: moved._id,
        prevPosition,
        nextPosition,
      });
      // Update local item's position cleanly
      moved.position = data.position;
      qc.invalidateQueries({ queryKey: ['playlist', playlistId] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not reorder');
      qc.invalidateQueries({ queryKey: ['playlist', playlistId] });
    }
  }

  async function handleLikeToggle(track) {
    try {
      if (track.liked) {
        const { data } = await api.delete('/library/tracks', { data: { trackIds: [track._id] } });
        showUndoToast({ actionId: data.actionId, summary: data.summary, queryClient: qc });
      } else {
        await api.put('/library/tracks', { trackIds: [track._id] });
        toast.success(`Liked “${track.title}”`);
      }
      qc.invalidateQueries();
    } catch {
      toast.error('Action failed');
    }
  }

  async function handleBulk(op, targetPlaylistId) {
    if (!selectedRows.length) return;
    if (playlistId && canEdit) {
      try {
        const { data } = await api.post(`/playlists/${playlistId}/items/bulk`, {
          op,
          itemIds: selectedRows.map((r) => r._id),
          targetPlaylistId,
        });
        setSelected(new Set());
        qc.invalidateQueries();
        showUndoToast({ actionId: data.actionId, summary: data.summary, queryClient: qc });
      } catch (err) {
        toast.error(err.response?.data?.error || 'Bulk operation failed');
      }
    } else if (op === 'remove' && onUnlikeBulk) {
      await onUnlikeBulk(selectedTrackIds);
      setSelected(new Set());
    }
  }

  async function handleRemoveSingle(row) {
    if (!playlistId) return;
    try {
      const { data } = await api.post(`/playlists/${playlistId}/items/bulk`, {
        op: 'remove',
        itemIds: [row._id],
      });
      qc.invalidateQueries();
      showUndoToast({ actionId: data.actionId, summary: data.summary, queryClient: qc });
    } catch {
      toast.error('Could not remove track');
    }
  }

  async function handleVote(itemId, value) {
    try {
      await api.post(`/playlists/${playlistId}/items/${itemId}/vote`, { value });
      qc.invalidateQueries({ queryKey: ['playlist', playlistId] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Vote failed');
    }
  }

  const allTracks = useMemo(() => rows.map((r) => r.track || r), [rows]);

  return (
    <div className="relative">
      {/* Table Header */}
      <div
        className={cn(
          'grid items-center gap-3 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#748091] border-b border-white/[0.06] mb-1',
          isCollaborative
            ? 'grid-cols-[24px_28px_minmax(0,1.8fr)_minmax(0,1fr)_90px_84px_64px_36px]'
            : 'grid-cols-[24px_28px_minmax(0,2fr)_minmax(0,1.1fr)_96px_64px_36px]'
        )}
      >
        <button type="button" onClick={toggleAll} className="flex items-center justify-center hover:text-white">
          {rows.length > 0 && selected.size === rows.length ? <CheckSquare size={15} className="text-[#A78BFA]" /> : <Square size={15} />}
        </button>
        <span className="text-center">#</span>
        <span>Title</span>
        <span className="hidden md:block">Album</span>
        <span className="hidden sm:block">Tempo</span>
        {isCollaborative && <span>Votes</span>}
        <span className="text-right">Time</span>
        <span />
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={rows.map((r) => String(r._id || r.track?._id))} strategy={verticalListSortingStrategy}>
          <div className="space-y-0.5">
            {rows.map((row, idx) => {
              const track = row.track || row;
              const rowId = String(row._id || track._id);
              return (
                <TrackRow
                  key={rowId}
                  row={row}
                  index={idx}
                  selected={selected.has(rowId)}
                  onToggleSelect={toggleSelect}
                  onPlay={() => playContext(allTracks, idx, contextMeta)}
                  isCurrent={String(currentId) === String(track._id)}
                  isPlaying={isPlaying}
                  canReorder={canReorder}
                  isCollaborative={isCollaborative}
                  playlistId={playlistId}
                  tagMap={tagMap}
                  onLikeToggle={handleLikeToggle}
                  onRemoveItem={canEdit && playlistId ? handleRemoveSingle : null}
                  onVote={handleVote}
                />
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      {!rows.length && <p className="text-sm text-[#748091] text-center py-12">No tracks to display.</p>}

      {/* Floating GSAP Bulk Action Toolbar */}
      {selected.size > 0 && (
        <div
          ref={toolbarRef}
          className="sticky bottom-3 mt-4 mx-auto max-w-2xl studio-glass rounded-2xl px-4 py-2.5 shadow-2xl border border-[#8B7CF6]/40 flex flex-wrap items-center justify-between gap-2 z-30"
        >
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-[#8B7CF6]/25 text-[#DDD6FE] text-xs font-bold tabular-nums">
              {selected.size} selected
            </span>
            <button type="button" onClick={() => setSelected(new Set())} className="text-xs text-[#A1ABB8] hover:text-white">
              <X size={14} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                addToQueue(selectedRows.map((r) => r.track || r));
                setSelected(new Set());
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F5F8]"
            >
              <ListEnd size={13} className="text-[#38BDF8]" /> Queue
            </button>

            <button
              type="button"
              onClick={() =>
                openModal('tagEditor', {
                  target: playlistId ? 'playlistItem' : 'library',
                  ids: playlistId ? selectedRows.map((r) => r._id) : selectedTrackIds,
                  currentTagIds: [],
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F5F8]"
            >
              <Tag size={13} className="text-[#8B7CF6]" /> Tag
            </button>

            {playlistId && canEdit ? (
              <>
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F5F8]"
                    >
                      <FolderInput size={13} className="text-[#1ED760]" /> Move to <ChevronDown size={12} />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
                      {editablePlaylists.map((p) => (
                        <DropdownMenu.Item
                          key={p._id}
                          onSelect={() => handleBulk('move', p._id)}
                          className="px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none truncate"
                        >
                          {p.name}
                        </DropdownMenu.Item>
                      ))}
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>

                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F5F8]"
                    >
                      <Copy size={13} /> Copy to <ChevronDown size={12} />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
                      {editablePlaylists.map((p) => (
                        <DropdownMenu.Item
                          key={p._id}
                          onSelect={() => handleBulk('copy', p._id)}
                          className="px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none truncate"
                        >
                          {p.name}
                        </DropdownMenu.Item>
                      ))}
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>

                <button
                  type="button"
                  onClick={() => handleBulk('remove')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F43F5E]/20 hover:bg-[#F43F5E]/35 text-xs font-semibold text-[#FDA4AF]"
                >
                  <Trash2 size={13} /> Remove
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openModal('addToPlaylist', { trackIds: selectedTrackIds })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1ED760]/20 hover:bg-[#1ED760]/30 text-xs font-semibold text-[#1ED760]"
                >
                  <ListPlus size={13} /> Add to Playlist
                </button>
                {onUnlikeBulk && (
                  <button
                    type="button"
                    onClick={() => handleBulk('remove')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F43F5E]/20 hover:bg-[#F43F5E]/35 text-xs font-semibold text-[#FDA4AF]"
                  >
                    <Trash2 size={13} /> Unlike
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
