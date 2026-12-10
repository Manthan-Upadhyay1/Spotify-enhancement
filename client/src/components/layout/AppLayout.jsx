import { useEffect, useRef } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import gsap from 'gsap';
import { Heart, Home, LayoutGrid, ListMusic } from 'lucide-react';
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

  // Subtle muted-teal GSAP "fly-to-queue" confirmation dot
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
      opacity: 0.9,
    });
    gsap.to(dot, {
      x: target.left + target.width / 2,
      y: target.top + target.height / 2,
      scale: 0.35,
      opacity: 0,
      duration: 0.45,
      ease: 'power3.inOut',
      onComplete: () => gsap.set(dot, { display: 'none' }),
    });
  }, [flyTrigger]);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0D0E11] flex flex-col">
      <AudioEngine />
      <GlobalModals />

      <div
        ref={flyDotRef}
        className="fixed left-0 top-0 z-[100] hidden w-3 h-3 rounded-full bg-[#3B82F6] pointer-events-none"
      />

      {/* Main Workspace: floating matte sidebar + frameless charcoal canvas + optional right panel */}
      <div className="flex-1 min-h-0 flex gap-3 p-3 md:p-4 pb-2">
        <Sidebar />

        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <TopBar />
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-2 md:px-4 pt-3 pb-4">
            <Outlet />
          </div>
        </main>

        {rightPanelOpen && <QueuePanel />}
      </div>

      {/* Mobile bottom nav */}
      <nav className="md:hidden flex items-center justify-around py-1.5 bg-[#15171C] border-t border-white/[0.07] text-[11px] text-[#9DA3AE]">
        <NavLink to="/" end className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#60A5FA]' : ''}`}>
          <Home size={18} /> Home
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#60A5FA]' : ''}`}>
          <LayoutGrid size={18} /> Categories
        </NavLink>
        <NavLink to="/library" className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#60A5FA]' : ''}`}>
          <Heart size={18} /> Library
        </NavLink>
        <NavLink to="/queue" className={({ isActive }) => `flex flex-col items-center gap-0.5 ${isActive ? 'text-[#60A5FA]' : ''}`}>
          <ListMusic size={18} /> Queue
        </NavLink>
      </nav>

      <PlayerBar />
    </div>
  );
}
