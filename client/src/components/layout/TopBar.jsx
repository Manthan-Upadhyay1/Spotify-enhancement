import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronLeft, ChevronRight, LogOut, Radio, Search, Settings, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../store/authStore.js';
import { usePlayerStore } from '../../store/playerStore.js';
import { cn } from '../../lib/cn.js';

export function TopBar() {
  const nav = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const devices = usePlayerStore((s) => s.devices);
  const syncStatus = usePlayerStore((s) => s.syncStatus);

  const [q, setQ] = useState('');

  function onSearchSubmit(e) {
    e.preventDefault();
    nav(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search');
  }

  return (
    <header className="h-14 px-4 md:px-6 flex items-center justify-between gap-3 border-b border-white/[0.06] bg-[#12151B]/80 backdrop-blur-md shrink-0">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Back"
            onClick={() => nav(-1)}
            className="w-8 h-8 rounded-full bg-[#0A0C0F]/80 border border-white/[0.06] flex items-center justify-center text-[#A1ABB8] hover:text-white hover:bg-[#212733] transition-colors"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label="Forward"
            onClick={() => nav(1)}
            className="w-8 h-8 rounded-full bg-[#0A0C0F]/80 border border-white/[0.06] flex items-center justify-center text-[#A1ABB8] hover:text-white hover:bg-[#212733] transition-colors"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <form onSubmit={onSearchSubmit} className="relative flex-1 max-w-md ml-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#748091]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search tracks, moods, BPM, or your library..."
            className="w-full pl-9 pr-4 py-2 rounded-full bg-[#0A0C0F] border border-white/[0.08] text-xs md:text-sm text-[#F3F5F8] placeholder:text-[#748091] focus:outline-none focus:border-[#1ED760]/70 transition-colors"
          />
        </form>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => nav('/smart-playlist/new')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#8B7CF6]/15 hover:bg-[#8B7CF6]/25 border border-[#8B7CF6]/30 text-xs font-semibold text-[#C4B5FD] transition-colors"
        >
          <Sparkles size={13} />
          Smart Rule
        </button>

        {/* Live Sync Status Pill */}
        <button
          type="button"
          onClick={() => nav('/settings')}
          title="Real-time WebSocket session sync"
          className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.06] text-[11px] text-[#A1ABB8] hover:text-white transition-colors"
        >
          <span
            className={cn(
              'w-2 h-2 rounded-full',
              syncStatus === 'syncing' ? 'bg-[#F59E0B] animate-pulse' : 'bg-[#1ED760]'
            )}
          />
          <Radio size={12} />
          <span className="tabular-nums">{Math.max(1, devices.length)} live</span>
        </button>

        {/* Profile menu */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-[#0A0C0F] border border-white/[0.08] hover:border-white/20 transition-colors"
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-[#07140C]"
                style={{ backgroundColor: user?.avatarColor || '#1ED760' }}
              >
                {(user?.displayName || user?.username || 'U')[0].toUpperCase()}
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-[#F3F5F8]">{user?.displayName || user?.username}</span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
              <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                <p className="font-semibold">{user?.displayName}</p>
                <p className="text-[#748091]">@{user?.username}</p>
              </div>
              <DropdownMenu.Item
                onSelect={() => nav('/settings')}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
              >
                <Settings size={14} /> Settings &amp; Devices
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={logout}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#F43F5E]/20 text-[#FDA4AF] cursor-pointer outline-none"
              >
                <LogOut size={14} /> Log out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
