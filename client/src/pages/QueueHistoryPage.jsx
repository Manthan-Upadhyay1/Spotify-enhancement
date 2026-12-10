import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, History, ListPlus, Play, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { formatRelativeTime } from '../lib/format.js';
import { usePlayerStore } from '../store/playerStore.js';
import { Artwork } from '../components/common/Artwork.jsx';

export function QueueHistoryPage() {
  const qc = useQueryClient();
  const restoreHistorySession = usePlayerStore((s) => s.restoreHistorySession);
  const saveQueueSnapshot = usePlayerStore((s) => s.saveQueueSnapshot);

  const { data, isLoading } = useQuery({
    queryKey: ['queue-history'],
    queryFn: async () => (await api.get('/queue/history')).data,
  });

  async function saveAsPlaylist(sess) {
    try {
      const { data: res } = await api.post('/playlists', {
        name: sess.label || 'Restored Queue',
        description: `Saved from Queue History (${sess.tracks.length} tracks)`,
        trackIds: sess.tracks.map((t) => t._id),
      });
      qc.invalidateQueries({ queryKey: ['library'] });
      toast.success(`Created playlist “${res.playlist.name}”`);
    } catch {
      toast.error('Could not create playlist');
    }
  }

  async function deleteEntry(id) {
    await api.delete(`/queue/history/${id}`);
    qc.invalidateQueries({ queryKey: ['queue-history'] });
    toast.success('Removed snapshot');
  }

  const sessions = data?.sessions || [];

  return (
    <div className="space-y-6 pb-8 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#1E293B] border border-[#3B82F6]/30 flex items-center justify-center text-[#93C5FD]">
            <History size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">Queue History</h1>
            <p className="text-xs text-[#9DA3AE]">
              Auto-saved &amp; manual session snapshots. Never lose a curated listening queue again.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await saveQueueSnapshot();
            qc.invalidateQueries({ queryKey: ['queue-history'] });
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-[#273549] border border-[#3B82F6]/35 text-xs font-semibold text-[#93C5FD]"
        >
          <BookmarkPlus size={14} /> Snapshot Current Queue
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-[#6B7280]">Loading session snapshots...</p>
      ) : sessions.length === 0 ? (
        <div className="studio-panel p-10 text-center text-sm text-[#6B7280]">
          No queue snapshots yet. Save your active queue from the right panel or replace a protected queue to see it here.
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => (
            <div key={s._id} className="studio-panel p-4 space-y-3 bg-[#15171C] hover:border-white/15 transition-colors">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">{s.label}</h3>
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                        s.reason === 'replaced'
                          ? 'bg-[#D99B4E]/15 text-[#E8BA7A]'
                          : 'bg-[#1E293B] text-[#93C5FD]'
                      }`}
                    >
                      {s.reason === 'replaced' ? 'Protected Auto-Save' : 'Snapshot'}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {s.tracks.length} tracks · {s.contextName ? `From “${s.contextName}” · ` : ''}
                    {formatRelativeTime(s.endedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => restoreHistorySession(s.tracks, s.label)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold"
                  >
                    <Play size={12} fill="currentColor" /> Restore Queue
                  </button>
                  <button
                    type="button"
                    onClick={() => saveAsPlaylist(s)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#F3F4F6]"
                  >
                    <ListPlus size={13} /> Save Playlist
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEntry(s._id)}
                    className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#D96B78]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {s.tracks.slice(0, 6).map((t, i) => (
                  <div key={`${t._id}-${i}`} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                    <Artwork cover={t.cover} size="xs" className="w-6 h-6 rounded" />
                    <span className="text-xs text-[#D1D8E3] max-w-[140px] truncate">{t.title}</span>
                  </div>
                ))}
                {s.tracks.length > 6 && (
                  <span className="self-center text-xs text-[#748091] pl-1">+{s.tracks.length - 6} more</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
