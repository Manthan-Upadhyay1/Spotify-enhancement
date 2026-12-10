import { toast } from 'sonner';
import { RotateCcw } from 'lucide-react';
import { api } from '../../lib/api.js';

/** Shows a toast with a real server-backed 10-second Undo action button. */
export function showUndoToast({ actionId, summary, queryClient, onUndone }) {
  if (!actionId) {
    toast.success(summary || 'Done');
    return;
  }
  const id = toast(
    <div className="flex items-center justify-between gap-4 w-full">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#F3F5F8] truncate">{summary}</p>
        <p className="text-xs text-[#748091]">Click Undo to restore</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          toast.dismiss(id);
          try {
            await api.post(`/actions/${actionId}/undo`);
            toast.success('Restored');
            queryClient?.invalidateQueries();
            onUndone?.();
          } catch (err) {
            toast.error(err.response?.data?.error || 'Could not undo');
          }
        }}
        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8B7CF6]/20 hover:bg-[#8B7CF6]/35 text-[#C4B5FD] text-xs font-semibold transition-colors border border-[#8B7CF6]/30"
      >
        <RotateCcw size={13} />
        Undo
      </button>
    </div>,
    { duration: 10000 }
  );
}
