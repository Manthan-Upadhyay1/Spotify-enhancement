import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Play, SlidersHorizontal, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { usePlayerStore } from '../store/playerStore.js';
import { Artwork } from '../components/common/Artwork.jsx';
import { Modal } from '../components/common/Modal.jsx';

const SECTION_LABELS = {
  'jump-back': 'Jump Back In',
  moods: 'Mood & Focus Discovery',
  'your-playlists': 'Your Playlists',
  'made-for-you': 'Smart & Featured Mixes',
  'top-albums': 'Top Albums',
  artists: 'Artists You Follow',
  'new-releases': 'Fresh Releases',
};

export function HomePage() {
  const nav = useNavigate();
  const rootRef = useRef(null);
  const user = useAuthStore((s) => s.user);
  const updatePreferences = useAuthStore((s) => s.updatePreferences);
  const playContext = usePlayerStore((s) => s.playContext);

  const [customizerOpen, setCustomizerOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['home'],
    queryFn: async () => (await api.get('/home')).data,
  });

  useGSAP(
    () => {
      if (!data || user?.preferences?.reduceMotion) return;
      gsap.fromTo('.home-section', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, stagger: 0.05, ease: 'power2.out' });
    },
    { scope: rootRef, dependencies: [Boolean(data)] }
  );

  const layout = user?.preferences?.homeLayout?.length
    ? user.preferences.homeLayout
    : data?.layout || Object.keys(SECTION_LABELS).map((key) => ({ key, visible: true }));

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

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-64 rounded-xl bg-white/[0.06]" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-white/[0.04]" />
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
            <h2 className="text-lg font-bold text-[#F3F5F8]">Jump Back In</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(data?.jumpBack || []).map((item) => (
                <Link
                  key={item._id}
                  to={item.kind === 'album' ? `/album/${item._id}` : `/playlist/${item._id}`}
                  className="group flex items-center gap-3 p-2 pr-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.05] transition-colors"
                >
                  <Artwork cover={item.cover} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#F3F5F8] truncate">{item.title}</p>
                    <p className="text-xs text-[#A1ABB8] truncate">{item.subtitle}</p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[#1ED760] text-[#07140C] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                    <Play size={14} fill="currentColor" className="ml-0.5" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'moods':
        return (
          <section key={key} className="home-section space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#F3F5F8]">Mood &amp; Focus Discovery</h2>
              <Link to="/search" className="text-xs font-semibold text-[#8B7CF6] hover:underline">
                Advanced BPM &amp; Filter Search →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {(data?.moods || []).map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => nav(`/search?mood=${m.key}`)}
                  className="group relative overflow-hidden rounded-2xl p-4 text-left border border-white/[0.08] hover:scale-[1.02] transition-transform"
                  style={{ background: `linear-gradient(135deg, ${m.from}33 0%, ${m.to}AA 100%)` }}
                >
                  <p className="text-sm font-bold text-white">{m.label}</p>
                  <p className="text-[11px] text-[#D1D8E3]/80 mt-1 line-clamp-2">{m.tagline}</p>
                  <span className="inline-block mt-3 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/30 text-white/90 tabular-nums">
                    {m.trackCount} tracks
                  </span>
                </button>
              ))}
            </div>
          </section>
        );

      case 'your-playlists':
      case 'made-for-you': {
        const list = key === 'your-playlists' ? data?.yourPlaylists || [] : data?.madeForYou || [];
        return (
          <section key={key} className="home-section space-y-3">
            <h2 className="text-lg font-bold text-[#F3F5F8]">{SECTION_LABELS[key]}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {list.map((pl) => (
                <Link
                  key={pl._id}
                  to={`/playlist/${pl._id}`}
                  className="group p-3.5 rounded-2xl bg-[#181C24]/70 hover:bg-[#212733] border border-white/[0.05] transition-colors space-y-3"
                >
                  <div className="relative">
                    <Artwork cover={pl.cover} size="full" rounded="rounded-xl" />
                    {pl.type === 'smart' && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur text-[10px] font-semibold text-[#C4B5FD]">
                        <Sparkles size={10} /> Smart
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#F3F5F8] truncate">{pl.name}</p>
                    <p className="text-xs text-[#748091] truncate mt-0.5">{pl.trackCount || 0} songs</p>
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
            <h2 className="text-lg font-bold text-[#F3F5F8]">Top Albums</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {(data?.topAlbums || []).slice(0, 5).map((al) => (
                <Link
                  key={al._id}
                  to={`/album/${al._id}`}
                  className="p-3.5 rounded-2xl bg-[#181C24]/70 hover:bg-[#212733] border border-white/[0.05] transition-colors space-y-3"
                >
                  <Artwork cover={al.cover} size="full" rounded="rounded-xl" />
                  <div>
                    <p className="text-sm font-semibold text-[#F3F5F8] truncate">{al.title}</p>
                    <p className="text-xs text-[#A1ABB8] truncate">{al.artistName}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'artists':
        return (
          <section key={key} className="home-section space-y-3">
            <h2 className="text-lg font-bold text-[#F3F5F8]">Artists</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              {(data?.artists || []).slice(0, 6).map((ar) => (
                <Link
                  key={ar._id}
                  to={`/artist/${ar._id}`}
                  className="p-3.5 rounded-2xl bg-[#181C24]/70 hover:bg-[#212733] border border-white/[0.05] transition-colors text-center space-y-2.5"
                >
                  <Artwork cover={ar.cover} size="full" rounded="rounded-full" />
                  <div>
                    <p className="text-sm font-semibold text-[#F3F5F8] truncate">{ar.name}</p>
                    <p className="text-[11px] text-[#748091] truncate">{ar.genres?.[0] || 'Artist'}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'new-releases':
        return (
          <section key={key} className="home-section space-y-3">
            <h2 className="text-lg font-bold text-[#F3F5F8]">Fresh Releases</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(data?.newReleases || []).slice(0, 9).map((t, i) => (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => playContext(data.newReleases, i, { type: 'search', name: 'Fresh Releases' })}
                  className="group flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.05] text-left transition-colors"
                >
                  <Artwork cover={t.cover} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F3F5F8] truncate">{t.title}</p>
                    <p className="text-xs text-[#A1ABB8] truncate">{t.artistNames?.join(', ')}</p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-[#A1ABB8] tabular-nums">
                    {t.audioFeatures?.bpm} BPM
                  </span>
                </button>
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
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white">
            {greeting}, {user?.displayName || user?.username}
          </h1>
          <p className="text-xs md:text-sm text-[#A1ABB8] mt-1">
            Your workspace is customized — reorder or hide sections anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCustomizerOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#181C24] hover:bg-[#212733] border border-white/[0.08] text-xs font-semibold text-[#F3F5F8] transition-colors"
        >
          <SlidersHorizontal size={14} className="text-[#1ED760]" />
          Customize Home
        </button>
      </div>

      {layout.filter((s) => s.visible).map((s) => renderSection(s.key))}

      {/* Customize Home Modal (Enhancement C) */}
      <Modal
        open={customizerOpen}
        onOpenChange={setCustomizerOpen}
        title="Customize Your Home Feed"
        description="Reorder sections or hide what you don't want to see. Saved to your profile."
      >
        <div className="space-y-2">
          {layout.map((sec, idx) => (
            <div
              key={sec.key}
              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06]"
            >
              <span className={`text-sm font-medium ${sec.visible ? 'text-[#F3F5F8]' : 'text-[#748091] line-through'}`}>
                {SECTION_LABELS[sec.key] || sec.key}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#A1ABB8] disabled:opacity-30"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  disabled={idx === layout.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#A1ABB8] disabled:opacity-30"
                >
                  <ArrowDown size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSection(sec.key)}
                  className={`p-1.5 rounded-lg ${sec.visible ? 'text-[#1ED760] hover:bg-[#1ED760]/15' : 'text-[#748091] hover:bg-white/10'}`}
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
