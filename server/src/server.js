import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env, isOriginAllowed } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSockets } from './sockets/session.socket.js';
import { seedDatabase } from './seed/seed.js';

async function main() {
  await connectDB();
  if (env.AUTO_SEED_IF_EMPTY) {
    try {
      const seeded = await seedDatabase({ onlyIfEmpty: true, manageConnection: false });
      if (seeded) console.log('[seed] initialized empty production database');
    } catch (err) {
      console.error('[seed] auto-seed check warning:', err.message);
    }
  }
  const app = createApp();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
      credentials: true,
    },
  });
  app.set('io', io);
  initSockets(io);

  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[api] listening on http://localhost:${env.PORT}`);
  });
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
