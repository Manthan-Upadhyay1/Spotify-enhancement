import 'dotenv/config';

const rawNodeEnv = process.env.NODE_ENV || 'development';
const rawOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (process.env.RAILWAY_PUBLIC_DOMAIN) {
  rawOrigins.push(`https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim()}`);
}
if (process.env.RENDER_EXTERNAL_URL) {
  rawOrigins.push(process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, ''));
}
if (rawNodeEnv !== 'production' && !rawOrigins.includes('http://localhost:5173')) {
  rawOrigins.push('http://localhost:5173');
}

export const env = {
  NODE_ENV: rawNodeEnv,
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/resonance',
  CLIENT_ORIGIN: rawOrigins[0] || 'http://localhost:5173',
  ALLOWED_ORIGINS: Array.from(new Set(rawOrigins)),
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
  ACCESS_TTL: process.env.ACCESS_TTL || '15m',
  REFRESH_TTL_DAYS: Number(process.env.REFRESH_TTL_DAYS) || 7,
  MEDIA_BASE_URL: (process.env.MEDIA_BASE_URL || '').replace(/\/+$/, ''),
  AUTO_SEED_IF_EMPTY:
    process.env.AUTO_SEED_IF_EMPTY !== undefined
      ? process.env.AUTO_SEED_IF_EMPTY === 'true'
      : rawNodeEnv === 'production',
  CROSS_SITE_COOKIES: process.env.CROSS_SITE_COOKIES === 'true',
  BUCKET_ENDPOINT: process.env.BUCKET_ENDPOINT || process.env.AWS_ENDPOINT_URL || '',
  BUCKET_NAME: process.env.BUCKET_NAME || process.env.AWS_S3_BUCKET_NAME || '',
  BUCKET_REGION: process.env.BUCKET_REGION || process.env.AWS_DEFAULT_REGION || 'auto',
  BUCKET_ACCESS_KEY_ID: process.env.BUCKET_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID || '',
  BUCKET_SECRET_ACCESS_KEY: process.env.BUCKET_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY || '',
  BUCKET_URL_STYLE: process.env.BUCKET_URL_STYLE || process.env.AWS_S3_URL_STYLE || 'path',
};

export const isProd = env.NODE_ENV === 'production';

export function isOriginAllowed(origin) {
  if (!origin) return true;
  if (env.ALLOWED_ORIGINS.includes('*')) return true;
  if (env.ALLOWED_ORIGINS.includes(origin)) return true;
  if (process.env.RAILWAY_PUBLIC_DOMAIN && origin === `https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim()}`) {
    return true;
  }
  return !isProd && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
}
