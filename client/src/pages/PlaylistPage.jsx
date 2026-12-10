import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Popover from '@radix-ui/react-popover';
import { CopyCheck, Play, Search, Shuffle, Sparkles, Trash2, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { formatTotalDuration } from '../lib/format.js';
import { usePlayerStore } from '../store/playerStore.js';
import { Artwork } from '../components/common/Artwork.jsx';
import { showUndoToast } from '../components/common/UndoToast.jsx';
import { TrackTable } from '../components/playlist/TrackTable.jsx';
import { DuplicateResolverModal } from '../components/playlist/DuplicateResolverModal.jsx';

export function PlaylistPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const playContext = usePlayerStore((s) => s.playContext);

  const [filterQ, setFilterQ] = useState('');
  const [dupOpen, setDupOpen] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [localItems, setLocalItems] = useState(null);

  const { data: plRes, isLoading } = useQuery({
    queryKey: ['playlist', id, 'meta'],
    queryFn: async () => (await api.get(`/playlists/${id}`)).data,
  });

  const { data: itemsRes } = useQuery({
    queryKey: ['playlist', id, 'items'],
    queryFn: async () => (await api.get(`/playlists/${id}/items`)).data,
  });

  useEffect(() => {
    setLocalItems(null);
  }, [itemsRes]);

  // Live collaborative updates via Socket.io
  useEffect(() => {
    const sock = getSocket();
    if (!sock) return undefined;
    const onChanged = ({ playlistId }) => {
      if (String(playlistId) === String(id)) {
        qc.invalidateQueries({ queryKey: ['playlist', id] });
      }
    };
    sock.on('playlist:changed', onChanged);
    return () => sock.off('playlist:changed', onChanged);
  }, [id, qc]);

  const playlist = plRes?.playlist;
  const isOwner = plRes?.isOwner;
  const canWrite = plRes?.canWrite;
  const rawItems = localItems || itemsRes?.items || [];

  const visibleItems = useMemo(() => {
    if (!filterQ.trim()) return rawItems;
    const q = filterQ.toLowerCase();
    return rawItems.filter((it) => {
      const t = it.track;
      return (
        t?.title?.toLowerCase().includes(q) ||
        t?.artistNames?.join(' ').toLowerCase().includes(q) ||
        t?.albumTitle?.toLowerCase().includes(q)
      );
    });
  }, [rawItems, filterQ]);

  const visibleTracks = useMemo(() => visibleItems.map((it) => it.track), [visibleItems]);

  async function inviteCollaborator(e) {
    e.preventDefault();
    if (!inviteUsername.trim()) return;
    try {
      await api.post(`/playlists/${id}/collaborators`, { username: inviteUsername.trim() });
      setInviteUsername('');
      qc.invalidateQueries({ queryKey: ['playlist', id] });
      qc.invalidateQueries({ queryKey: ['library'] });
      toast.success('Collaborator invited');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not invite user');
    }
  }

  async function deletePlaylist() {
    try {
      const { data } = await api.delete(`/playlists/${id}`);
      qc.invalidateQueries({ queryKey: ['library'] });
      showUndoToast({ actionId: data.actionId, summary: data.summary, queryClient: qc });
      nav('/');
    } catch {
      toast.error('Could not delete playlist');
    }
  }

  if (isLoading || !playlist) {
    return <p className="text-sm text-[#748091] py-12 text-center">Loading playlist...</p>;
  }

  const fromColor = playlist.cover?.from || '#1ED760';

  return (
    <div className="space-y-6 pb-8">
      {/* Dynamic Hero */}
      <div
        className="relative overflow-hidden rounded-2xl p-6 md:p-8 border border-white/[0.08]"
        style={{
          background: `linear-gradient(135deg, ${fromColor}33 0%, #151922 55%, #12151B 100%)`,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-end gap-6">
          <Artwork cover={playlist.cover} size="lg" rounded="rounded-2xl" className="shadow-2xl" />
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#D1D8E3]">
                {playlist.type === 'smart' ? 'Smart Playlist' : playlist.isCollaborative ? 'Collaborative Playlist' : 'Playlist'}
              </span>
              {playlist.type === 'smart' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B7CF6]/25 text-[#DDD6FE] text-[10px] font-semibold">
                  <Sparkles size={10} /> Auto-Rules
                </span>
              )}
              {playlist.isCollaborative && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#38BDF8]/20 text-[#7DD3FC] text-[10px] font-semibold">
                  <Users size={10} /> Voting Enabled
                </span>
              )}
            </div>

            <h1 className="text-3xl md:text-4xl font-extrabold text-white truncate">{playlist.name}</h1>
            {playlist.description && <p className="text-xs md:text-sm text-[#A1ABB8] max-w-2xl">{playlist.description}</p>}

            <p className="text-xs text-[#748091]">
              By <span className="text-[#F3F5F8] font-medium">{playlist.ownerName}</span> · {rawItems.length} songs ·{' '}
              {formatTotalDuration(playlist.totalDurationMs)}
              {playlist.collaborators?.length > 0 && ` · +${playlist.collaborators.map((c) => c.username).join(', ')}`}
            </p>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={!visibleTracks.length}
                onClick={() => playContext(visibleTracks, 0, { type: 'playlist', id: playlist._id, name: playlist.name })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ED760] hover:bg-[#2EE570] text-[#07140C] font-bold text-xs disabled:opacity-40"
              >
                <Play size={15} fill="currentColor" /> Play
              </button>
              <button
                type="button"
                disabled={!visibleTracks.length}
                onClick={() => {
                  const shuf = [...visibleTracks].sort(() => Math.random() - 0.5);
                  playContext(shuf, 0, { type: 'playlist', id: playlist._id, name: `${playlist.name} (Shuffled)` });
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-xs disabled:opacity-40"
              >
                <Shuffle size={14} /> Shuffle
              </button>

              {playlist.type !== 'smart' && canWrite && (
                <button
                  type="button"
                  onClick={() => setDupOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/30 text-[#FCD34D] font-semibold text-xs"
                >
                  <CopyCheck size={14} /> Check Duplicates
                </button>
              )}

              {playlist.type === 'smart' && isOwner && (
                <Link
                  to={`/smart-playlist/${playlist._id}/edit`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#8B7CF6]/20 hover:bg-[#8B7CF6]/30 border border-[#8B7CF6]/35 text-[#DDD6FE] font-semibold text-xs"
                >
                  <Sparkles size={14} /> Edit Smart Rules
                </Link>
              )}

              {isOwner && playlist.type !== 'smart' && (
                <Popover.Root>
                  <Popover.Trigger asChild>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#F3F5F8] font-semibold text-xs"
                    >
                      <UserPlus size={14} /> Invite
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content align="start" sideOffset={8} className="z-50 w-72 studio-glass rounded-xl p-3.5 shadow-2xl">
                      <p className="text-xs font-semibold text-white mb-2">Invite Collaborator (try “maya”)</p>
                      <form onSubmit={inviteCollaborator} className="flex gap-2">
                        <input
                          value={inviteUsername}
                          onChange={(e) => setInviteUsername(e.target.value)}
                          placeholder="Username"
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#0A0C0F] border border-white/10 text-xs text-white focus:outline-none"
                        />
                        <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#1ED760] text-[#07140C] text-xs font-bold">
                          Add
                        </button>
                      </form>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              )}

              {isOwner && (
                <button
                  type="button"
                  onClick={deletePlaylist}
                  aria-label="Delete playlist"
                  className="p-2.5 rounded-full bg-white/[0.05] hover:bg-[#F43F5E]/20 text-[#A1ABB8] hover:text-[#FDA4AF] transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* In-playlist filter */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#748091]" />
          <input
            value={filterQ}
            onChange={(e) => setFilterQ(e.target.value)}
            placeholder="Filter inside playlist..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0A0C0F] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#1ED760]/60"
          />
        </div>
        {canWrite && !filterQ && (
          <p className="hidden sm:block text-[11px] text-[#748091]">Tip: Drag the grip handle to reorder, or select checkboxes for bulk actions.</p>
        )}
      </div>

      <TrackTable
        rows={visibleItems}
        contextMeta={{ type: 'playlist', id: playlist._id, name: playlist.name }}
        playlistId={playlist.type === 'smart' ? null : playlist._id}
        canEdit={Boolean(canWrite)}
        canReorder={Boolean(canWrite && !filterQ)}
        isCollaborative={Boolean(playlist.isCollaborative)}
        onReorderLocal={(reordered) => setLocalItems(reordered)}
      />

      <DuplicateResolverModal open={dupOpen} onOpenChange={setDupOpen} playlistId={playlist._id} />
    </div>
  );
}
