const Activity = require('../models/Activity');

/**
 * Records an activity line and pushes it to everyone in the team room.
 * Never throws: the feed is secondary to the change that caused it.
 */
async function logActivity(io, { teamId, actorId, type, project, task, meta }) {
  try {
    const entry = await Activity.create({
      team: teamId,
      actor: actorId,
      type,
      project: project ? { id: project._id, name: project.name } : undefined,
      task: task ? { id: task._id, title: task.title } : undefined,
      meta: meta || {},
    });
    await entry.populate('actor', 'name email avatarUrl');
    io.to(`team:${teamId}`).emit('activity:new', entry);
    return entry;
  } catch (err) {
    console.error('activity log failed:', err.message);
    return null;
  }
}

module.exports = { logActivity };
