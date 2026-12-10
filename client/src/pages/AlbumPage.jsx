import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check, Play, Shuffle } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { usePlayerStore } from '../store/playerStore.js';
import { Artwork } from '../components/common/Artwork.jsx';
import { TrackTable } from '../components/playlist/TrackTable.jsx';

export function AlbumPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const playContext = usePlayerStore((s) => s.playContext);

  const { data, isLoading } = useQuery({
    queryKey: ['album', id],
    queryFn: async () => (await api.get(`/catalog/albums/${id}`)).data,
  });

  const { data: savedRes } = useQuery({
    queryKey: ['saved', 'album', id],
    queryFn: async () => (await api.get(`/library/saved/album/${id}`)).data,
  });

  async function toggleSave() {
    if (savedRes?.saved) {
      await api.delete(`/library/album/${id}`);
      toast.success('Removed album from library');
    } else {
      await api.put(`/library/album/${id}`);
      toast.success('Saved album to library');
    }
    qc.invalidateQueries({ queryKey: ['saved', 'album', id] });
    qc.invalidateQueries({ queryKey: ['library'] });
  }

  if (isLoading || !data?.album) return <p className="text-sm text-[#748091] py-12 text-center">Loading album...</p>;
  const { album, tracks, moreByArtist } = data;

  return (
    <div className="space-y-8 pb-8">
      <div
        className="rounded-2xl p-6 md:p-8 border border-white/[0.08]"
        style={{ background: `linear-gradient(135deg, ${album.cover?.from || '#38BDF8'}33 0%, #12151B 75%)` }}
      >
        <div className="flex flex-col sm:flex-row sm:items-end gap-6">
          <Artwork cover={album.cover} size="lg" rounded="rounded-2xl" className="shadow-2xl" />
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#D1D8E3]">{album.type}</span>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white">{album.title}</h1>
            <p className="text-sm text-[#A1ABB8]">
              <Link to={`/artist/${album.artistId}`} className="text-white font-semibold hover:underline">
                {album.artistName}
              </Link>{' '}
              · {new Date(album.releaseDate).getUTCFullYear()} · {tracks.length} tracks
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => playContext(tracks, 0, { type: 'album', id: album._id, name: album.title })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1ED760] hover:bg-[#2EE570] text-[#07140C] font-bold text-xs"
              >
                <Play size={15} fill="currentColor" /> Play Album
              </button>
              <button
                type="button"
                onClick={() => playContext([...tracks].sort(() => Math.random() - 0.5), 0, { type: 'album', id: album._id, name: album.title })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-xs"
              >
                <Shuffle size={14} /> Shuffle
              </button>
              <button
                type="button"
                onClick={toggleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white font-semibold text-xs"
              >
                {savedRes?.saved ? <Check size={14} className="text-[#1ED760]" /> : <Bookmark size={14} />}
                {savedRes?.saved ? 'Saved' : 'Save Album'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <TrackTable rows={tracks} contextMeta={{ type: 'album', id: album._id, name: album.title }} />

      {moreByArtist?.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-white">More by {album.artistName}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {moreByArtist.map((al) => (
              <Link key={al._id} to={`/album/${al._id}`} className="p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] space-y-2">
                <Artwork cover={al.cover} size="full" rounded="rounded-xl" />
                <p className="text-sm font-semibold text-white truncate">{al.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
