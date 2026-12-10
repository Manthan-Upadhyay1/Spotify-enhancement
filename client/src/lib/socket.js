import { io } from 'socket.io-client';
import { getAccessToken, getDeviceId } from './api.js';

let socket = null;

export function connectSocket() {
  const token = getAccessToken();
  if (!token) return null;
  if (socket && socket.connected) return socket;
  if (socket) socket.disconnect();

  socket = io('/', {
    auth: { token },
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    socket.emit('session:join', {
      deviceId: getDeviceId(),
      name: `${navigator.platform?.split(' ')[0] || 'Desktop'} Browser`,
      type: 'web',
    });
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
