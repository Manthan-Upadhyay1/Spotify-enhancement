import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Play, UserCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { formatNumber } from '../lib/format.js';
import { usePlayerStore } from '../store/playerStore.js';
import { Artwork } from '../components/common/Artwork.jsx';
import { TrackTable } from '../components/playlist/TrackTable.jsx';

export function ArtistPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const playContext = usePlayerStore((s) => s.playContext);

  const { data, isLoading } = useQuery({
    queryKey: ['artist', id],
    queryFn: async () => (await api.get(`/catalog/artists/${id}`)).data,
  });

  const { data: savedRes } = useQuery({
    queryKey: ['saved', 'artist', id],
    queryFn: async () => (await api.get(`/library/saved/artist/${id}`)).data,
  });

  async function toggleFollow() {
    if (savedRes?.saved) {
      await api.delete(`/library/artist/${id}`);
      toast.success('Unfollowed artist');
    } else {
      await api.put(`/library/artist/${id}`);
      toast.success('Following artist');
    }
    qc.invalidateQueries({ queryKey: ['saved', 'artist', id] });
    qc.invalidateQueries({ queryKey: ['library'] });
  }

  if (isLoading || !data?.artist) return <p className="text-sm text-[#748091] py-12 text-center">Loading artist...</p>;
  const { artist, topTracks, albums } = data;

  return (
    <div className="space-y-8 pb-8">
      <div
        className="rounded-2xl p-6 md:p-8 border border-white/[0.08]"
        style={{ background: `linear-gradient(135deg, ${artist.cover?.from || '#8B7CF6'}38 0%, #12151B 75%)` }}
      >
        <div className="flex flex-col sm:flex-row sm:items-end gap-6">
          <Artwork cover={artist.cover} size="lg" rounded="rounded-full" className="shadow-2xl" />
          <div className="space-y-2">
            {artist.verified && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#38BDF8]">
                <BadgeCheck size={15} /> Verified Artist
              </span>
            )}
            <h1 className="text-3xl md:text-5xl font-extrabold text-white">{artist.name}</h1>
            <p className="text-xs md:text-sm text-[#A1ABB8]">
              {formatNumber(artist.monthlyListeners)} monthly listeners · {artist.genres?.join(' · ')}
            </p>
            {artist.bio && <p className="text-xs text-[#748091] max-w-xl">{artist.bio}</p>}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                disabled={!topTracks.length}
                onClick={() => playContext(topTracks, 0, { type: 'artist', id: artist._id, name: artist.name })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ED760] hover:bg-[#2EE570] text-[#07140C] font-bold text-xs"
              >
                <Play size={15} fill="currentColor" /> Play Top Tracks
              </button>
              <button
                type="button"
                onClick={toggleFollow}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white font-semibold text-xs"
              >
                {savedRes?.saved ? <UserCheck size={14} className="text-[#1ED760]" /> : <UserPlus size={14} />}
                {savedRes?.saved ? 'Following' : 'Follow'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Popular Tracks</h2>
        <TrackTable rows={topTracks} contextMeta={{ type: 'artist', id: artist._id, name: artist.name }} />
      </section>

      {albums?.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">Discography</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {albums.map((al) => (
              <Link key={al._id} to={`/album/${al._id}`} className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] space-y-2.5">
                <Artwork cover={al.cover} size="full" rounded="rounded-xl" />
                <div>
                  <p className="text-sm font-semibold text-white truncate">{al.title}</p>
                  <p className="text-xs text-[#748091]">{new Date(al.releaseDate).getUTCFullYear()}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
