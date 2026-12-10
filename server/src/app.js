import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isOriginAllowed } from './config/env.js';
import { errorHandler, notFound } from './middleware/validate.js';
import authRoutes from './modules/auth/auth.routes.js';
import catalogRoutes from './modules/catalog/catalog.routes.js';
import homeRoutes from './modules/home/home.routes.js';
import libraryRoutes from './modules/library/library.routes.js';
import playlistRoutes from './modules/playlist/playlist.routes.js';
import queueRoutes from './modules/queue/queue.routes.js';
import searchRoutes from './modules/search/search.routes.js';
import actionRoutes from './modules/actionLog/action.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');
const CLIENT_INDEX = path.join(CLIENT_DIST_DIR, 'index.html');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: false, contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
      credentials: true,
    })
  );
  app.use(morgan('dev'));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/catalog', catalogRoutes);
  app.use('/api/home', homeRoutes);
  app.use('/api/library', libraryRoutes);
  app.use('/api/playlists', playlistRoutes);
  app.use('/api/queue', queueRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/actions', actionRoutes);

  app.use('/api', notFound);

  if (fs.existsSync(CLIENT_INDEX)) {
    app.use(
      express.static(CLIENT_DIST_DIR, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/covers/') || req.path.startsWith('/assets/')) return next();
      return res.sendFile(CLIENT_INDEX);
    });
    app.use(notFound);
  } else {
    app.use(notFound);
  }

  app.use(errorHandler);
  return app;
}
