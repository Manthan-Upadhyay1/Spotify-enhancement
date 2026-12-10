import { PlaybackSession } from '../models/index.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { applyQueueUpdate, queueStateZ } from '../services/queue.service.js';
import { setIO } from './realtime.js';

/** In-memory active sockets per user: Map<userId, Map<socketId, { deviceId, name, type, connectedAt }>> */
const activeDevices = new Map();

function listDevices(userId) {
  const m = activeDevices.get(String(userId));
  return m ? [...m.values()] : [];
}

export function initSockets(io) {
  setIO(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Missing auth token'));
    try {
      const payload = verifyAccessToken(token);
      socket.user = { id: String(payload.sub), username: payload.username };
      return next();
    } catch {
      return next(new Error('Invalid auth token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    const room = `user:${userId}`;
    socket.join(room);

    socket.on('session:join', async (info = {}, ack) => {
      const device = {
        deviceId: String(info.deviceId || socket.id).slice(0, 64),
        name: String(info.name || 'Web Browser').slice(0, 60),
        type: String(info.type || 'web').slice(0, 20),
        connectedAt: new Date().toISOString(),
      };
      socket.deviceId = device.deviceId;
      if (!activeDevices.has(userId)) activeDevices.set(userId, new Map());
      activeDevices.get(userId).set(socket.id, device);

      const session = await PlaybackSession.findOne({ userId });
      if (session) {
        const others = session.devices.filter((d) => d.deviceId !== device.deviceId);
        session.devices = [...others, { deviceId: device.deviceId, name: device.name, type: device.type, lastSeen: new Date() }].slice(-10);
        if (!session.activeDeviceId) session.activeDeviceId = device.deviceId;
        await session.save();
      }

      const devices = listDevices(userId);
      io.to(room).emit('devices:list', { devices, activeDeviceId: session?.activeDeviceId ?? device.deviceId });
      if (typeof ack === 'function') ack({ ok: true, devices, activeDeviceId: session?.activeDeviceId ?? device.deviceId });
    });

    socket.on('queue:update', async (payload = {}, ack) => {
      try {
        const { baseVersion, state, deviceId } = payload;
        const parsed = queueStateZ.parse(state || {});
        const result = await applyQueueUpdate(userId, Number(baseVersion ?? 0), parsed);
        if (!result.ok) {
          if (typeof ack === 'function') ack(result);
          return;
        }
        if (typeof ack === 'function') ack({ ok: true, version: result.version });
        socket.to(room).emit('queue:sync', {
          version: result.version,
          state: parsed,
          origin: deviceId || socket.deviceId,
        });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('player:state', async (payload = {}) => {
      const { isPlaying, positionMs, deviceId } = payload;
      const patch = {};
      if (typeof isPlaying === 'boolean') patch.isPlaying = isPlaying;
      if (typeof positionMs === 'number' && positionMs >= 0) patch.positionMs = positionMs;
      if (Object.keys(patch).length) {
        await PlaybackSession.updateOne({ userId }, { $set: patch }).catch(() => {});
        socket.to(room).emit('player:state', { ...patch, origin: deviceId || socket.deviceId });
      }
    });

    socket.on('device:transfer', async ({ targetDeviceId } = {}, ack) => {
      if (!targetDeviceId) return;
      await PlaybackSession.updateOne({ userId }, { $set: { activeDeviceId: targetDeviceId } });
      io.to(room).emit('device:transferred', { activeDeviceId: targetDeviceId });
      if (typeof ack === 'function') ack({ ok: true, activeDeviceId: targetDeviceId });
    });

    socket.on('disconnect', () => {
      const userMap = activeDevices.get(userId);
      if (userMap) {
        userMap.delete(socket.id);
        if (userMap.size === 0) activeDevices.delete(userId);
      }
      io.to(room).emit('devices:list', { devices: listDevices(userId) });
    });
  });
}
