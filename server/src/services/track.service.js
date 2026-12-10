import { LibraryItem } from '../models/index.js';

export const TRACK_LIST_FIELDS =
  'title artistNames artistIds albumId albumTitle durationMs audioUrl explicit cover audioFeatures moods genres releaseYear versionLabel isrc trackNumber';

/** Adds per-user state (liked + library tags) to plain track objects. */
export async function decorateTracks(userId, tracks) {
  if (!tracks.length) return tracks;
  const items = await LibraryItem.find({
    userId,
    itemType: 'track',
    itemId: { $in: tracks.map((t) => t._id) },
  })
    .select('itemId tagIds savedAt')
    .lean();
  const map = new Map(items.map((i) => [String(i.itemId), i]));
  return tracks.map((t) => {
    const li = map.get(String(t._id));
    return { ...t, liked: Boolean(li), libraryTagIds: li?.tagIds ?? [] };
  });
}

/** Compact snapshot used inside queue documents. */
export const toSnapshot = (t) => ({
  _id: t._id,
  title: t.title,
  artistNames: t.artistNames,
  artistIds: t.artistIds,
  albumId: t.albumId,
  albumTitle: t.albumTitle,
  durationMs: t.durationMs,
  audioUrl: t.audioUrl,
  explicit: t.explicit,
  cover: t.cover,
});
