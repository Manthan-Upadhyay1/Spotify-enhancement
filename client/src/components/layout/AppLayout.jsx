import { useEffect, useRef } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import gsap from 'gsap';
import { Heart, Home, ListMusic, Search } from 'lucide-react';
import { getSocket } from '../../lib/socket.js';
import { useAuthStore } from '../../store/authStore.js';
import { usePlayerStore } from '../../store/playerStore.js';
import { useUIStore } from '../../store/uiStore.js';
import { useScrollRestoration } from '../../hooks/useScrollRestoration.js';
import { AudioEngine } from '../common/AudioEngine.jsx';
import { GlobalModals } from '../common/GlobalModals.jsx';
import { Sidebar } from './Sidebar.jsx';
import { TopBar } from './TopBar.jsx';
import { PlayerBar } from './PlayerBar.jsx';
import { QueuePanel } from '../queue/QueuePanel.jsx';

export function AppLayout() {
  const scrollRef = useRef(null);
  const flyDotRef = useRef(null);
  const user = useAuthStore((s) => s.user);
  const hydrateSession = usePlayerStore((s) => s.hydrateSession);
  const bindSocketListeners = usePlayerStore((s) => s.bindSocketListeners);
  const rightPanelOpen = useUIStore((s) => s.rightPanelOpen);
  const flyTrigger = useUIStore((s) => s.flyTrigger);

  useScrollRestoration(scrollRef);

  useEffect(() => {
    if (!user) return undefined;
    hydrateSession();
    const sock = getSocket();
    return bindSocketListeners(sock);
  }, [user?._id]);

  // GSAP "fly-to-queue" confirmation dot when adding a track to Up Next
  useEffect(() => {
    if (!flyTrigger?.fromRect || !flyDotRef.current || user?.preferences?.reduceMotion) return;
    const target = document.getElementById('queue-toggle-btn')?.getBoundingClientRect();
    if (!target) return;
    const dot = flyDotRef.current;
    gsap.killTweensOf(dot);
    gsap.set(dot, {
      display: 'block',
      x: flyTrigger.fromRect.left,
      y: flyTrigger.fromRect.top,
      scale: 1,
      opacity: 1,
    });
    gsap.to(dot, {
      x: target.left + target.width / 2,
      y: target.top + target.height / 2,
      scale: 0.4,
      opacity: 0,
      duration: 0.48,
      ease: 'power3.inOut',
      onComplete: () => gsap.set(dot, { display: 'none' }),
    });
  }, [flyTrigger]);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0A0C0F] flex flex-col">
      <AudioEngine />
      <GlobalModals />

      {/* GSAP Fly-to-queue visual indicator */}
      <div
        ref={flyDotRef}
        className="fixed left-0 top-0 z-[100] hidden w-3.5 h-3.5 rounded-full bg-[#38BDF8] shadow-[0_0_16px_#38BDF8] pointer-events-none"
      />

      <div className="flex-1 min-h-0 flex gap-2 p-2 pb-1">
        <Sidebar />

        <main className="studio-panel flex-1 min-w-0 flex flex-col overflow-hidden">
          <TopBar />
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 md:px-7 py-5">
            <Outlet />
          </div>
        </main>

        {rightPanelOpen && <QueuePanel />}
      </div>

      {/* Mobile bottom nav */}
      <nav className="md:hidden flex items-center justify-around py-1.5 bg-[#12151B] border-t border-white/[0.06] text-[11px] text-[#A1ABB8]">
        <NavLink to="/" end className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#1ED760]' : ''}`}>
          <Home size={18} /> Home
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#1ED760]' : ''}`}>
          <Search size={18} /> Search
        </NavLink>
        <NavLink to="/library" className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#1ED760]' : ''}`}>
          <Heart size={18} /> Library
        </NavLink>
        <NavLink to="/queue" className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#38BDF8]' : ''}`}>
          <ListMusic size={18} /> Queue
        </NavLink>
      </nav>

      <PlayerBar />
    </div>
  );
}
