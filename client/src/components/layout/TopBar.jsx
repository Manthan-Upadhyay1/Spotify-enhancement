import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronLeft, ChevronRight, Disc3, Heart, ListMusic, LogOut, Search, Settings } from 'lucide-react';
import { useAuthStore } from '../../store/authStore.js';
import { usePlayerStore } from '../../store/playerStore.js';
import { useUIStore } from '../../store/uiStore.js';
import { cn } from '../../lib/cn.js';

export function TopBar() {
  const nav = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const devices = usePlayerStore((s) => s.devices);
  const rightPanelOpen = useUIStore((s) => s.rightPanelOpen);
  const rightPanelTab = useUIStore((s) => s.rightPanelTab);
  const toggleRightPanel = useUIStore((s) => s.toggleRightPanel);

  const [q, setQ] = useState('');

  function onSearchSubmit(e) {
    e.preventDefault();
    nav(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search');
  }

  return (
    <header className="h-14 px-2 md:px-4 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Back/Forward + Minimalist Pill Search Bar matching reference */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            aria-label="Back"
            onClick={() => nav(-1)}
            className="w-8 h-8 rounded-full bg-[#15171C] border border-white/[0.07] flex items-center justify-center text-[#9DA3AE] hover:text-white hover:bg-[#1F2229] transition-colors"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            aria-label="Forward"
            onClick={() => nav(1)}
            className="w-8 h-8 rounded-full bg-[#15171C] border border-white/[0.07] flex items-center justify-center text-[#9DA3AE] hover:text-white hover:bg-[#1F2229] transition-colors"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <form onSubmit={onSearchSubmit} className="relative flex-1 max-w-sm">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search for a song"
            className="w-full pl-4 pr-10 py-2 rounded-full bg-[#1F2229] border border-white/[0.06] text-xs md:text-[13px] text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]/60 transition-colors"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9DA3AE] hover:text-white"
          >
            <Search size={15} />
          </button>
        </form>
      </div>

      {/* Right: User badge + Clean circular icon controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 pr-2 py-1 rounded-full hover:bg-white/[0.04] transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-full bg-[#1E293B] border border-[#3B82F6]/40 flex items-center justify-center text-xs font-bold text-[#93C5FD] shrink-0">
                {(user?.displayName || user?.username || 'U')[0].toUpperCase()}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-[#F3F4F6]">{user?.displayName || user?.username}</p>
                <span className="inline-block mt-0.5 px-1.5 py-[1px] rounded bg-[#1E293B] text-[#93C5FD] text-[10px] font-semibold">
                  Studio · {Math.max(1, devices.length)} live
                </span>
              </div>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F1F3F6]">
              <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                <p className="font-semibold">{user?.displayName}</p>
                <p className="text-[#6C7382]">@{user?.username}</p>
              </div>
              <DropdownMenu.Item
                onSelect={() => nav('/settings')}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
              >
                <Settings size={14} /> Settings &amp; Devices
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={logout}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#D96B78]/15 text-[#F3A5AE] cursor-pointer outline-none"
              >
                <LogOut size={14} /> Log out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <button
          type="button"
          title="Liked Songs"
          onClick={() => nav('/library')}
          className="w-9 h-9 rounded-full bg-[#15171C] border border-white/[0.07] flex items-center justify-center text-[#9DA3AE] hover:text-white hover:bg-[#1F2229] transition-colors"
        >
          <Heart size={15} />
        </button>

        <button
          type="button"
          title="Now Playing Panel"
          onClick={() => toggleRightPanel('nowPlaying')}
          className={cn(
            'hidden lg:flex w-9 h-9 rounded-full border items-center justify-center transition-colors',
            rightPanelOpen && rightPanelTab === 'nowPlaying'
              ? 'bg-[#3B82F6]/20 border-[#3B82F6]/50 text-[#93C5FD]'
              : 'bg-[#15171C] border-white/[0.07] text-[#9DA3AE] hover:text-white hover:bg-[#1F2229]'
          )}
        >
          <Disc3 size={15} />
        </button>

        <button
          type="button"
          title="Queue Panel"
          onClick={() => toggleRightPanel('queue')}
          className={cn(
            'hidden lg:flex w-9 h-9 rounded-full border items-center justify-center transition-colors',
            rightPanelOpen && rightPanelTab === 'queue'
              ? 'bg-[#3B82F6]/20 border-[#3B82F6]/50 text-[#93C5FD]'
              : 'bg-[#15171C] border-white/[0.07] text-[#9DA3AE] hover:text-white hover:bg-[#1F2229]'
          )}
        >
          <ListMusic size={15} />
        </button>

        <button
          type="button"
          title="Settings"
          onClick={() => nav('/settings')}
          className="w-9 h-9 rounded-full bg-[#15171C] border border-white/[0.07] flex items-center justify-center text-[#9DA3AE] hover:text-white hover:bg-[#1F2229] transition-colors"
        >
          <Settings size={15} />
        </button>
      </div>
    </header>
  );
}
