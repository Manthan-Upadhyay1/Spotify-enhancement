import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Disc3, ShieldCheck, Sparkles, Layers } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../store/authStore.js';

export function AuthPage() {
  const nav = useNavigate();
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);

  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else {
        await register({ username, email, password, displayName: username });
      }
      nav('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  }

  async function demoLogin(acct = 'alex') {
    setBusy(true);
    try {
      await login(acct, 'demo1234');
      toast.success(`Signed in as ${acct}`);
      nav('/');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Demo login failed — make sure the backend & seed ran');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0D0E11] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-4xl grid md:grid-cols-[1.1fr_1fr] gap-6 items-stretch relative z-10">
        {/* Left Feature Pitch */}
        <div className="studio-panel p-8 flex flex-col justify-between bg-[#15171C]">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1E293B] border border-[#3B82F6]/40 flex items-center justify-center">
                <Disc3 size={20} className="text-[#93C5FD]" />
              </div>
              <div>
                <h1 className="font-display font-bold text-xl text-[#F3F4F6]">Resonance</h1>
                <p className="text-xs text-[#6B7280]">Classic workspace for music curation &amp; queue control</p>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex gap-3.5 items-start">
                <div className="p-2 rounded-xl bg-[#1E293B] text-[#93C5FD] shrink-0">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">Smart Library &amp; Playlist Manager</h3>
                  <p className="text-xs text-[#9DA3AE] mt-0.5 leading-relaxed">
                    Nested folders, custom #tags, rule-based smart playlists, multi-select bulk actions, duplicate detection, and 10s server-backed Undo.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 items-start">
                <div className="p-2 rounded-xl bg-white/[0.06] text-[#93C5FD] shrink-0">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">Intelligent Queue &amp; Protection</h3>
                  <p className="text-xs text-[#9DA3AE] mt-0.5 leading-relaxed">
                    Separated Up Next vs Context queues, drag-to-reorder, replace confirmation, restorable Queue History, and real-time multi-device sync.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 items-start">
                <div className="p-2 rounded-xl bg-white/[0.06] text-[#9DA3AE] shrink-0">
                  <Layers size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">Customizable Home &amp; Mood Discovery</h3>
                  <p className="text-xs text-[#9DA3AE] mt-0.5 leading-relaxed">
                    Rearrange or hide Home sections, filter by BPM, energy, mood, and search inside your own library.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#6B7280] pt-6 border-t border-white/[0.06]">
            Demo accounts: <span className="text-[#D1D5DB]">alex</span> (main library) &amp; <span className="text-[#D1D5DB]">maya</span> (collaborator) · Password: <code className="text-[#93C5FD]">demo1234</code>
          </p>
        </div>

        {/* Right Form */}
        <div className="studio-panel p-8 flex flex-col justify-center">
          <div className="flex gap-2 p-1 rounded-xl bg-[#0D0E11] border border-white/[0.06] mb-6">
            {['login', 'register'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  mode === m ? 'bg-[#1F2229] text-white' : 'text-[#6B7280] hover:text-white'
                }`}
              >
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === 'login' ? (
              <div>
                <label className="block text-xs font-medium text-[#9DA3AE] mb-1.5">Username or Email</label>
                <input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="alex@resonance.app"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#9DA3AE] mb-1.5">Username</label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="alex_studio"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#9DA3AE] mb-1.5">Email</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#9DA3AE] mb-1.5">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-white/[0.06] space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => demoLogin('alex')}
              className="w-full py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#273549] border border-[#3B82F6]/35 text-[#93C5FD] font-semibold text-xs transition-colors"
            >
              Continue as Demo User (alex)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => demoLogin('maya')}
              className="w-full py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[#9DA3AE] font-medium text-xs transition-colors"
            >
              Sign in as Collaborator (maya)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
