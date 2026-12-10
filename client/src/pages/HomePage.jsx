import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Eye, EyeOff, Play, SlidersHorizontal, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { cn } from '../lib/cn.js';
import { useAuthStore } from '../store/authStore.js';
import { usePlayerStore } from '../store/playerStore.js';
import { Artwork } from '../components/common/Artwork.jsx';
import { Modal } from '../components/common/Modal.jsx';

const SECTION_LABELS = {
  'jump-back': 'Jump Back In',
  'your-playlists': 'Your Playlists',
  'made-for-you': 'Smart & Featured Mixes',
  'top-albums': 'Top Albums',
  artists: 'Artists You Follow',
};

const CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'party', label: 'Party' },
  { key: 'late-night', label: 'Late Night' },
  { key: 'romantic', label: 'Romantic' },
  { key: 'workout', label: 'Workout' },
  { key: 'chill', label: 'Chill' },
  { key: 'upbeat', label: 'Upbeat' },
  { key: 'Bollywood', label: 'Bollywood' },
  { key: 'EDM', label: 'EDM' },
  { key: 'Mashup', label: 'Mashup' },
  { key: 'Club', label: 'Club' },
  { key: 'Melodic Techno', label: 'Melodic Techno' },
];

export function HomePage() {
  const rootRef = useRef(null);
  const catScrollRef = useRef(null);
  const songsScrollRef = useRef(null);

  const user = useAuthStore((s) => s.user);
  const updatePreferences = useAuthStore((s) => s.updatePreferences);
  const playContext = usePlayerStore((s) => s.playContext);

  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [heroIdx, setHeroIdx] = useState(0);
  const [selectedCat, setSelectedCat] = useState('all');

  const { data, isLoading } = useQuery({
    queryKey: ['home'],
    queryFn: async () => (await api.get('/home')).data,
  });

  const featuredTracks = useMemo(() => (data?.newReleases || []).slice(0, 7), [data?.newReleases]);

  const popularSongs = useMemo(() => {
    const all = data?.newReleases || [];
    if (selectedCat === 'all') return all;
    return all.filter((t) => t.moods?.includes(selectedCat) || t.genres?.includes(selectedCat));
  }, [data?.newReleases, selectedCat]);

  useGSAP(
    () => {
      if (!data || user?.preferences?.reduceMotion) return;
      gsap.fromTo('.home-section', { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, stagger: 0.04, ease: 'power2.out' });
    },
    { scope: rootRef, dependencies: [Boolean(data)] }
  );

  const layout = (
    user?.preferences?.homeLayout?.length
      ? user.preferences.homeLayout
      : Object.keys(SECTION_LABELS).map((key) => ({ key, visible: true }))
  ).filter((s) => SECTION_LABELS[s.key]);

  async function toggleSection(key) {
    const next = layout.map((s) => (s.key === key ? { ...s, visible: !s.visible } : s));
    await updatePreferences({ homeLayout: next });
  }

  async function moveSection(idx, dir) {
    const target = idx + dir;
    if (target < 0 || target >= layout.length) return;
    const next = [...layout];
    [next[idx], next[target]] = [next[target], next[idx]];
    await updatePreferences({ homeLayout: next });
    toast.success('Home layout updated');
  }

  function scrollStrip(ref, dir) {
    ref.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  }

  if (isLoading) {
    return (
      <div className="space-y-8 animate-pulse pt-4">
        <div className="h-[270px] max-w-2xl mx-auto rounded-2xl bg-[#1A1D24]" />
        <div className="h-10 w-full rounded-full bg-[#1A1D24]" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#1A1D24]" />
          ))}
        </div>
      </div>
    );
  }

  const renderSection = (key) => {
    switch (key) {
      case 'jump-back':
        return (
          <section key={key} className="home-section space-y-3">
            <h2 className="text-base font-bold text-[#F3F4F6]">Jump Back In</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(data?.jumpBack || []).map((item) => (
                <Link
                  key={item._id}
                  to={item.kind === 'album' ? `/album/${item._id}` : `/playlist/${item._id}`}
                  className="group flex items-center gap-3 p-2 pr-3 rounded-xl bg-[#15171C] hover:bg-[#1F2229] border border-white/[0.07] transition-colors"
                >
                  <Artwork cover={item.cover} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#F3F4F6] truncate">{item.title}</p>
                    <p className="text-xs text-[#9DA3AE] truncate">{item.subtitle}</p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play size={13} fill="currentColor" className="ml-0.5" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'your-playlists':
      case 'made-for-you': {
        const list = key === 'your-playlists' ? data?.yourPlaylists || [] : data?.madeForYou || [];
        return (
          <section key={key} className="home-section space-y-3">
            <h2 className="text-base font-bold text-[#F3F4F6]">{SECTION_LABELS[key]}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {list.map((pl) => (
                <Link
                  key={pl._id}
                  to={`/playlist/${pl._id}`}
                  className="group p-3 rounded-2xl bg-[#15171C] hover:bg-[#1F2229] border border-white/[0.07] transition-colors space-y-2.5"
                >
                  <div className="relative">
                    <Artwork cover={pl.cover} size="full" rounded="rounded-xl" />
                    {pl.type === 'smart' && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#15171C]/90 text-[10px] font-semibold text-[#93C5FD]">
                        <Sparkles size={10} /> Smart
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#F3F4F6] truncate">{pl.name}</p>
                    <p className="text-xs text-[#6B7280] truncate mt-0.5">{pl.trackCount || 0} songs</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      }

      case 'top-albums':
        return (
          <section key={key} className="home-section space-y-3">
            <h2 className="text-base font-bold text-[#F3F4F6]">Top Albums</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {(data?.topAlbums || []).slice(0, 5).map((al) => (
                <Link
                  key={al._id}
                  to={`/album/${al._id}`}
                  className="p-3 rounded-2xl bg-[#15171C] hover:bg-[#1F2229] border border-white/[0.07] transition-colors space-y-2.5"
                >
                  <Artwork cover={al.cover} size="full" rounded="rounded-xl" />
                  <div>
                    <p className="text-sm font-semibold text-[#F3F4F6] truncate">{al.title}</p>
                    <p className="text-xs text-[#9DA3AE] truncate">{al.artistName}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'artists':
        return (
          <section key={key} className="home-section space-y-3">
            <h2 className="text-base font-bold text-[#F3F4F6]">Artists</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              {(data?.artists || []).slice(0, 6).map((ar) => (
                <Link
                  key={ar._id}
                  to={`/artist/${ar._id}`}
                  className="p-3 rounded-2xl bg-[#15171C] hover:bg-[#1F2229] border border-white/[0.07] transition-colors text-center space-y-2"
                >
                  <Artwork cover={ar.cover} size="full" rounded="rounded-full" />
                  <div>
                    <p className="text-sm font-semibold text-[#F3F4F6] truncate">{ar.name}</p>
                    <p className="text-[11px] text-[#6B7280] truncate">{ar.genres?.[0] || 'Artist'}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div ref={rootRef} className="space-y-8 pb-8">
      {/* 1. Stacked 5-Card Coverflow Carousel matching reference */}
      {featuredTracks.length > 0 && (
        <section className="home-section relative flex items-center justify-center h-[240px] sm:h-[285px] overflow-hidden select-none">
          {featuredTracks.map((track, idx) => {
            const len = featuredTracks.length;
            let offset = idx - heroIdx;
            if (offset > len / 2) offset -= len;
            if (offset < -len / 2) offset += len;
            const abs = Math.abs(offset);
            if (abs > 2) return null;

            const isCenter = offset === 0;
            const translateX = offset * (abs === 1 ? 155 : 138);
            const scale = isCenter ? 1 : abs === 1 ? 0.84 : 0.68;
            const zIndex = isCenter ? 30 : abs === 1 ? 20 : 10;
            const opacity = isCenter ? 1 : abs === 1 ? 0.82 : 0.45;

            return (
              <div
                key={track._id}
                onClick={() => {
                  if (isCenter) playContext(featuredTracks, idx, { type: 'search', name: 'Featured Picks' });
                  else setHeroIdx(idx);
                }}
                style={{
                  transform: `translateX(${translateX}px) scale(${scale})`,
                  zIndex,
                  opacity,
                }}
                className={cn(
                  'absolute w-[225px] sm:w-[275px] aspect-square rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 ease-out shadow-2xl border',
                  isCenter ? 'border-white/15' : 'border-white/[0.06] hover:opacity-95'
                )}
              >
                <Artwork cover={track.cover} size="full" rounded="rounded-none" className="w-full h-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />

                {isCenter && (
                  <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-white truncate">{track.title}</h3>
                      <p className="text-xs text-white/75 truncate">{track.artistNames?.join(', ')}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Play ${track.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        playContext(featuredTracks, idx, { type: 'search', name: 'Featured Picks' });
                      }}
                      className="w-10 h-10 rounded-full bg-white/15 hover:bg-[#3B82F6] backdrop-blur-md border border-white/25 text-white flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Play size={15} className="ml-0.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* 2. Select Categories Chip Strip matching reference */}
      <section className="home-section space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#F1F3F6]">Select Categories</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1A1D24] hover:bg-[#252932] border border-white/[0.06] text-[11px] font-medium text-[#9CA3B2] hover:text-white transition-colors"
            >
              <SlidersHorizontal size={12} /> Customize
            </button>
            <button
              type="button"
              aria-label="Scroll categories left"
              onClick={() => scrollStrip(catScrollRef, -1)}
              className="p-1 rounded-full text-[#9CA3B2] hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Scroll categories right"
              onClick={() => scrollStrip(catScrollRef, 1)}
              className="p-1 rounded-full text-[#9CA3B2] hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div ref={catScrollRef} className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIES.map((c) => {
            const active = selectedCat === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setSelectedCat(c.key)}
                className={cn(
                  'px-4 py-1.5 rounded-full text-xs font-medium border transition-colors shrink-0',
                  active
                    ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                    : 'bg-transparent border-white/15 text-[#9DA3AE] hover:text-white hover:border-white/30'
                )}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Popular Songs — Classic Dark Charcoal Cards */}
      <section className="home-section space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#F3F4F6]">
            Popular songs {selectedCat !== 'all' ? `· ${selectedCat}` : ''}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Scroll songs left"
              onClick={() => scrollStrip(songsScrollRef, -1)}
              className="p-1 rounded-full text-[#9DA3AE] hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Scroll songs right"
              onClick={() => scrollStrip(songsScrollRef, 1)}
              className="p-1 rounded-full text-[#9DA3AE] hover:text-white hover:bg-white/[0.06]"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div ref={songsScrollRef} className="flex gap-4 overflow-x-auto pb-2">
          {popularSongs.map((track, idx) => (
            <button
              key={track._id}
              type="button"
              onClick={() => playContext(popularSongs, idx, { type: 'search', name: 'Popular Songs' })}
              className="group shrink-0 w-[156px] rounded-2xl p-2.5 bg-[#15171C] hover:bg-[#1F2229] border border-white/[0.07] text-left transition-all hover:-translate-y-0.5"
            >
              <div className="relative rounded-xl overflow-hidden aspect-square mb-2.5">
                <Artwork cover={track.cover} size="full" rounded="rounded-xl" />
                <span className="absolute right-2 bottom-2 w-8 h-8 rounded-full bg-[#3B82F6] text-white opacity-0 group-hover:opacity-100 flex items-center justify-center shadow-lg transition-opacity">
                  <Play size={13} fill="currentColor" className="ml-0.5" />
                </span>
              </div>
              <p className="text-xs font-semibold text-[#F3F4F6] truncate px-0.5">{track.title}</p>
              <p className="text-[11px] text-[#9DA3AE] truncate px-0.5 mt-0.5">{track.artistNames?.[0]}</p>
            </button>
          ))}
          {popularSongs.length === 0 && (
            <p className="text-xs text-[#6B7280] py-6">No tracks in this category yet. Try another chip or click All.</p>
          )}
        </div>
      </section>

      {/* 4. Customizable below-the-fold sections */}
      {layout.filter((s) => s.visible).map((s) => renderSection(s.key))}

      {/* Customize Home Modal */}
      <Modal
        open={customizerOpen}
        onOpenChange={setCustomizerOpen}
        title="Customize Your Home Feed"
        description="Reorder below-the-fold sections or hide what you don't want to see."
      >
        <div className="space-y-2">
          {layout.map((sec, idx) => (
            <div
              key={sec.key}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]"
            >
              <span className={`text-sm font-medium ${sec.visible ? 'text-[#F1F3F6]' : 'text-[#6C7382] line-through'}`}>
                {SECTION_LABELS[sec.key] || sec.key}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#9CA3B2] disabled:opacity-30"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  disabled={idx === layout.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#9CA3B2] disabled:opacity-30"
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSection(sec.key)}
                  className={`p-1.5 rounded-lg ${sec.visible ? 'text-[#3B82F6] hover:bg-[#3B82F6]/15' : 'text-[#6B7280] hover:bg-white/10'}`}
                >
                  {sec.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
