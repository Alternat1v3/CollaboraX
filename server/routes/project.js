const express = require('express');
const router = express.Router();
const Project = require('../models/Project');
const Task = require('../models/Task');
const auth = require('../middleware/authMiddleware');
const { HttpError, requireTeamMember, requireProjectMember, route } = require('../lib/access');
const { logActivity } = require('../lib/activity');

/** Adds { total, done, doing } task counts to each project. */
async function withCounts(projects) {
  const ids = projects.map((p) => p._id);
  const rows = await Task.aggregate([
    { $match: { projectId: { $in: ids } } },
    { $group: { _id: { p: '$projectId', s: '$status' }, n: { $sum: 1 } } },
  ]);
  return projects.map((p) => {
    const counts = { total: 0, todo: 0, doing: 0, done: 0 };
    rows.filter((r) => String(r._id.p) === String(p._id)).forEach((r) => {
      counts[r._id.s] = r.n;
      counts.total += r.n;
    });
    return { ...p.toObject(), counts };
  });
}

// Create a project in a team (owner only).
router.post('/', auth, route(async (req, res) => {
  const { name, description, teamId } = req.body;
  const team = await requireTeamMember(teamId, req.user.userId);
  if (String(team.createdBy) !== req.user.userId) throw new HttpError(403, 'Only the team owner can create projects');
  if (!String(name || '').trim()) throw new HttpError(400, 'Project name is required');

  const project = await Project.create({ name: name.trim(), description, teamId, createdBy: req.user.userId });
  req.io.to(`team:${team._id}`).emit('projectCreated', project);
  logActivity(req.io, { teamId: team._id, actorId: req.user.userId, type: 'project.created', project });

  res.status(201).json({ message: 'Project created', project });
}));

// Projects of a team, with task counts.
router.get('/team/:teamId', auth, route(async (req, res) => {
  await requireTeamMember(req.params.teamId, req.user.userId);
  const projects = await Project.find({ teamId: req.params.teamId }).sort({ createdAt: 1 });
  res.json(await withCounts(projects));
}));

// One project, with its team (members included) for the board header.
router.get('/:id', auth, route(async (req, res) => {
  const { project, team } = await requireProjectMember(req.params.id, req.user.userId);
  await team.populate('members', 'name email avatarUrl');
  const [withCount] = await withCounts([project]);
  res.json({ ...withCount, team });
}));

router.patch('/:id', auth, route(async (req, res) => {
  const { project, team } = await requireProjectMember(req.params.id, req.user.userId);
  if (String(team.createdBy) !== req.user.userId) throw new HttpError(403, 'Only the team owner can edit projects');

  const { name, description } = req.body;
  if (name !== undefined && String(name).trim()) project.name = String(name).trim();
  if (description !== undefined) project.description = description;
  await project.save();

  req.io.to(`team:${project.teamId}`).emit('projectUpdated', project);
  logActivity(req.io, { teamId: project.teamId, actorId: req.user.userId, type: 'project.updated', project });
  res.json({ message: 'Project updated', project });
}));

// Delete a project and its tasks (owner only).
router.delete('/:id', auth, route(async (req, res) => {
  const { project, team } = await requireProjectMember(req.params.id, req.user.userId);
  if (String(team.createdBy) !== req.user.userId) throw new HttpError(403, 'Only the team owner can delete projects');

  await Task.deleteMany({ projectId: project._id });
  await project.deleteOne();

  req.io.to(`team:${project.teamId}`).emit('projectDeleted', project._id, project.teamId);
  logActivity(req.io, { teamId: project.teamId, actorId: req.user.userId, type: 'project.deleted', project });
  res.json({ message: 'Project deleted' });
}));

module.exports = router;
