import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MEDIA_DIR = path.resolve(__dirname, '../../media');

async function uploadMedia() {
  if (!env.BUCKET_ENDPOINT || !env.BUCKET_NAME || !env.BUCKET_ACCESS_KEY_ID || !env.BUCKET_SECRET_ACCESS_KEY) {
    throw new Error('Missing S3 bucket env vars (BUCKET_ENDPOINT / AWS_ENDPOINT_URL, BUCKET_NAME / AWS_S3_BUCKET_NAME, BUCKET_ACCESS_KEY_ID, BUCKET_SECRET_ACCESS_KEY)');
  }

  const s3 = new S3Client({
    region: env.BUCKET_REGION || 'auto',
    endpoint: env.BUCKET_ENDPOINT,
    forcePathStyle: env.BUCKET_URL_STYLE === 'path',
    credentials: {
      accessKeyId: env.BUCKET_ACCESS_KEY_ID,
      secretAccessKey: env.BUCKET_SECRET_ACCESS_KEY,
    },
  });

  const files = fs.readdirSync(MEDIA_DIR).filter((f) => /\.(mp3|wav|ogg)$/i.test(f));
  let uploaded = 0;
  let skipped = 0;

  for (const file of files) {
    const full = path.join(MEDIA_DIR, file);
    const size = fs.statSync(full).size;
    try {
      const head = await s3.send(new HeadObjectCommand({ Bucket: env.BUCKET_NAME, Key: file }));
      if (Number(head.ContentLength) === size) {
        skipped += 1;
        console.log(`[skip] ${file} (${size} bytes already uploaded)`);
        continue;
      }
    } catch {
      // Object not yet uploaded
    }

    const ext = path.extname(file).toLowerCase();
    const contentType = ext === '.wav' ? 'audio/wav' : ext === '.ogg' ? 'audio/ogg' : 'audio/mpeg';
    await s3.send(
      new PutObjectCommand({
        Bucket: env.BUCKET_NAME,
        Key: file,
        Body: fs.createReadStream(full),
        ContentLength: size,
        ContentType: contentType,
      })
    );
    uploaded += 1;
    console.log(`[uploaded ${uploaded}] ${file} (${(size / (1024 * 1024)).toFixed(1)} MB)`);
  }

  console.log(`[done] uploaded=${uploaded}, skipped=${skipped}, total=${files.length}`);
}

uploadMedia().catch((err) => {
  console.error('[upload] failed:', err.message);
  process.exit(1);
});
