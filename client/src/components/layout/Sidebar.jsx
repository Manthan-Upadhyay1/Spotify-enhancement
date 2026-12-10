import { useMemo, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Heart,
  History,
  Home,
  Library,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Users,
  Disc3,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api.js';
import { cn } from '../../lib/cn.js';
import { useLibrary } from '../../hooks/useLibrary.js';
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
    <div className="group flex items-center gap-1 pr-1 rounded-lg hover:bg-white/[0.05] transition-colors" style={{ paddingLeft: `${depth * 14 + 6}px` }}>
      <NavLink
        to={`/playlist/${playlist._id}`}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 py-1.5 flex-1 min-w-0 text-sm rounded-lg transition-colors',
            isActive ? 'text-[#1ED760] font-semibold' : 'text-[#A1ABB8] hover:text-[#F3F5F8]'
          )
        }
      >
        <Artwork cover={playlist.cover} size="xs" className="w-8 h-8 rounded-md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] leading-tight">{playlist.name}</span>
            {playlist.type === 'smart' && <Sparkles size={11} className="text-[#8B7CF6] shrink-0" />}
            {playlist.isCollaborative && <Users size={11} className="text-[#38BDF8] shrink-0" />}
          </div>
          <p className="text-[11px] text-[#748091] truncate">
            {playlist.type === 'smart' ? 'Smart' : playlist.sharedWithMe ? `Shared by ${playlist.ownerName}` : 'Playlist'} · {playlist.trackCount || 0}
          </p>
        </div>
      </NavLink>

      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="Playlist options"
            className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#748091] hover:text-white hover:bg-white/10 transition-opacity"
          >
            <MoreHorizontal size={14} />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
            {playlist.type === 'smart' && (
              <DropdownMenu.Item
                onSelect={() => nav(`/smart-playlist/${playlist._id}/edit`)}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
              >
                <Sparkles size={13} className="text-[#8B7CF6]" />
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
                <DropdownMenu.SubContent className="z-50 min-w-40 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
                  <DropdownMenu.Item
                    onSelect={() => moveToFolder(null)}
                    className="px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer outline-none text-[#A1ABB8]"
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
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#F43F5E]/20 text-[#FDA4AF] cursor-pointer outline-none"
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
        gsap.fromTo(bodyRef.current, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.22, ease: 'power2.out' });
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
        className="group flex items-center gap-1.5 py-1.5 pr-1 rounded-lg hover:bg-white/[0.05] text-sm text-[#D1D8E3] transition-colors"
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
      >
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 flex-1 min-w-0 text-left">
          <ChevronRight size={13} className={cn('text-[#748091] transition-transform duration-150 shrink-0', open && 'rotate-90')} />
          {open ? (
            <FolderOpen size={15} style={{ color: folder.color || '#8B7CF6' }} className="shrink-0" />
          ) : (
            <Folder size={15} style={{ color: folder.color || '#8B7CF6' }} className="shrink-0" />
          )}
          <span className="truncate text-[13px] font-medium">{folder.name}</span>
          <span className="text-[11px] text-[#748091] ml-auto tabular-nums">{childPlaylists.length + childFolders.length}</span>
        </button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label="Folder options"
              className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#748091] hover:text-white hover:bg-white/10"
            >
              <MoreHorizontal size={14} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="z-50 min-w-44 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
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
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#F43F5E]/20 text-[#FDA4AF] cursor-pointer outline-none"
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
  const openModal = useUIStore((s) => s.openModal);
  const sidebarFilter = useUIStore((s) => s.sidebarFilter);
  const setSidebarFilter = useUIStore((s) => s.setSidebarFilter);
  const sidebarTagId = useUIStore((s) => s.sidebarTagId);
  const setSidebarTagId = useUIStore((s) => s.setSidebarTagId);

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
      'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
      isActive ? 'bg-[#212733] text-white' : 'text-[#A1ABB8] hover:text-white hover:bg-white/[0.04]'
    );

  return (
    <aside className="hidden md:flex flex-col w-[276px] shrink-0 gap-2 h-full select-none">
      {/* Brand + Primary Nav */}
      <div className="studio-panel p-3 space-y-1">
        <NavLink to="/" className="flex items-center gap-2.5 px-2.5 py-2 mb-1">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1ED760] to-[#0E8F3E] flex items-center justify-center shadow-[0_0_20px_rgba(30,215,96,0.3)]">
            <Disc3 size={18} className="text-[#07140C]" strokeWidth={2.4} />
          </div>
          <div>
            <span className="font-display font-bold text-base tracking-tight text-white">Resonance</span>
            <span className="ml-1.5 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#8B7CF6]/20 text-[#C4B5FD]">
              Studio
            </span>
          </div>
        </NavLink>

        <NavLink to="/" end className={navLinkClass}>
          <Home size={18} />
          Home
        </NavLink>
        <NavLink to="/search" className={navLinkClass}>
          <Search size={18} />
          Discover &amp; Search
        </NavLink>
        <NavLink to="/library" className={navLinkClass}>
          <Heart size={18} className="text-[#1ED760]" />
          <span>Liked Songs</span>
          <span className="ml-auto text-xs text-[#748091] tabular-nums">{lib?.likedCount ?? 0}</span>
        </NavLink>
        <NavLink to="/history" className={navLinkClass}>
          <History size={18} className="text-[#38BDF8]" />
          Queue History
        </NavLink>
      </div>

      {/* Smart Library Panel */}
      <div className="studio-panel flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="px-3.5 pt-3.5 pb-2.5 border-b border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F3F5F8]">
              <Library size={16} className="text-[#A1ABB8]" />
              Your Library
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Manage Tags"
                onClick={() => openModal('manageTags', true)}
                className="p-1.5 rounded-lg text-[#A1ABB8] hover:text-[#C4B5FD] hover:bg-white/[0.06] transition-colors"
              >
                <Tag size={15} />
              </button>
              <button
                type="button"
                title="New Folder"
                onClick={() => openModal('createFolder', { parentId: null })}
                className="p-1.5 rounded-lg text-[#A1ABB8] hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                <FolderPlus size={15} />
              </button>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    title="Create Playlist or Smart Rule"
                    className="p-1.5 rounded-lg text-[#A1ABB8] hover:text-[#1ED760] hover:bg-white/[0.06] transition-colors"
                  >
                    <Plus size={16} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content className="z-50 min-w-48 studio-glass rounded-xl p-1.5 shadow-2xl text-xs text-[#F3F5F8]">
                    <DropdownMenu.Item
                      onSelect={() => openModal('createPlaylist', {})}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
                    >
                      <Plus size={14} className="text-[#1ED760]" /> New Playlist
                    </DropdownMenu.Item>
                    <DropdownMenu.Item asChild>
                      <NavLink
                        to="/smart-playlist/new"
                        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
                      >
                        <Sparkles size={14} className="text-[#8B7CF6]" /> New Smart Playlist
                      </NavLink>
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() => openModal('createFolder', { parentId: null })}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer outline-none"
                    >
                      <FolderPlus size={14} className="text-[#38BDF8]" /> New Folder
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
          </div>

          {/* Filter chips */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {[
              ['all', 'All'],
              ['playlists', 'Playlists'],
              ['smart', 'Smart'],
              ['shared', 'Shared'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSidebarFilter(k)}
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors shrink-0',
                  sidebarFilter === k ? 'bg-[#F3F5F8] text-[#0A0C0F]' : 'bg-white/[0.06] text-[#A1ABB8] hover:text-white'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {tags.length > 0 && (
            <div className="flex gap-1 overflow-x-auto pb-0.5">
              {tags.map((tag) => (
                <button
                  key={tag._id}
                  type="button"
                  onClick={() => setSidebarTagId(String(tag._id))}
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors shrink-0',
                    sidebarTagId === String(tag._id)
                      ? 'bg-[#8B7CF6]/25 border-[#8B7CF6] text-white'
                      : 'border-white/[0.08] text-[#A1ABB8] hover:border-white/20'
                  )}
                >
                  #{tag.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Folder Tree + Root Playlists */}
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {sidebarFilter === 'all' &&
            !sidebarTagId &&
            rootFolders.map((folder) => (
              <FolderNode key={folder._id} folder={folder} allFolders={folders} playlists={filteredPlaylists} />
            ))}
          {rootPlaylists.map((pl) => (
            <PlaylistRow key={pl._id} playlist={pl} folders={folders} />
          ))}
          {!rootFolders.length && !rootPlaylists.length && (
            <p className="text-xs text-[#748091] text-center py-8 px-4">No matching playlists in your library.</p>
          )}
        </div>
      </div>
    </aside>
  );
}
