/** Holds the Socket.io instance so REST controllers can push real-time events. */
let io = null;

export const setIO = (instance) => {
  io = instance;
};

export const emitToUser = (userId, event, payload) => {
  if (io) io.to(`user:${userId}`).emit(event, payload);
};

/** Notify owner + collaborators that a playlist changed (except the actor's own sockets is fine — client dedupes by version). */
export const emitPlaylistChanged = (playlist, actorId) => {
  if (!io || !playlist) return;
  const ids = new Set([String(playlist.ownerId), ...(playlist.collaborators || []).map((c) => String(c.userId))]);
  ids.forEach((uid) => io.to(`user:${uid}`).emit('playlist:changed', { playlistId: String(playlist._id), actorId }));
};
