const mongoose = require('mongoose');

// One line of the team activity feed. Names are copied in so the feed still
// reads correctly after a project or task is deleted.
const ActivitySchema = new mongoose.Schema({
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    required: true,
    enum: [
      'team.created', 'member.added', 'member.removed',
      'project.created', 'project.updated', 'project.deleted',
      'task.created', 'task.updated', 'task.moved', 'task.deleted',
    ],
  },
  project: { id: mongoose.Schema.Types.ObjectId, name: String },
  task: { id: mongoose.Schema.Types.ObjectId, title: String },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

module.exports = mongoose.model('Activity', ActivitySchema);
