const jwt = require('jsonwebtoken');
const Team = require('./models/Team');
const Conversation = require('./models/Conversation');

/**
 * Real-time layer.
 *  - Every socket is authenticated from its JWT and joins `user:<id>` plus a
 *    `team:<id>` room for each of its teams, so the server (not the client)
 *    decides what a user may listen to.
 *  - Presence: a user is online while at least one of their tabs is connected.
 *    Teammates are told when that changes.
 *  - Typing indicators are relayed only between members of a conversation.
 */
function attachSocket(io) {
  const sockets = new Map(); // userId -> Set<socketId>

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    try {
      socket.data.userId = String(jwt.verify(token, process.env.JWT_SECRET).userId);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  const teammatesOf = async (userId) => {
    const teams = await Team.find({ members: userId }).select('_id members');
    const ids = new Set();
    teams.forEach((t) => t.members.forEach((m) => ids.add(String(m))));
    return { teams, ids };
  };

  const announce = (teams, userId, online) => {
    teams.forEach((t) => io.to(`team:${t._id}`).emit('presence:update', { userId, online }));
  };

  io.on('connection', async (socket) => {
    const { userId } = socket.data;
    socket.join(`user:${userId}`);

    const { teams, ids } = await teammatesOf(userId);
    teams.forEach((t) => socket.join(`team:${t._id}`));

    const firstTab = !sockets.has(userId);
    if (firstTab) sockets.set(userId, new Set());
    sockets.get(userId).add(socket.id);
    if (firstTab) announce(teams, userId, true);

    socket.emit('presence:list', [...ids].filter((id) => sockets.has(id)));

    // Rooms may change while connected (added to a team); the client asks again.
    socket.on('presence:refresh', async () => {
      const fresh = await teammatesOf(userId);
      fresh.teams.forEach((t) => socket.join(`team:${t._id}`));
      socket.emit('presence:list', [...fresh.ids].filter((id) => sockets.has(id)));
    });

    socket.on('chat:typing', async ({ conversationId, typing } = {}) => {
      try {
        const convo = await Conversation.findById(conversationId).select('members');
        if (!convo || !convo.members.some((m) => String(m) === userId)) return;
        convo.members
          .filter((m) => String(m) !== userId)
          .forEach((m) => io.to(`user:${m}`).emit('chat:typing', { conversationId, userId, typing: !!typing }));
      } catch {
        /* a malformed id is not worth a crash */
      }
    });

    socket.on('disconnect', async () => {
      const set = sockets.get(userId);
      if (!set) return;
      set.delete(socket.id);
      if (set.size === 0) {
        sockets.delete(userId);
        const latest = await teammatesOf(userId);
        announce(latest.teams, userId, false);
      }
    });
  });
}

module.exports = { attachSocket };
