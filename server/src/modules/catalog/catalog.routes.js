import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Album, Artist, Track } from '../../models/index.js';
import { ApiError, asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { decorateTracks, TRACK_LIST_FIELDS } from '../../services/track.service.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MEDIA_DIR = path.resolve(__dirname, '../../../media');

router.get(
  '/tracks/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const track = await Track.findById(req.params.id).select(TRACK_LIST_FIELDS).lean();
    if (!track) throw ApiError.notFound('Track not found');
    const [decorated] = await decorateTracks(req.user.id, [track]);
    res.json({ track: decorated });
  })
);

router.get(
  '/albums/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const album = await Album.findById(req.params.id).lean();
    if (!album) throw ApiError.notFound('Album not found');
    const tracks = await Track.find({ albumId: album._id }).select(TRACK_LIST_FIELDS).sort({ trackNumber: 1 }).lean();
    const more = await Album.find({ artistId: album.artistId, _id: { $ne: album._id } }).limit(8).lean();
    res.json({ album, tracks: await decorateTracks(req.user.id, tracks), moreByArtist: more });
  })
);

router.get(
  '/artists/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const artist = await Artist.findById(req.params.id).lean();
    if (!artist) throw ApiError.notFound('Artist not found');
    const [top, albums] = await Promise.all([
      Track.find({ artistIds: artist._id }).select(TRACK_LIST_FIELDS).sort({ playCount: -1 }).limit(10).lean(),
      Album.find({ artistId: artist._id }).sort({ releaseDate: -1 }).lean(),
    ]);
    res.json({ artist, topTracks: await decorateTracks(req.user.id, top), albums });
  })
);

/**
 * Audio streaming. Remote URLs are redirected (CDN); local files under /server/media
 * are streamed with HTTP Range (206 Partial Content) support for fast seeking.
 */
router.get(
  '/stream/:id',
  asyncHandler(async (req, res) => {
    const track = await Track.findById(req.params.id).select('audioUrl').lean();
    if (!track?.audioUrl) throw ApiError.notFound('Audio not found');
    if (/^https?:\/\//.test(track.audioUrl)) return res.redirect(302, track.audioUrl);

    const filePath = path.join(MEDIA_DIR, path.basename(track.audioUrl));
    if (!fs.existsSync(filePath)) throw ApiError.notFound('Audio file missing');
    const ext = path.extname(filePath).toLowerCase();
    const contentType = ext === '.wav' ? 'audio/wav' : ext === '.ogg' ? 'audio/ogg' : 'audio/mpeg';
    const { size } = fs.statSync(filePath);
    const range = req.headers.range;
    if (!range) {
      res.writeHead(200, { 'Content-Length': size, 'Content-Type': contentType, 'Accept-Ranges': 'bytes' });
      return fs.createReadStream(filePath).pipe(res);
    }
    const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
    const start = Number(startStr);
    const end = endStr ? Number(endStr) : Math.min(start + 1024 * 1024, size - 1);
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
    });
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  })
);

export default router;
