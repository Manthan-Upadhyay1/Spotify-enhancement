import { useMemo, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Heart,
  History,
  Home,
  LayoutGrid,
  ListMusic,
  LogOut,
  MoreHorizontal,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';
import { useLibrary } from '../../hooks/useLibrary.js';
import { useAuthStore } from '../../store/authStore.js';
import { useUIStore } from '../../store/uiStore.js';
import { Artwork } from '../common/Artwork.jsx';
import { showUndoToast } from '../common/UndoToast.jsx';

function PlaylistRow({ playlist, depth = 0, folders }) {
  const qc = useQueryClient();
  const nav = useNavigate();

  async function moveToFolder(folderId) {
    try {
      await api.patch(`/playlists/${playlist._id}`, { folderId: folderId || null });
      qc.invalidateQueries({ queryKey: ['library'] });
      toast.success(folderId ? 'Moved to folder' : 'Moved to root');
    } catch {
      toast.error('Could not move playlist');
    }
  }

  async function deletePlaylist() {
    try {
      const { data } = await api.delete(`/playlists/${playlist._id}`);
      qc.invalidateQueries({ queryKey: ['library'] });
      showUndoToast({ actionId: data.actionId, summary: data.summary, queryClient: qc });
      if (window.location.pathname === `/playlist/${playlist._id}`) nav('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not delete playlist');
    }
  }

  return (
    <div
      className="group flex items-center gap-1 pr-1 rounded-lg hover:bg-white/[0.04] transition-colors"
      style={{ paddingLeft: `${depth * 12 + 4}px` }}
    >
      <NavLink
        to={`/playlist/${playlist._id}`}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 py-1.5 flex-1 min-w-0 text-sm rounded-lg transition-colors',
            isActive ? 'text-[#60A5FA] font-semibold' : 'text-[#9DA3AE] hover:text-[#F3F4F6]'
          )
        }
      >
        <Artwork cover={playlist.cover} size="xs" className="w-7 h-7 rounded-md" />
        <div className="min-w-0 flex-1 flex items-center gap-1.5">
          <span className="truncate text-[13px] leading-tight">{playlist.name}</span>
          {playlist.type === 'smart' && <Sparkles size={11} className="text-[#60A5FA] shrink-0" />}
          {playlist.isCollaborative && <Users size={11} className="text-[#93C5FD] shrink-0" />}
        </div>
      </NavLink>

      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Playlist options"
            className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#6C7382] hover:text-white hover:bg-white/10 transition-opacity"
          >
            <MoreHorizontal size={14} />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F1F3F6]">
            {playlist.type === 'smart' && (
              <DropdownMenu.Item
                onSelect={() => nav(`/smart-playlist/${playlist._id}/edit`)}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
              >
                <Sparkles size={13} className="text-[#60A5FA]" />
                Edit Smart Rules
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none">
                <span className="flex items-center gap-2">
                  <Folder size={13} /> Move to Folder
                </span>
                <ChevronRight size={13} />
              </DropdownMenu.SubTrigger>
              <DropdownMenu.Portal>
                <DropdownMenu.SubContent className="z-50 min-w-40 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F1F3F6]">
                  <DropdownMenu.Item
                    onSelect={() => moveToFolder(null)}
                    className="px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer outline-none text-[#9CA3B2]"
                  >
                    Root (No Folder)
                  </DropdownMenu.Item>
                  {folders.map((f) => (
                    <DropdownMenu.Item
                      key={f._id}
                      onSelect={() => moveToFolder(f._id)}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: f.color }} />
                      <span className="truncate">{f.name}</span>
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.SubContent>
              </DropdownMenu.Portal>
            </DropdownMenu.Sub>
            <DropdownMenu.Item
              onSelect={deletePlaylist}
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#D96B78]/15 text-[#F3A5AE] cursor-pointer outline-none"
            >
              <Trash2 size={13} />
              Delete Playlist
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}

function FolderNode({ folder, allFolders, playlists, depth = 0 }) {
  const [open, setOpen] = useState(true);
  const bodyRef = useRef(null);
  const qc = useQueryClient();
  const openModal = useUIStore((s) => s.openModal);

  const childFolders = useMemo(() => allFolders.filter((f) => String(f.parentId) === String(folder._id)), [allFolders, folder._id]);
  const childPlaylists = useMemo(() => playlists.filter((p) => String(p.folderId) === String(folder._id)), [playlists, folder._id]);

  useGSAP(
    () => {
      if (!bodyRef.current) return;
      if (open) {
        gsap.fromTo(bodyRef.current, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.2, ease: 'power2.out' });
      }
    },
    { dependencies: [open] }
  );

  async function deleteFolder() {
    try {
      await api.delete(`/library/folders/${folder._id}`);
      qc.invalidateQueries({ queryKey: ['library'] });
      toast.success('Folder removed (playlists moved up)');
    } catch {
      toast.error('Could not delete folder');
    }
  }

  return (
    <div>
      <div
        className="group flex items-center gap-1 py-1.5 pr-1 rounded-lg hover:bg-white/[0.04] text-sm text-[#C8CDD8] transition-colors"
        style={{ paddingLeft: `${depth * 12 + 4}px` }}
      >
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 flex-1 min-w-0 text-left">
          <ChevronRight size={12} className={cn('text-[#6C7382] transition-transform duration-150 shrink-0', open && 'rotate-90')} />
          {open ? <FolderOpen size={14} className="text-[#9CA3B2] shrink-0" /> : <Folder size={14} className="text-[#9CA3B2] shrink-0" />}
          <span className="truncate text-[13px] font-medium">{folder.name}</span>
          <span className="text-[11px] text-[#6C7382] ml-auto tabular-nums">{childPlaylists.length + childFolders.length}</span>
        </button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label="Folder options"
              className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#6C7382] hover:text-white hover:bg-white/10"
            >
              <MoreHorizontal size={14} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F1F3F6]">
              <DropdownMenu.Item
                onSelect={() => openModal('createPlaylist', { folderId: folder._id })}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
              >
                <Plus size={13} /> New Playlist Here
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => openModal('createFolder', { parentId: folder._id })}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
              >
                <FolderPlus size={13} /> New Subfolder
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={deleteFolder}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#D96B78]/15 text-[#F3A5AE] cursor-pointer outline-none"
              >
                <Trash2 size={13} /> Delete Folder
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {open && (
        <div ref={bodyRef} className="overflow-hidden">
          {childFolders.map((cf) => (
            <FolderNode key={cf._id} folder={cf} allFolders={allFolders} playlists={playlists} depth={depth + 1} />
          ))}
          {childPlaylists.map((pl) => (
            <PlaylistRow key={pl._id} playlist={pl} depth={depth + 1} folders={allFolders} />
          ))}
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const { data: lib } = useLibrary();
  const logout = useAuthStore((s) => s.logout);
  const openModal = useUIStore((s) => s.openModal);
  const sidebarFilter = useUIStore((s) => s.sidebarFilter);
  const setSidebarFilter = useUIStore((s) => s.setSidebarFilter);
  const sidebarTagId = useUIStore((s) => s.sidebarTagId);
  const setSidebarTagId = useUIStore((s) => s.setSidebarTagId);

  const [playlistsOpen, setPlaylistsOpen] = useState(true);

  const folders = lib?.folders || [];
  const allPlaylists = lib?.playlists || [];
  const tags = lib?.tags || [];

  const filteredPlaylists = useMemo(() => {
    return allPlaylists.filter((p) => {
      if (sidebarFilter === 'smart' && p.type !== 'smart') return false;
      if (sidebarFilter === 'shared' && !p.isCollaborative && !p.sharedWithMe) return false;
      if (sidebarFilter === 'playlists' && p.type === 'smart') return false;
      if (sidebarTagId && !(p.tagIds || []).map(String).includes(sidebarTagId)) return false;
      return true;
    });
  }, [allPlaylists, sidebarFilter, sidebarTagId]);

  const rootFolders = useMemo(() => folders.filter((f) => !f.parentId), [folders]);
  const rootPlaylists = useMemo(
    () => filteredPlaylists.filter((p) => !p.folderId || sidebarFilter !== 'all' || sidebarTagId),
    [filteredPlaylists, sidebarFilter, sidebarTagId]
  );

  const navLinkClass = ({ isActive }) =>
    cn(
      'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors',
      isActive ? 'bg-[#272B34] text-white' : 'text-[#9DA3AE] hover:text-white hover:bg-white/[0.04]'
    );

  return (
    <aside className="hidden md:flex flex-col w-[248px] shrink-0 studio-panel p-4 h-full select-none">
      {/* Classic Professional Wordmark */}
      <NavLink to="/" className="flex items-center justify-center gap-2 py-2 mb-4">
        <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
        <span className="font-display font-bold text-lg tracking-tight text-[#F3F4F6]">Resonance</span>
      </NavLink>

      {/* Primary Navigation */}
      <nav className="space-y-1">
        <NavLink to="/" end className={navLinkClass}>
          <Home size={17} strokeWidth={1.75} />
          Home
        </NavLink>
        <NavLink to="/search" className={navLinkClass}>
          <LayoutGrid size={17} strokeWidth={1.75} />
          Categories
        </NavLink>
        <NavLink to="/library" className={navLinkClass}>
          <Heart size={17} strokeWidth={1.75} />
          <span>Liked &amp; Library</span>
          <span className="ml-auto text-[11px] text-[#6C7382] tabular-nums">{lib?.likedCount ?? 0}</span>
        </NavLink>
        <NavLink to="/history" className={navLinkClass}>
          <History size={17} strokeWidth={1.75} />
          Queue History
        </NavLink>
        <NavLink to="/smart-playlist/new" className={navLinkClass}>
          <Sparkles size={17} strokeWidth={1.75} />
          Smart Rules
        </NavLink>
      </nav>

      {/* Playlists & Nested Folders */}
      <div className="mt-5 pt-4 border-t border-white/[0.06] flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-1 mb-2">
          <button
            type="button"
            onClick={() => setPlaylistsOpen((o) => !o)}
            className="flex items-center gap-2 text-[13px] font-semibold text-[#F1F3F6] hover:text-white"
          >
            <ListMusic size={16} strokeWidth={1.75} className="text-[#9CA3B2]" />
            <span>Playlists</span>
            <ChevronDown size={13} className={cn('text-[#6C7382] transition-transform', !playlistsOpen && '-rotate-90')} />
          </button>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Manage Tags"
              onClick={() => openModal('manageTags', true)}
              className="p-1 rounded-md text-[#6C7382] hover:text-white hover:bg-white/[0.06]"
            >
              <Tag size={13} />
            </button>
            <button
              type="button"
              title="New Folder"
              onClick={() => openModal('createFolder', { parentId: null })}
              className="p-1 rounded-md text-[#6C7382] hover:text-white hover:bg-white/[0.06]"
            >
              <FolderPlus size={13} />
            </button>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  title="New Playlist"
                  className="p-1 rounded-md text-[#6B7280] hover:text-[#60A5FA] hover:bg-white/[0.06]"
                >
                  <Plus size={14} />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F4F6]">
                  <DropdownMenu.Item
                    onSelect={() => openModal('createPlaylist', {})}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
                  >
                    <Plus size={14} className="text-[#3B82F6]" /> New Playlist
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild>
                    <NavLink
                      to="/smart-playlist/new"
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
                    >
                      <Sparkles size={14} className="text-[#60A5FA]" /> New Smart Playlist
                    </NavLink>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => openModal('createFolder', { parentId: null })}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
                  >
                    <FolderPlus size={14} className="text-[#9DA3AE]" /> New Folder
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </div>

        {playlistsOpen && (
          <>
            {/* Subtle filter pills */}
            <div className="flex gap-1 px-1 mb-2 overflow-x-auto pb-0.5">
              {[
                ['all', 'All'],
                ['playlists', 'Lists'],
                ['smart', 'Smart'],
                ['shared', 'Shared'],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSidebarFilter(k)}
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors shrink-0',
                    sidebarFilter === k ? 'bg-[#3B82F6] text-white' : 'bg-white/[0.05] text-[#9DA3AE] hover:text-white'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {tags.length > 0 && (
              <div className="flex gap-1 px-1 mb-2 overflow-x-auto pb-0.5">
                {tags.map((tag) => (
                  <button
                    key={tag._id}
                    type="button"
                    onClick={() => setSidebarTagId(String(tag._id))}
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors shrink-0',
                      sidebarTagId === String(tag._id)
                        ? 'bg-[#3B82F6]/20 border-[#3B82F6] text-[#93C5FD]'
                        : 'border-white/[0.08] text-[#6B7280] hover:text-[#9DA3AE]'
                    )}
                  >
                    #{tag.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
              {sidebarFilter === 'all' &&
                !sidebarTagId &&
                rootFolders.map((folder) => (
                  <FolderNode key={folder._id} folder={folder} allFolders={folders} playlists={filteredPlaylists} />
                ))}
              {rootPlaylists.map((pl) => (
                <PlaylistRow key={pl._id} playlist={pl} folders={folders} />
              ))}
              {!rootFolders.length && !rootPlaylists.length && (
                <p className="text-xs text-[#6C7382] text-center py-6">No playlists match.</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Bottom Logout matching reference */}
      <button
        type="button"
        onClick={logout}
        className="mt-3 pt-3 border-t border-white/[0.06] flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium text-[#9CA3B2] hover:text-white hover:bg-white/[0.04] transition-colors"
      >
        <LogOut size={16} strokeWidth={1.75} />
        Logout
      </button>
    </aside>
  );
}
