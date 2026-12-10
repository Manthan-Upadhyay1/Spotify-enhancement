import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Filter, Library, Search, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { cn } from '../lib/cn.js';
import { Artwork } from '../components/common/Artwork.jsx';
import { TrackTable } from '../components/playlist/TrackTable.jsx';

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [scope, setScope] = useState(params.get('scope') || 'catalog');
  const [mood, setMood] = useState(params.get('mood') || '');
  const [genre, setGenre] = useState('');
  const [bpmMin, setBpmMin] = useState('');
  const [bpmMax, setBpmMax] = useState('');
  const [yearMin, setYearMin] = useState('');
  const [showFilters, setShowFilters] = useState(true);

  useEffect(() => {
    const urlQ = params.get('q');
    const urlMood = params.get('mood');
    if (urlQ !== null && urlQ !== q) setQ(urlQ);
    if (urlMood !== null && urlMood !== mood) setMood(urlMood);
  }, [params]);

  const { data: facets } = useQuery({
    queryKey: ['search-facets'],
    queryFn: async () => (await api.get('/search/facets')).data,
  });

  const { data, isFetching } = useQuery({
    queryKey: ['search', { q, scope, mood, genre, bpmMin, bpmMax, yearMin }],
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      sp.set('scope', scope);
      if (mood) sp.set('mood', mood);
      if (genre) sp.set('genre', genre);
      if (bpmMin) sp.set('bpmMin', bpmMin);
      if (bpmMax) sp.set('bpmMax', bpmMax);
      if (yearMin) sp.set('yearMin', yearMin);
      return (await api.get(`/search?${sp.toString()}`)).data;
    },
  });

  function clearFilters() {
    setQ('');
    setMood('');
    setGenre('');
    setBpmMin('');
    setBpmMax('');
    setYearMin('');
    setParams({});
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Discover &amp; Advanced Search</h1>
          <p className="text-xs text-[#A1ABB8] mt-1">Filter by mood, BPM, genre, release year, or search inside your own library.</p>
        </div>

        {/* Scope toggle: Catalog vs My Library */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0A0C0F] border border-white/[0.08]">
          {[
            ['catalog', 'Full Catalog'],
            ['library', 'My Library Only'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setScope(k)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                scope === k ? 'bg-[#1ED760] text-[#07140C]' : 'text-[#A1ABB8] hover:text-white'
              )}
            >
              {k === 'library' && <Library size={13} />}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Search bar + Filter toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#748091]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Track title, artist, album..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#0A0C0F] border border-white/10 text-sm text-white focus:outline-none focus:border-[#1ED760]"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          className={cn(
            'inline-flex items-center gap-2 px-4 rounded-2xl border text-xs font-semibold transition-colors',
            showFilters ? 'bg-[#8B7CF6]/15 border-[#8B7CF6]/40 text-[#C4B5FD]' : 'bg-white/[0.04] border-white/10 text-[#A1ABB8]'
          )}
        >
          <Filter size={14} /> Filters
        </button>
      </div>

      {/* Mood pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#748091] mr-1">Mood:</span>
        {(facets?.moods || ['focus', 'chill', 'workout', 'late-night', 'upbeat', 'melancholy']).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMood((cur) => (cur === m ? '' : m))}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium capitalize border transition-colors',
              mood === m ? 'bg-[#8B7CF6] border-[#8B7CF6] text-white' : 'bg-white/[0.03] border-white/[0.08] text-[#A1ABB8] hover:text-white'
            )}
          >
            {m}
          </button>
        ))}
        {(q || mood || genre || bpmMin || bpmMax || yearMin) && (
          <button type="button" onClick={clearFilters} className="ml-auto inline-flex items-center gap-1 text-xs text-[#FDA4AF] hover:underline">
            <X size={13} /> Clear all
          </button>
        )}
      </div>

      {/* Advanced Filters */}
      {showFilters && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
          <div>
            <label className="block text-[11px] font-medium text-[#748091] mb-1">Genre</label>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0C0F] border border-white/10 text-xs text-white focus:outline-none"
            >
              <option value="">All Genres</option>
              {(facets?.genres || []).map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#748091] mb-1">Min BPM</label>
            <input
              type="number"
              value={bpmMin}
              onChange={(e) => setBpmMin(e.target.value)}
              placeholder="e.g. 70"
              className="w-full px-3 py-2 rounded-xl bg-[#0A0C0F] border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#748091] mb-1">Max BPM</label>
            <input
              type="number"
              value={bpmMax}
              onChange={(e) => setBpmMax(e.target.value)}
              placeholder="e.g. 115"
              className="w-full px-3 py-2 rounded-xl bg-[#0A0C0F] border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#748091] mb-1">Released After Year</label>
            <input
              type="number"
              value={yearMin}
              onChange={(e) => setYearMin(e.target.value)}
              placeholder="e.g. 2023"
              className="w-full px-3 py-2 rounded-xl bg-[#0A0C0F] border border-white/10 text-xs text-white focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Artists & Albums when text query present */}
      {data?.artists?.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[#F3F5F8]">Artists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {data.artists.map((a) => (
              <Link key={a._id} to={`/artist/${a._id}`} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08]">
                <Artwork cover={a.cover} size="sm" rounded="rounded-full" />
                <span className="text-xs font-semibold text-white truncate">{a.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {data?.albums?.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[#F3F5F8]">Albums</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {data.albums.map((al) => (
              <Link key={al._id} to={`/album/${al._id}`} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08]">
                <Artwork cover={al.cover} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{al.title}</p>
                  <p className="text-[11px] text-[#748091] truncate">{al.artistName}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Matching Tracks */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#F3F5F8]">
            Tracks {data?.tracks ? `(${data.tracks.length})` : ''}
          </h2>
          {isFetching && <span className="text-xs text-[#748091]">Updating...</span>}
        </div>
        <TrackTable rows={data?.tracks || []} contextMeta={{ type: 'search', name: q || mood || 'Search Results' }} />
      </section>
    </div>
  );
}
