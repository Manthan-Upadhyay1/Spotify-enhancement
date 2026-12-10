import * as Switch from '@radix-ui/react-switch';
import { Laptop, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { getDeviceId } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { usePlayerStore } from '../store/playerStore.js';

const DEFAULT_LAYOUT = [
  { key: 'jump-back', visible: true },
  { key: 'moods', visible: true },
  { key: 'your-playlists', visible: true },
  { key: 'made-for-you', visible: true },
  { key: 'top-albums', visible: true },
  { key: 'artists', visible: true },
  { key: 'new-releases', visible: true },
];

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const updatePreferences = useAuthStore((s) => s.updatePreferences);
  const devices = usePlayerStore((s) => s.devices);
  const activeDeviceId = usePlayerStore((s) => s.activeDeviceId);
  const transferDevice = usePlayerStore((s) => s.transferDevice);

  const prefs = user?.preferences || {};
  const selfId = getDeviceId();

  return (
    <div className="space-y-6 pb-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Settings &amp; Connected Devices</h1>
        <p className="text-xs text-[#A1ABB8] mt-1">Control queue safety, accessibility motion, and cross-device sync.</p>
      </div>

      <div className="studio-panel p-5 space-y-5 bg-[#12151B]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck size={18} className="text-[#8B7CF6] mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Queue Replacement Protection</p>
              <p className="text-xs text-[#748091]">Ask before playing a new playlist or album clears your manual Up Next queue.</p>
            </div>
          </div>
          <Switch.Root
            checked={prefs.confirmQueueReplace !== false}
            onCheckedChange={(v) => updatePreferences({ confirmQueueReplace: v })}
            className="w-10 h-6 rounded-full bg-white/15 data-[state=checked]:bg-[#1ED760] relative transition-colors shrink-0"
          >
            <Switch.Thumb className="block w-4 h-4 rounded-full bg-white translate-x-1 data-[state=checked]:translate-x-5 transition-transform" />
          </Switch.Root>
        </div>

        <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/[0.06]">
          <div className="flex items-start gap-3">
            <Sparkles size={18} className="text-[#38BDF8] mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Reduce Motion</p>
              <p className="text-xs text-[#748091]">Disables GSAP entrance staggers and fly-to-queue animations.</p>
            </div>
          </div>
          <Switch.Root
            checked={Boolean(prefs.reduceMotion)}
            onCheckedChange={(v) => updatePreferences({ reduceMotion: v })}
            className="w-10 h-6 rounded-full bg-white/15 data-[state=checked]:bg-[#1ED760] relative transition-colors shrink-0"
          >
            <Switch.Thumb className="block w-4 h-4 rounded-full bg-white translate-x-1 data-[state=checked]:translate-x-5 transition-transform" />
          </Switch.Root>
        </div>

        <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/[0.06]">
          <div>
            <p className="text-sm font-semibold text-white">Reset Home Feed Layout</p>
            <p className="text-xs text-[#748091]">Restore default order and show all sections.</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await updatePreferences({ homeLayout: DEFAULT_LAYOUT });
              toast.success('Home layout restored');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white"
          >
            <RotateCcw size={13} /> Reset
          </button>
        </div>
      </div>

      {/* Connected devices */}
      <div className="studio-panel p-5 space-y-3 bg-[#12151B]">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Laptop size={16} className="text-[#1ED760]" /> Active Browser Sessions
        </h2>
        <p className="text-xs text-[#748091]">Open another tab or browser window logged into the same user to test live WebSocket queue sync.</p>
        <div className="space-y-2 pt-1">
          {(devices.length ? devices : [{ deviceId: selfId, name: 'Current Browser', type: 'web' }]).map((d) => {
            const active = d.deviceId === activeDeviceId;
            return (
              <div key={d.deviceId} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                <div>
                  <p className="text-xs font-semibold text-white">
                    {d.name} {d.deviceId === selfId && <span className="text-[#1ED760]">(This Tab)</span>}
                  </p>
                  <p className="text-[11px] text-[#748091] font-mono">{d.deviceId}</p>
                </div>
                {active ? (
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#1ED760]/15 text-[#1ED760]">Active</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => transferDevice(d.deviceId)}
                    className="text-xs font-semibold px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white"
                  >
                    Transfer Here
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
