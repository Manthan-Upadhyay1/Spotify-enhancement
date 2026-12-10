import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Play, Shuffle, Sparkles, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { cn } from '../lib/cn.js';
import { useLibrary } from '../hooks/useLibrary.js';
import { usePlayerStore } from '../store/playerStore.js';
import { useUIStore } from '../store/uiStore.js';
import { Artwork } from '../components/common/Artwork.jsx';
import { showUndoToast } from '../components/common/UndoToast.jsx';
import { TrackTable } from '../components/playlist/TrackTable.jsx';

export function LibraryPage() {
  const qc = useQueryClient();
  const { data: lib } = useLibrary();
  const playContext = usePlayerStore((s) => s.playContext);
  const openModal = useUIStore((s) => s.openModal);

  const [tab, setTab] = useState('liked'); // 'liked' | 'playlists' | 'albums' | 'artists'
  const [tagFilter, setTagFilter] = useState('');

  const { data: likedData, isLoading } = useQuery({
    queryKey: ['liked', tagFilter],
    queryFn: async () => (await api.get(`/library/liked${tagFilter ? `?tag=${tagFilter}` : ''}`)).data,
  });

  const tracks = likedData?.tracks || [];

  async function handleUnlikeBulk(trackIds) {
    try {
      const { data } = await api.delete('/library/tracks', { data: { trackIds } });
      qc.invalidateQueries();
      showUndoToast({ actionId: data.actionId, summary: data.summary, queryClient: qc });
    } catch {
      toast.error('Could not unlike tracks');
    }
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl p-6 md:p-8 bg-gradient-to-br from-[#1ED760]/25 via-[#181C24] to-[#12151B] border border-white/[0.08]">
        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
          <div className="w-28 h-28 md:w-36 md:h-36 rounded-2xl bg-gradient-to-br from-[#1ED760] to-[#0E5A2C] flex items-center justify-center shadow-2xl shrink-0">
            <Heart size={52} fill="white" className="text-white" />
          </div>
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#1ED760]">Smart Library</span>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white">Liked Songs &amp; Collection</h1>
            <p className="text-xs md:text-sm text-[#A1ABB8]">
              {tracks.length} songs · Filter by #tags, multi-select to move into playlists, or build a Smart Rule.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={!tracks.length}
                onClick={() => playContext(tracks, 0, { type: 'liked', name: 'Liked Songs' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ED760] hover:bg-[#2EE570] text-[#07140C] font-bold text-xs disabled:opacity-40"
              >
                <Play size={15} fill="currentColor" /> Play All
              </button>
              <button
                type="button"
                disabled={!tracks.length}
                onClick={() => {
                  const shuffled = [...tracks].sort(() => Math.random() - 0.5);
                  playContext(shuffled, 0, { type: 'liked', name: 'Liked Songs (Shuffled)' });
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-xs disabled:opacity-40"
              >
                <Shuffle size={14} /> Shuffle
              </button>
              <button
                type="button"
                onClick={() => openModal('manageTags', true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#8B7CF6]/20 hover:bg-[#8B7CF6]/30 text-[#DDD6FE] font-semibold text-xs border border-[#8B7CF6]/35"
              >
                <Tag size={14} /> Manage Tags
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
        <div className="flex gap-1.5">
          {[
            ['liked', `Liked Songs (${lib?.likedCount ?? tracks.length})`],
            ['playlists', `Playlists (${lib?.playlists?.length ?? 0})`],
            ['albums', `Albums (${lib?.albums?.length ?? 0})`],
            ['artists', `Artists (${lib?.artists?.length ?? 0})`],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors',
                tab === k ? 'bg-[#F3F5F8] text-[#0A0C0F]' : 'bg-white/[0.04] text-[#A1ABB8] hover:text-white'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tag filter pills when on Liked tab */}
        {tab === 'liked' && lib?.tags?.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTagFilter('')}
              className={cn(
                'px-2.5 py-1 rounded-full text-[11px] font-medium border',
                !tagFilter ? 'bg-[#8B7CF6]/25 border-[#8B7CF6] text-white' : 'border-white/10 text-[#A1ABB8]'
              )}
            >
              All Tags
            </button>
            {lib.tags.map((tg) => (
              <button
                key={tg._id}
                type="button"
                onClick={() => setTagFilter((cur) => (cur === String(tg._id) ? '' : String(tg._id)))}
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors',
                  tagFilter === String(tg._id) ? 'bg-[#8B7CF6]/25 border-[#8B7CF6] text-white' : 'border-white/10 text-[#A1ABB8] hover:text-white'
                )}
              >
                #{tg.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'liked' && (
        isLoading ? (
          <p className="text-sm text-[#748091] py-8">Loading your library...</p>
        ) : (
          <TrackTable
            rows={tracks}
            contextMeta={{ type: 'liked', name: 'Liked Songs' }}
            onUnlikeBulk={handleUnlikeBulk}
          />
        )
      )}

      {tab === 'playlists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {(lib?.playlists || []).map((pl) => (
            <Link
              key={pl._id}
              to={`/playlist/${pl._id}`}
              className="p-3.5 rounded-2xl bg-[#181C24]/70 hover:bg-[#212733] border border-white/[0.05] space-y-2.5"
            >
              <div className="relative">
                <Artwork cover={pl.cover} size="full" rounded="rounded-xl" />
                {pl.type === 'smart' && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 text-[10px] font-semibold text-[#C4B5FD]">
                    <Sparkles size={10} /> Smart
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-white truncate">{pl.name}</p>
              <p className="text-xs text-[#748091]">{pl.trackCount || 0} songs</p>
            </Link>
          ))}
        </div>
      )}

      {tab === 'albums' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {(lib?.albums || []).map((al) => (
            <Link
              key={al._id}
              to={`/album/${al._id}`}
              className="p-3.5 rounded-2xl bg-[#181C24]/70 hover:bg-[#212733] border border-white/[0.05] space-y-2.5"
            >
              <Artwork cover={al.cover} size="full" rounded="rounded-xl" />
              <p className="text-sm font-semibold text-white truncate">{al.title}</p>
              <p className="text-xs text-[#A1ABB8] truncate">{al.artistName}</p>
            </Link>
          ))}
        </div>
      )}

      {tab === 'artists' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {(lib?.artists || []).map((ar) => (
            <Link
              key={ar._id}
              to={`/artist/${ar._id}`}
              className="p-3.5 rounded-2xl bg-[#181C24]/70 hover:bg-[#212733] border border-white/[0.05] text-center space-y-2.5"
            >
              <Artwork cover={ar.cover} size="full" rounded="rounded-full" />
              <p className="text-sm font-semibold text-white truncate">{ar.name}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
