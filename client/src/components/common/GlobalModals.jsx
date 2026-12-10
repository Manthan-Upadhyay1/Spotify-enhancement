import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, FolderPlus, ListPlus, Plus, ShieldAlert, Tag as TagIcon, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api.js';
import { useLibrary } from '../../hooks/useLibrary.js';
import { useUIStore } from '../../store/uiStore.js';
import { usePlayerStore } from '../../store/playerStore.js';
import { Modal } from './Modal.jsx';
import { Artwork } from './Artwork.jsx';
import { showUndoToast } from './UndoToast.jsx';

export function GlobalModals() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data: lib } = useLibrary();
  const modals = useUIStore((s) => s.modals);
  const closeModal = useUIStore((s) => s.closeModal);

  const pendingReplace = usePlayerStore((s) => s.pendingReplace);
  const manualQueueCount = usePlayerStore((s) => s.manualQueue.length);
  const resolvePendingReplace = usePlayerStore((s) => s.resolvePendingReplace);

  /* ───── 1. Create Playlist ───── */
  const [plName, setPlName] = useState('');
  const [plDesc, setPlDesc] = useState('');
  const [plCollab, setPlCollab] = useState(false);
  const [plBusy, setPlBusy] = useState(false);

  useEffect(() => {
    if (modals.createPlaylist) {
      setPlName('');
      setPlDesc('');
      setPlCollab(false);
    }
  }, [modals.createPlaylist]);

  async function submitCreatePlaylist(e) {
    e.preventDefault();
    if (!plName.trim()) return;
    setPlBusy(true);
    try {
      const { data } = await api.post('/playlists', {
        name: plName.trim(),
        description: plDesc.trim(),
        folderId: modals.createPlaylist?.folderId || null,
        isCollaborative: plCollab,
        visibility: plCollab ? 'public' : 'private',
        trackIds: modals.createPlaylist?.trackIds || [],
      });
      qc.invalidateQueries({ queryKey: ['library'] });
      toast.success(`Created “${data.playlist.name}”`);
      closeModal('createPlaylist');
      nav(`/playlist/${data.playlist._id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create playlist');
    } finally {
      setPlBusy(false);
    }
  }

  /* ───── 2. Create Folder ───── */
  const [folderName, setFolderName] = useState('');
  const [folderColor, setFolderColor] = useState('#3B82F6');
  const [folderBusy, setFolderBusy] = useState(false);

  useEffect(() => {
    if (modals.createFolder) setFolderName('');
  }, [modals.createFolder]);

  async function submitCreateFolder(e) {
    e.preventDefault();
    if (!folderName.trim()) return;
    setFolderBusy(true);
    try {
      const { data } = await api.post('/library/folders', {
        name: folderName.trim(),
        parentId: modals.createFolder?.parentId || null,
        color: folderColor,
      });
      qc.invalidateQueries({ queryKey: ['library'] });
      toast.success(`Created folder “${data.folder.name}”`);
      closeModal('createFolder');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create folder');
    } finally {
      setFolderBusy(false);
    }
  }

  /* ───── 3. Add to Playlist + Duplicate Conflict Guard ───── */
  const [dupConflict, setDupConflict] = useState(null); // { playlistId, playlistName, trackIds, duplicates }

  useEffect(() => {
    if (!modals.addToPlaylist) setDupConflict(null);
  }, [modals.addToPlaylist]);

  async function addTracksToPlaylist(playlistId, trackIds, onDuplicate) {
    try {
      const { data } = await api.post(`/playlists/${playlistId}/items`, { trackIds, onDuplicate });
      qc.invalidateQueries({ queryKey: ['library'] });
      qc.invalidateQueries({ queryKey: ['playlist', playlistId] });
      closeModal('addToPlaylist');
      setDupConflict(null);
      if (data.actionId) {
        showUndoToast({ actionId: data.actionId, summary: data.summary, queryClient: qc });
      } else {
        toast.info(`Skipped ${data.skipped || 0} duplicate(s)`);
      }
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.details?.duplicates) {
        setDupConflict({
          playlistId,
          playlistName: err.response.data.details.playlistName,
          trackIds,
          duplicates: err.response.data.details.duplicates,
        });
      } else {
        toast.error(err.response?.data?.error || 'Could not add songs');
      }
    }
  }

  /* ───── 4. Tag Editor / Manager ───── */
  const [newTagName, setNewTagName] = useState('');
  const [selectedTags, setSelectedTags] = useState(new Set());

  useEffect(() => {
    if (modals.tagEditor) {
      setSelectedTags(new Set((modals.tagEditor.currentTagIds || []).map(String)));
    }
  }, [modals.tagEditor]);

  async function createTag(e) {
    e.preventDefault();
    if (!newTagName.trim()) return;
    try {
      const { data } = await api.post('/library/tags', { name: newTagName.trim() });
      setNewTagName('');
      qc.invalidateQueries({ queryKey: ['library'] });
      if (modals.tagEditor) {
        setSelectedTags((s) => new Set([...s, String(data.tag._id)]));
      }
      toast.success(`Tag #${data.tag.name} created`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not create tag');
    }
  }

  async function deleteTag(tagId) {
    try {
      await api.delete(`/library/tags/${tagId}`);
      qc.invalidateQueries();
      toast.success('Tag deleted');
    } catch {
      toast.error('Failed to delete tag');
    }
  }

  async function applyTagSelection() {
    const info = modals.tagEditor;
    if (!info) return;
    const allTagIds = (lib?.tags || []).map((t) => String(t._id));
    const toAdd = allTagIds.filter((id) => selectedTags.has(id));
    const toRemove = allTagIds.filter((id) => !selectedTags.has(id) && (info.currentTagIds || []).map(String).includes(id));

    try {
      if (toAdd.length) {
        await api.post('/library/tags/assign', { target: info.target, ids: info.ids, tagIds: toAdd, mode: 'add' });
      }
      if (toRemove.length) {
        await api.post('/library/tags/assign', { target: info.target, ids: info.ids, tagIds: toRemove, mode: 'remove' });
      }
      qc.invalidateQueries();
      toast.success('Updated tags');
      closeModal('tagEditor');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update tags');
    }
  }

  const editablePlaylists = (lib?.playlists || []).filter((p) => p.type !== 'smart');

  return (
    <>
      {/* 1. Create Playlist */}
      <Modal open={Boolean(modals.createPlaylist)} onOpenChange={(o) => !o && closeModal('createPlaylist')} title="Create Playlist">
        <form onSubmit={submitCreatePlaylist} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#A1ABB8] mb-1.5">Playlist Name</label>
            <input
              autoFocus
              value={plName}
              onChange={(e) => setPlName(e.target.value)}
              placeholder="e.g. Late Night Focus"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9DA3AE] mb-1.5">Description</label>
            <textarea
              rows={2}
              value={plDesc}
              onChange={(e) => setPlDesc(e.target.value)}
              placeholder="Optional mood or context note"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#3B82F6] resize-none"
            />
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#F3F4F6]">Collaborative Playlist</p>
              <p className="text-xs text-[#6B7280]">Enable track voting &amp; collaborator invites</p>
            </div>
            <input
              type="checkbox"
              checked={plCollab}
              onChange={(e) => setPlCollab(e.target.checked)}
              className="accent-[#3B82F6] w-4 h-4"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => closeModal('createPlaylist')}
              className="px-4 py-2 rounded-xl text-sm text-[#9DA3AE] hover:text-white hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={plBusy || !plName.trim()}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white disabled:opacity-50"
            >
              {plBusy ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* 2. Create Folder */}
      <Modal
        open={Boolean(modals.createFolder)}
        onOpenChange={(o) => !o && closeModal('createFolder')}
        title={modals.createFolder?.parentId ? 'Create Subfolder' : 'Create Library Folder'}
        description="Group playlists into nested folders across every device."
      >
        <form onSubmit={submitCreateFolder} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#A1ABB8] mb-1.5">Folder Name</label>
            <input
              autoFocus
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="e.g. Studio Sessions"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9DA3AE] mb-2">Folder Accent</label>
            <div className="flex gap-2.5">
              {['#3B82F6', '#60A5FA', '#94A3B8', '#64748B', '#475569', '#818CF8'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFolderColor(c)}
                  className={`w-7 h-7 rounded-full transition-transform ${folderColor === c ? 'scale-110 ring-2 ring-white' : 'opacity-70 hover:opacity-100'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => closeModal('createFolder')} className="px-4 py-2 rounded-xl text-sm text-[#9DA3AE] hover:text-white">
              Cancel
            </button>
            <button
              type="submit"
              disabled={folderBusy || !folderName.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white disabled:opacity-50"
            >
              <FolderPlus size={15} />
              {folderBusy ? 'Creating...' : 'Create Folder'}
            </button>
          </div>
        </form>
      </Modal>

      {/* 3. Add to Playlist + Duplicate Conflict Resolver */}
      <Modal
        open={Boolean(modals.addToPlaylist)}
        onOpenChange={(o) => !o && closeModal('addToPlaylist')}
        title={dupConflict ? 'Duplicate Songs Detected' : 'Add to Playlist'}
        description={
          dupConflict
            ? `Some songs are already inside “${dupConflict.playlistName}”.`
            : `Select a playlist for ${modals.addToPlaylist?.trackIds?.length || 0} track(s).`
        }
      >
        {dupConflict ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30">
              <AlertTriangle size={18} className="text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="text-xs text-[#F3F5F8] space-y-1">
                <p className="font-semibold text-[#FBBF24]">
                  {dupConflict.duplicates.length} duplicate{dupConflict.duplicates.length === 1 ? '' : 's'} found
                </p>
                <p className="text-[#A1ABB8]">Includes exact matches and alternate versions sharing the same ISRC.</p>
              </div>
            </div>
            <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
              {dupConflict.duplicates.map((d) => (
                <div key={d.trackId} className="flex items-center gap-3 p-2 rounded-xl bg-white/[0.03]">
                  <Artwork cover={d.cover} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F3F5F8] truncate">{d.title}</p>
                    <p className="text-xs text-[#A1ABB8] truncate">
                      {d.kind === 'version' ? `Same ISRC as “${d.matches}”` : 'Already in playlist'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDupConflict(null)}
                className="px-3.5 py-2 rounded-xl text-sm text-[#A1ABB8] hover:text-white hover:bg-white/5"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => addTracksToPlaylist(dupConflict.playlistId, dupConflict.trackIds, 'add')}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-white/10 hover:bg-white/15 text-[#F3F5F8]"
              >
                Add Anyway
              </button>
              <button
                type="button"
                onClick={() => addTracksToPlaylist(dupConflict.playlistId, dupConflict.trackIds, 'skip')}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white"
              >
                Skip Duplicates
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
              {editablePlaylists.map((pl) => (
                <button
                  key={pl._id}
                  type="button"
                  onClick={() => addTracksToPlaylist(pl._id, modals.addToPlaylist.trackIds)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.06] text-left transition-colors"
                >
                  <Artwork cover={pl.cover} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F3F4F6] truncate">{pl.name}</p>
                    <p className="text-xs text-[#6B7280]">{pl.trackCount || 0} songs</p>
                  </div>
                  <ListPlus size={16} className="text-[#9DA3AE]" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const trackIds = modals.addToPlaylist?.trackIds || [];
                closeModal('addToPlaylist');
                useUIStore.getState().openModal('createPlaylist', { trackIds });
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-white/15 hover:border-[#3B82F6]/60 text-sm text-[#9DA3AE] hover:text-[#60A5FA] transition-colors"
            >
              <Plus size={15} />
              New Playlist with Selected
            </button>
          </div>
        )}
      </Modal>

      {/* 4. Tag Editor / Tag Manager */}
      <Modal
        open={Boolean(modals.tagEditor || modals.manageTags)}
        onOpenChange={(o) => {
          if (!o) {
            closeModal('tagEditor');
            closeModal('manageTags');
          }
        }}
        title={modals.tagEditor ? 'Assign Tags' : 'Manage Your Tags'}
        description={
          modals.tagEditor
            ? `Tag ${modals.tagEditor.ids?.length || 1} selected item(s) for smart filtering.`
            : 'Create or remove custom #tags used across your library.'
        }
      >
        <div className="space-y-4">
          <form onSubmit={createTag} className="flex gap-2">
            <input
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="New tag name (e.g. late-coding)"
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#3B82F6]"
            />
            <button
              type="submit"
              disabled={!newTagName.trim()}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white disabled:opacity-40"
            >
              Add
            </button>
          </form>

          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
            {(lib?.tags || []).map((tag) => {
              const active = selectedTags.has(String(tag._id));
              return (
                <div key={tag._id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={() => {
                      if (!modals.tagEditor) return;
                      setSelectedTags((prev) => {
                        const next = new Set(prev);
                        if (next.has(String(tag._id))) next.delete(String(tag._id));
                        else next.add(String(tag._id));
                        return next;
                      });
                    }}
                    className="flex items-center gap-2.5 flex-1 text-left"
                  >
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />
                    <span className="text-sm font-medium text-[#F3F4F6]">#{tag.name}</span>
                    {modals.tagEditor && active && <Check size={15} className="text-[#3B82F6] ml-auto" />}
                  </button>
                  {!modals.tagEditor && (
                    <button
                      type="button"
                      onClick={() => deleteTag(tag._id)}
                      className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#D96B78] hover:bg-white/5"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
            {!lib?.tags?.length && (
              <p className="text-xs text-center text-[#6B7280] py-6">No tags yet. Create your first tag above.</p>
            )}
          </div>

          {modals.tagEditor && (
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => closeModal('tagEditor')} className="px-4 py-2 rounded-xl text-sm text-[#9DA3AE] hover:text-white">
                Cancel
              </button>
              <button
                type="button"
                onClick={applyTagSelection}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white"
              >
                <TagIcon size={14} />
                Save Tags
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* 5. Queue Protection Dialog (Enhancement B) */}
      <Modal
        open={Boolean(pendingReplace)}
        onOpenChange={(o) => !o && resolvePendingReplace('cancel')}
        title="Protect Your Up Next Queue?"
        description={`You have ${manualQueueCount} hand-picked track${manualQueueCount === 1 ? '' : 's'} in Up Next. Playing “${pendingReplace?.contextMeta?.name || 'this selection'}” would normally clear them.`}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#1E293B]/70 border border-[#3B82F6]/30">
            <ShieldAlert size={18} className="text-[#93C5FD] shrink-0 mt-0.5" />
            <p className="text-xs text-[#D1D5DB] leading-relaxed">
              Queue Protection prevents accidental session loss. You can keep your Up Next songs or archive them to Queue History before switching.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => resolvePendingReplace('keep')}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-[#3B82F6] hover:bg-[#2563EB] text-white text-center"
            >
              Keep Up Next &amp; Play New Selection
            </button>
            <button
              type="button"
              onClick={() => resolvePendingReplace('saveAndReplace')}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-[#1E293B] hover:bg-[#273549] text-[#93C5FD] border border-[#3B82F6]/35"
            >
              Save Queue to History &amp; Replace
            </button>
            <button
              type="button"
              onClick={() => resolvePendingReplace('replace')}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-medium bg-white/[0.05] hover:bg-[#D96B78]/20 text-[#9CA3B2] hover:text-[#F3A5AE]"
            >
              Replace Queue Anyway
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
