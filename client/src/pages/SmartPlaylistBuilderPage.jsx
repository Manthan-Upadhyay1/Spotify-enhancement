import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Play, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api.js';
import { formatDuration } from '../lib/format.js';
import { useLibrary } from '../hooks/useLibrary.js';
import { usePlayerStore } from '../store/playerStore.js';
import { Artwork } from '../components/common/Artwork.jsx';

const FIELDS = [
  { key: 'mood', label: 'Mood', kind: 'mood', ops: ['is', 'isNot'], defaultOp: 'is', defaultVal: 'late-night' },
  { key: 'genre', label: 'Genre', kind: 'genre', ops: ['is', 'isNot'], defaultOp: 'is', defaultVal: 'Bollywood' },
  { key: 'bpm', label: 'Tempo (BPM)', kind: 'number', ops: ['lt', 'gt', 'between'], defaultOp: 'lt', defaultVal: 126 },
  { key: 'energy', label: 'Energy (0–100)', kind: 'number', ops: ['gt', 'lt', 'between'], defaultOp: 'gt', defaultVal: 60 },
  { key: 'valence', label: 'Positivity (0–100)', kind: 'number', ops: ['gt', 'lt', 'between'], defaultOp: 'gt', defaultVal: 50 },
  { key: 'releaseYear', label: 'Release Year', kind: 'number', ops: ['is', 'gt', 'lt', 'between'], defaultOp: 'gt', defaultVal: 2022 },
  { key: 'durationMin', label: 'Duration (min)', kind: 'number', ops: ['lt', 'gt'], defaultOp: 'lt', defaultVal: 4 },
  { key: 'artist', label: 'Artist Name', kind: 'text', ops: ['contains', 'is'], defaultOp: 'contains', defaultVal: '' },
  { key: 'tag', label: 'Library Tag', kind: 'tag', ops: ['is', 'isNot'], defaultOp: 'is', defaultVal: '' },
  { key: 'savedWithinDays', label: 'Liked Within (days)', kind: 'number', ops: ['lt'], defaultOp: 'lt', defaultVal: 30 },
];

const OP_LABELS = {
  is: 'is',
  isNot: 'is not',
  lt: 'is less than',
  gt: 'is greater than',
  between: 'is between',
  contains: 'contains',
};

export function SmartPlaylistBuilderPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: lib } = useLibrary();
  const playContext = usePlayerStore((s) => s.playContext);

  const [name, setName] = useState('Custom Smart Mix');
  const [description, setDescription] = useState('');
  const [match, setMatch] = useState('all');
  const [scope, setScope] = useState('catalog');
  const [sortBy, setSortBy] = useState('bpm');
  const [limit, setLimit] = useState(50);
  const [rules, setRules] = useState([
    { field: 'mood', operator: 'is', value: 'late-night' },
    { field: 'bpm', operator: 'lt', value: 126 },
  ]);
  const [preview, setPreview] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: facets } = useQuery({
    queryKey: ['search-facets'],
    queryFn: async () => (await api.get('/search/facets')).data,
  });

  // Load existing smart playlist when editing
  useEffect(() => {
    if (!isEdit) return;
    api.get(`/playlists/${id}`).then(({ data }) => {
      const p = data.playlist;
      setName(p.name);
      setDescription(p.description || '');
      if (p.smartRules) {
        setMatch(p.smartRules.match || 'all');
        setScope(p.smartRules.scope || 'catalog');
        setSortBy(p.smartRules.sortBy || 'title');
        setLimit(p.smartRules.limit || 50);
        if (p.smartRules.rules?.length) setRules(p.smartRules.rules);
      }
    });
  }, [id, isEdit]);

  function normalizeRules() {
    return rules
      .map((r) => {
        const def = FIELDS.find((f) => f.key === r.field);
        if (!def) return null;
        if (r.operator === 'between') {
          const arr = Array.isArray(r.value) ? r.value : [80, 120];
          return { ...r, value: [Number(arr[0]) || 0, Number(arr[1]) || 0] };
        }
        if (def.kind === 'number') return { ...r, value: Number(r.value) || 0 };
        if (!String(r.value).trim()) return null;
        return { ...r, value: String(r.value) };
      })
      .filter(Boolean);
  }

  // Live preview whenever rules change
  useEffect(() => {
    const clean = normalizeRules();
    if (!clean.length) {
      setPreview([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const { data } = await api.post('/playlists/smart/preview', {
          smartRules: { match, scope, sortBy, limit: Number(limit) || 50, rules: clean },
        });
        setPreview(data.tracks || []);
      } catch {
        // ignore invalid intermediate input
      } finally {
        setPreviewLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [rules, match, scope, sortBy, limit]);

  function changeField(idx, fieldKey) {
    const def = FIELDS.find((f) => f.key === fieldKey) || FIELDS[0];
    let val = def.defaultVal;
    if (def.kind === 'tag') val = lib?.tags?.[0]?._id || '';
    setRules((prev) => prev.map((r, i) => (i === idx ? { field: def.key, operator: def.defaultOp, value: val } : r)));
  }

  function updateRule(idx, patch) {
    setRules((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, ...patch };
        if (patch.operator === 'between' && !Array.isArray(next.value)) next.value = [80, 120];
        if (patch.operator && patch.operator !== 'between' && Array.isArray(next.value)) next.value = next.value[0];
        return next;
      })
    );
  }

  async function saveSmartPlaylist(e) {
    e.preventDefault();
    const clean = normalizeRules();
    if (!clean.length) return toast.error('Add at least one valid rule');
    setSaving(true);
    const smartRules = { match, scope, sortBy, limit: Number(limit) || 50, rules: clean };
    try {
      if (isEdit) {
        await api.patch(`/playlists/${id}`, { name: name.trim(), description: description.trim(), smartRules });
        qc.invalidateQueries();
        toast.success('Smart Playlist updated');
        nav(`/playlist/${id}`);
      } else {
        const { data } = await api.post('/playlists/smart', { name: name.trim(), description: description.trim(), smartRules });
        qc.invalidateQueries({ queryKey: ['library'] });
        toast.success('Smart Playlist created');
        nav(`/playlist/${data.playlist._id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not save Smart Playlist');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pb-8 max-w-5xl">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#1E293B] border border-[#3B82F6]/40 flex items-center justify-center text-[#93C5FD]">
          <Sparkles size={22} />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-white">{isEdit ? 'Edit Smart Playlist' : 'Smart Playlist Builder'}</h1>
          <p className="text-xs text-[#9DA3AE]">Define dynamic rules and preview matching songs in real time.</p>
        </div>
      </div>

      <form onSubmit={saveSmartPlaylist} className="grid lg:grid-cols-[1.25fr_1fr] gap-6">
        {/* Left: Rule Editor */}
        <div className="studio-panel p-5 space-y-5 bg-[#15171C]">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#9DA3AE] mb-1">Playlist Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0E11] border border-white/10 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9DA3AE] mb-1">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note about these rules"
                className="w-full px-3.5 py-2 rounded-xl bg-[#0D0E11] border border-white/10 text-xs text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#6B7280] mb-1">Match</label>
              <select
                value={match}
                onChange={(e) => setMatch(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0D0E11] border border-white/10 text-xs text-white"
              >
                <option value="all">ALL rules (AND)</option>
                <option value="any">ANY rule (OR)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#6B7280] mb-1">Source Scope</label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0D0E11] border border-white/10 text-xs text-white"
              >
                <option value="catalog">Full Catalog</option>
                <option value="library">Liked Library Only</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#6B7280] mb-1">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0D0E11] border border-white/10 text-xs text-white"
              >
                <option value="bpm">Tempo (BPM)</option>
                <option value="energy">Energy</option>
                <option value="releaseYear">Release Year</option>
                <option value="title">Title</option>
              </select>
            </div>
          </div>

          {/* Rules */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#9DA3AE]">Rules</span>
              <button
                type="button"
                onClick={() => setRules((r) => [...r, { field: 'energy', operator: 'gt', value: 70 }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#60A5FA] hover:text-white"
              >
                <Plus size={14} /> Add Rule
              </button>
            </div>

            {rules.map((rule, idx) => {
              const def = FIELDS.find((f) => f.key === rule.field) || FIELDS[0];
              return (
                <div key={idx} className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#0D0E11] border border-white/[0.07]">
                  <select
                    value={rule.field}
                    onChange={(e) => changeField(idx, e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1F2229] text-xs text-white border border-white/10"
                  >
                    {FIELDS.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={rule.operator}
                    onChange={(e) => updateRule(idx, { operator: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1F2229] text-xs text-[#93C5FD] border border-white/10"
                  >
                    {def.ops.map((op) => (
                      <option key={op} value={op}>
                        {OP_LABELS[op]}
                      </option>
                    ))}
                  </select>

                  {def.kind === 'mood' ? (
                    <select
                      value={rule.value}
                      onChange={(e) => updateRule(idx, { value: e.target.value })}
                      className="flex-1 min-w-28 px-2.5 py-1.5 rounded-lg bg-[#181C24] text-xs text-white border border-white/10"
                    >
                      {(facets?.moods || ['focus', 'chill', 'workout', 'late-night', 'upbeat', 'melancholy']).map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : def.kind === 'genre' ? (
                    <select
                      value={rule.value}
                      onChange={(e) => updateRule(idx, { value: e.target.value })}
                      className="flex-1 min-w-28 px-2.5 py-1.5 rounded-lg bg-[#181C24] text-xs text-white border border-white/10"
                    >
                      {(facets?.genres || ['Synthwave', 'Lo-Fi', 'Indie', 'Electronic', 'Ambient', 'R&B', 'Alternative', 'Jazz Hop']).map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  ) : def.kind === 'tag' ? (
                    <select
                      value={rule.value}
                      onChange={(e) => updateRule(idx, { value: e.target.value })}
                      className="flex-1 min-w-28 px-2.5 py-1.5 rounded-lg bg-[#181C24] text-xs text-white border border-white/10"
                    >
                      <option value="">Select tag...</option>
                      {(lib?.tags || []).map((t) => (
                        <option key={t._id} value={t._id}>
                          #{t.name}
                        </option>
                      ))}
                    </select>
                  ) : rule.operator === 'between' ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="number"
                        value={Array.isArray(rule.value) ? rule.value[0] : 0}
                        onChange={(e) => updateRule(idx, { value: [Number(e.target.value), Array.isArray(rule.value) ? rule.value[1] : 120] })}
                        className="w-20 px-2 py-1.5 rounded-lg bg-[#181C24] text-xs text-white border border-white/10"
                      />
                      <span className="text-xs text-[#748091]">and</span>
                      <input
                        type="number"
                        value={Array.isArray(rule.value) ? rule.value[1] : 120}
                        onChange={(e) => updateRule(idx, { value: [Array.isArray(rule.value) ? rule.value[0] : 0, Number(e.target.value)] })}
                        className="w-20 px-2 py-1.5 rounded-lg bg-[#181C24] text-xs text-white border border-white/10"
                      />
                    </div>
                  ) : (
                    <input
                      type={def.kind === 'number' ? 'number' : 'text'}
                      value={rule.value}
                      onChange={(e) => updateRule(idx, { value: e.target.value })}
                      className="flex-1 min-w-24 px-2.5 py-1.5 rounded-lg bg-[#181C24] text-xs text-white border border-white/10"
                    />
                  )}

                  <button
                    type="button"
                    disabled={rules.length <= 1}
                    onClick={() => setRules((r) => r.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-lg text-[#748091] hover:text-[#F43F5E] disabled:opacity-30"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6B7280]">Max tracks:</span>
              <input
                type="number"
                min={1}
                max={500}
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-lg bg-[#0D0E11] border border-white/10 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold text-xs disabled:opacity-50"
            >
              <Save size={14} />
              {saving ? 'Saving...' : isEdit ? 'Update Smart Playlist' : 'Create Smart Playlist'}
            </button>
          </div>
        </div>

        {/* Right: Live Preview */}
        <div className="studio-panel p-5 flex flex-col max-h-[540px]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-white">Live Match Preview</h2>
              <p className="text-[11px] text-[#6B7280]">
                {previewLoading ? 'Evaluating rules...' : `${preview.length} matching track${preview.length === 1 ? '' : 's'}`}
              </p>
            </div>
            {preview.length > 0 && (
              <button
                type="button"
                onClick={() => playContext(preview, 0, { type: 'smart', name })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold"
              >
                <Play size={12} fill="currentColor" /> Play Preview
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {preview.map((t, i) => (
              <button
                key={t._id}
                type="button"
                onClick={() => playContext(preview, i, { type: 'smart', name })}
                className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.05] text-left transition-colors"
              >
                <Artwork cover={t.cover} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#F3F5F8] truncate">{t.title}</p>
                  <p className="text-[11px] text-[#748091] truncate">
                    {t.artistNames?.join(', ')} · {t.audioFeatures?.bpm} BPM
                  </p>
                </div>
                <span className="text-[11px] text-[#748091] tabular-nums">{formatDuration(t.durationMs)}</span>
              </button>
            ))}
            {!preview.length && !previewLoading && (
              <p className="text-xs text-[#748091] text-center py-16">No tracks match the current rule combination.</p>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
