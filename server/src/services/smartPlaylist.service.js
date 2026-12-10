import { z } from 'zod';
import { LibraryItem, Track } from '../models/index.js';
import { escapeRegex } from '../utils/http.js';
import { TRACK_LIST_FIELDS } from './track.service.js';

/**
 * Smart playlist rule engine.
 * Rules are compiled into a MongoDB filter using a strict WHITELIST of fields and
 * operators (never pass user input straight into a query → prevents NoSQL injection).
 */
export const FIELD_DEFS = {
  bpm: { path: 'audioFeatures.bpm', kind: 'number', ops: ['lt', 'gt', 'between'] },
  energy: { path: 'audioFeatures.energy', kind: 'number', ops: ['lt', 'gt', 'between'] },
  valence: { path: 'audioFeatures.valence', kind: 'number', ops: ['lt', 'gt', 'between'] },
  releaseYear: { path: 'releaseYear', kind: 'number', ops: ['is', 'lt', 'gt', 'between'] },
  durationMin: { path: 'durationMs', kind: 'number', ops: ['lt', 'gt'], scale: 60000 },
  mood: { path: 'moods', kind: 'enum', ops: ['is', 'isNot'] },
  genre: { path: 'genres', kind: 'enum', ops: ['is', 'isNot'] },
  artist: { path: 'artistNames', kind: 'text', ops: ['contains', 'is'] },
  tag: { kind: 'library', ops: ['is', 'isNot'] },
  savedWithinDays: { kind: 'library', ops: ['lt'] },
};

export const ruleSchema = z.object({
  field: z.enum(Object.keys(FIELD_DEFS)),
  operator: z.enum(['is', 'isNot', 'lt', 'gt', 'between', 'contains']),
  value: z.union([z.string().max(60), z.number(), z.tuple([z.number(), z.number()])]),
});

export const smartRulesSchema = z.object({
  match: z.enum(['all', 'any']).default('all'),
  scope: z.enum(['library', 'catalog']).default('library'),
  rules: z.array(ruleSchema).min(1).max(12),
  limit: z.number().int().min(1).max(500).default(100),
  sortBy: z.enum(['title', 'releaseYear', 'bpm', 'energy', 'recent']).default('title'),
});

async function compileRule(rule, userId) {
  const def = FIELD_DEFS[rule.field];
  if (!def || !def.ops.includes(rule.operator)) return null;

  if (def.kind === 'library') {
    const q = { userId, itemType: 'track' };
    if (rule.field === 'tag') q.tagIds = rule.value;
    if (rule.field === 'savedWithinDays') q.savedAt = { $gte: new Date(Date.now() - Number(rule.value) * 86400000) };
    const ids = (await LibraryItem.find(q).select('itemId').lean()).map((i) => i.itemId);
    return rule.operator === 'isNot' ? { _id: { $nin: ids } } : { _id: { $in: ids } };
  }

  const scale = def.scale || 1;
  const v = rule.value;
  switch (rule.operator) {
    case 'is':
      return def.kind === 'text' ? { [def.path]: new RegExp(`^${escapeRegex(String(v))}$`, 'i') } : { [def.path]: v };
    case 'isNot':
      return { [def.path]: { $ne: v } };
    case 'contains':
      return { [def.path]: new RegExp(escapeRegex(String(v)), 'i') };
    case 'lt':
      return { [def.path]: { $lt: Number(v) * scale } };
    case 'gt':
      return { [def.path]: { $gt: Number(v) * scale } };
    case 'between': {
      const [a, b] = Array.isArray(v) ? v : [0, 0];
      return { [def.path]: { $gte: Math.min(a, b) * scale, $lte: Math.max(a, b) * scale } };
    }
    default:
      return null;
  }
}

const SORTS = {
  title: { title: 1 },
  releaseYear: { releaseYear: -1 },
  bpm: { 'audioFeatures.bpm': 1 },
  energy: { 'audioFeatures.energy': -1 },
  recent: { createdAt: -1 },
};

export async function evaluateSmartRules(smartRules, userId) {
  const conditions = (await Promise.all(smartRules.rules.map((r) => compileRule(r, userId)))).filter(Boolean);
  const filter = {};
  if (conditions.length) filter[smartRules.match === 'any' ? '$or' : '$and'] = conditions;
  if (smartRules.scope === 'library') {
    const liked = (await LibraryItem.find({ userId, itemType: 'track' }).select('itemId').lean()).map((i) => i.itemId);
    filter.$and = [...(filter.$and || []), { _id: { $in: liked } }];
  }
  return Track.find(filter)
    .select(TRACK_LIST_FIELDS)
    .sort(SORTS[smartRules.sortBy] || SORTS.title)
    .limit(smartRules.limit || 100)
    .lean();
}
