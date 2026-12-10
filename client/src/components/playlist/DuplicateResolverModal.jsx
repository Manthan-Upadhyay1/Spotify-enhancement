import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../lib/api.js';
import { formatDuration } from '../../lib/format.js';
import { Modal } from '../common/Modal.jsx';
import { Artwork } from '../common/Artwork.jsx';
import { showUndoToast } from '../common/UndoToast.jsx';

export function DuplicateResolverModal({ open, onOpenChange, playlistId }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['playlist-dups', playlistId],
    queryFn: async () => (await api.get(`/playlists/${playlistId}/duplicates`)).data,
    enabled: open && Boolean(playlistId),
  });

  const [removeIds, setRemoveIds] = useState(new Set());
  const groups = data?.groups || [];

  // Pre-select all extra copies (keep first copy in each group)
  useEffect(() => {
    if (!groups.length) {
      setRemoveIds(new Set());
      return;
    }
    const next = new Set();
    for (const g of groups) {
      g.items.slice(1).forEach((it) => next.add(String(it.itemId)));
    }
    setRemoveIds(next);
  }, [data]);

  function toggleRemove(id) {
    setRemoveIds((prev) => {
      const next = new Set(prev);
      if (next.has(String(id))) next.delete(String(id));
      else next.add(String(id));
      return next;
    });
  }

  async function cleanSelected() {
    const ids = [...removeIds];
    if (!ids.length) return;
    try {
      const { data: res } = await api.post(`/playlists/${playlistId}/dedupe`, { itemIds: ids });
      qc.invalidateQueries({ queryKey: ['playlist', playlistId] });
      qc.invalidateQueries({ queryKey: ['playlist-dups', playlistId] });
      qc.invalidateQueries({ queryKey: ['library'] });
      onOpenChange(false);
      showUndoToast({ actionId: res.actionId, summary: res.summary, queryClient: qc });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not clean duplicates');
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Duplicate & Version Inspector"
      description="Detects exact repeats as well as alternate versions sharing the same ISRC."
      maxWidth="max-w-xl"
    >
      {isLoading ? (
        <p className="text-sm text-[#A1ABB8] py-8 text-center">Scanning playlist...</p>
      ) : groups.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <CheckCircle2 size={36} className="mx-auto text-[#3B82F6]" />
          <p className="text-sm font-semibold text-white">No duplicates found!</p>
          <p className="text-xs text-[#6B7280]">Every track in this playlist is unique.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="max-h-80 overflow-y-auto space-y-3 pr-1">
            {groups.map((g, gi) => (
              <div key={gi} className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#FBBF24] inline-flex items-center gap-1.5">
                    <Sparkles size={13} />
                    {g.kind === 'exact' ? 'Exact Duplicate' : 'Alternate Version (Same ISRC)'}
                  </span>
                  <span className="text-[#748091]">{g.items.length} copies</span>
                </div>

                {g.items.map((it, idx) => {
                  const marked = removeIds.has(String(it.itemId));
                  return (
                    <label
                      key={it.itemId}
                      className="flex items-center gap-3 p-2 rounded-lg bg-[#0F1115]/70 cursor-pointer hover:bg-[#0F1115]"
                    >
                      <input
                        type="checkbox"
                        checked={marked}
                        onChange={() => toggleRemove(it.itemId)}
                        className="accent-[#D96B78] w-4 h-4"
                      />
                      <Artwork cover={it.track.cover} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#F1F3F6] truncate">
                          {it.track.title}{' '}
                          {it.track.versionLabel && (
                            <span className="text-[#93C5FD]">({it.track.versionLabel})</span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#6B7280]">
                          {idx === 0 ? 'Original copy' : 'Extra copy'} · {formatDuration(it.track.durationMs)}
                        </p>
                      </div>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${marked ? 'bg-[#D96B78]/20 text-[#F3A5AE]' : 'bg-[#3B82F6]/20 text-[#93C5FD]'}`}>
                        {marked ? 'Remove' : 'Keep'}
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[#A1ABB8]">{removeIds.size} item(s) marked for removal (undoable)</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => onOpenChange(false)} className="px-4 py-2 rounded-xl text-sm text-[#A1ABB8] hover:text-white">
                Cancel
              </button>
              <button
                type="button"
                disabled={!removeIds.size}
                onClick={cleanSelected}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-[#D96B78] hover:bg-[#E27D89] text-white disabled:opacity-40"
              >
                <Trash2 size={14} /> Clean {removeIds.size} Duplicate{removeIds.size === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
