import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Album, Artist, Track } from '../../models/index.js';
import { env } from '../../config/env.js';
import { ApiError, asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { decorateTracks, TRACK_LIST_FIELDS } from '../../services/track.service.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MEDIA_DIR = path.resolve(__dirname, '../../../media');

let cachedS3 = null;
const headMetaCache = new Map();

function getS3Client() {
  if (!env.BUCKET_NAME || !env.BUCKET_ACCESS_KEY_ID || !env.BUCKET_SECRET_ACCESS_KEY || !env.BUCKET_ENDPOINT) {
    return null;
  }
  if (!cachedS3) {
    cachedS3 = new S3Client({
      region: env.BUCKET_REGION || 'auto',
      endpoint: env.BUCKET_ENDPOINT,
      forcePathStyle: env.BUCKET_URL_STYLE === 'path',
      credentials: {
        accessKeyId: env.BUCKET_ACCESS_KEY_ID,
        secretAccessKey: env.BUCKET_SECRET_ACCESS_KEY,
      },
    });
  }
  return cachedS3;
}

function contentTypeFor(filename) {
  const ext = path.extname(filename).toLowerCase();
  return ext === '.wav' ? 'audio/wav' : ext === '.ogg' ? 'audio/ogg' : 'audio/mpeg';
}

function parseByteRange(rangeHeader, totalSize) {
  const [startStr, endStr] = rangeHeader.replace(/bytes=/, '').split('-');
  const start = Number(startStr);
  if (!Number.isFinite(start) || start < 0 || start >= totalSize) return null;
  const parsedEnd = endStr ? Number(endStr) : Math.min(start + 1024 * 1024, totalSize - 1);
  const end = Math.min(Number.isFinite(parsedEnd) ? parsedEnd : totalSize - 1, totalSize - 1);
  return start <= end ? { start, end } : null;
}

async function getBucketObjectSize(s3, key) {
  if (headMetaCache.has(key)) return headMetaCache.get(key);
  const head = await s3.send(new HeadObjectCommand({ Bucket: env.BUCKET_NAME, Key: key }));
  const size = Number(head.ContentLength || 0);
  if (size > 0) headMetaCache.set(key, size);
  return size;
}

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
 * Audio streaming. Remote URLs redirect (CDN), local files under /server/media
 * stream via HTTP Range (206 Partial Content), and cloud deployments fall back to
 * MEDIA_BASE_URL or an S3-compatible Railway Bucket.
 */
router.get(
  '/stream/:id',
  asyncHandler(async (req, res) => {
    const track = await Track.findById(req.params.id).select('audioUrl').lean();
    if (!track?.audioUrl) throw ApiError.notFound('Audio not found');
    if (/^https?:\/\//.test(track.audioUrl)) return res.redirect(302, track.audioUrl);

    const filename = path.basename(track.audioUrl);
    const contentType = contentTypeFor(filename);
    const filePath = path.join(MEDIA_DIR, filename);

    if (fs.existsSync(filePath)) {
      const { size } = fs.statSync(filePath);
      const range = req.headers.range;
      if (!range) {
        res.writeHead(200, { 'Content-Length': size, 'Content-Type': contentType, 'Accept-Ranges': 'bytes' });
        return fs.createReadStream(filePath).pipe(res);
      }
      const parsed = parseByteRange(range, size);
      if (!parsed) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` });
        return res.end();
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${parsed.start}-${parsed.end}/${size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': parsed.end - parsed.start + 1,
        'Content-Type': contentType,
      });
      return fs.createReadStream(filePath, parsed).pipe(res);
    }

    if (env.MEDIA_BASE_URL) {
      return res.redirect(302, `${env.MEDIA_BASE_URL}/${encodeURIComponent(filename)}`);
    }

    const s3 = getS3Client();
    if (s3) {
      try {
        const size = await getBucketObjectSize(s3, filename);
        if (!size) throw ApiError.notFound('Audio file missing');
        const range = req.headers.range;
        if (!range) {
          const obj = await s3.send(new GetObjectCommand({ Bucket: env.BUCKET_NAME, Key: filename }));
          res.writeHead(200, { 'Content-Length': size, 'Content-Type': contentType, 'Accept-Ranges': 'bytes' });
          const stream = obj.Body instanceof Readable ? obj.Body : Readable.fromWeb(obj.Body);
          return stream.pipe(res);
        }
        const parsed = parseByteRange(range, size);
        if (!parsed) {
          res.writeHead(416, { 'Content-Range': `bytes */${size}` });
          return res.end();
        }
        const obj = await s3.send(
          new GetObjectCommand({
            Bucket: env.BUCKET_NAME,
            Key: filename,
            Range: `bytes=${parsed.start}-${parsed.end}`,
          })
        );
        res.writeHead(206, {
          'Content-Range': `bytes ${parsed.start}-${parsed.end}/${size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': parsed.end - parsed.start + 1,
          'Content-Type': contentType,
        });
        const stream = obj.Body instanceof Readable ? obj.Body : Readable.fromWeb(obj.Body);
        return stream.pipe(res);
      } catch (err) {
        if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound' || err?.name === 'NoSuchKey') {
          throw ApiError.notFound('Audio file missing');
        }
        throw err;
      }
    }

    throw ApiError.notFound('Audio file missing');
  })
);

export default router;
