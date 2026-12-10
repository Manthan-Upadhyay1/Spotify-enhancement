import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/validate.js';
import authRoutes from './modules/auth/auth.routes.js';
import catalogRoutes from './modules/catalog/catalog.routes.js';
import homeRoutes from './modules/home/home.routes.js';
import libraryRoutes from './modules/library/library.routes.js';
import playlistRoutes from './modules/playlist/playlist.routes.js';
import queueRoutes from './modules/queue/queue.routes.js';
import searchRoutes from './modules/search/search.routes.js';
import actionRoutes from './modules/actionLog/action.routes.js';

export function createApp() {
  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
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

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
