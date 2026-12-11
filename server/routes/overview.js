const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');
const auth = require('../middleware/authMiddleware');
const { route } = require('../lib/access');

// Everything the dashboard needs in one request (the old client made one
// request per project, in sequence).
router.get('/', auth, route(async (req, res) => {
  const userId = req.user.userId;
  const teams = await Team.find({ members: userId }).select('name createdBy members');
  const teamIds = teams.map((t) => t._id);
  const projects = await Project.find({ teamId: { $in: teamIds } }).select('name teamId updatedAt').sort({ createdAt: 1 });
  const tasks = await Task.find({ projectId: { $in: projects.map((p) => p._id) } })
    .select('title status priority dueDate assignee projectId completedAt updatedAt');

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 864e5);
  const counts = { teams: teams.length, projects: projects.length, total: tasks.length, todo: 0, doing: 0, done: 0, overdue: 0, doneThisWeek: 0 };
  tasks.forEach((t) => {
    counts[t.status] += 1;
    if (t.status !== 'done' && t.dueDate && t.dueDate < now) counts.overdue += 1;
    if (t.status === 'done' && t.completedAt && t.completedAt > weekAgo) counts.doneThisWeek += 1;
  });

  const projectName = new Map(projects.map((p) => [String(p._id), p]));
  const teamName = new Map(teams.map((t) => [String(t._id), t.name]));

  const myTasks = tasks
    .filter((t) => t.status !== 'done' && t.assignee.some((a) => String(a) === userId))
    .sort((a, b) => (a.dueDate ? a.dueDate.getTime() : Infinity) - (b.dueDate ? b.dueDate.getTime() : Infinity))
    .slice(0, 8)
    .map((t) => ({ ...t.toObject(), projectName: projectName.get(String(t.projectId))?.name || '' }));

  const projectProgress = projects.map((p) => {
    const own = tasks.filter((t) => String(t.projectId) === String(p._id));
    return {
      _id: p._id,
      name: p.name,
      teamId: p.teamId,
      teamName: teamName.get(String(p.teamId)) || '',
      total: own.length,
      done: own.filter((t) => t.status === 'done').length,
      doing: own.filter((t) => t.status === 'doing').length,
    };
  });

  const activity = await Activity.find({ team: { $in: teamIds } })
    .sort({ createdAt: -1 })
    .limit(20)
    .populate('actor', 'name email avatarUrl');

  res.json({ counts, myTasks, projects: projectProgress, activity });
}));

module.exports = router;
