const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const User = require('../models/User');
const auth = require('../middleware/authMiddleware');
const { HttpError, requireProjectMember, route } = require('../lib/access');
const { logActivity } = require('../lib/activity');

const EDITABLE = ['title', 'description', 'status', 'assignee', 'priority', 'dueDate', 'order'];
const STATUS_LABEL = { todo: 'To do', doing: 'In progress', done: 'Done' };

/** Who made a change, sent with task events so other clients can say so. */
async function actorOf(userId) {
  const u = await User.findById(userId).select('name avatarUrl');
  return u ? { _id: u._id, name: u.name, avatarUrl: u.avatarUrl } : { _id: userId, name: 'Someone' };
}

router.post('/', auth, route(async (req, res) => {
  const { title, description, projectId, assignee, status = 'todo', priority, dueDate } = req.body;
  const { project } = await requireProjectMember(projectId, req.user.userId);
  if (!String(title || '').trim()) throw new HttpError(400, 'Task title is required');

  // New tasks go to the bottom of their column.
  const last = await Task.findOne({ projectId, status }).sort({ order: -1 }).select('order');
  const task = await Task.create({
    title: title.trim(),
    description,
    projectId,
    assignee: assignee || [],
    status,
    priority,
    dueDate: dueDate || undefined,
    order: last ? last.order + 1024 : 1024,
    createdBy: req.user.userId,
    completedAt: status === 'done' ? new Date() : undefined,
  });

  req.io.to(`team:${project.teamId}`).emit('taskCreated', task, await actorOf(req.user.userId));
  logActivity(req.io, { teamId: project.teamId, actorId: req.user.userId, type: 'task.created', project, task });
  res.status(201).json({ message: 'Task created', task });
}));

router.get('/project/:projectId', auth, route(async (req, res) => {
  await requireProjectMember(req.params.projectId, req.user.userId);
  const tasks = await Task.find({ projectId: req.params.projectId }).sort({ order: 1, createdAt: 1 });
  res.json(tasks);
}));

router.patch('/:id', auth, route(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new HttpError(404, 'Task not found');
  const { project } = await requireProjectMember(task.projectId, req.user.userId);

  const before = { status: task.status };
  const changed = [];
  const norm = (key, v) => {
    if (v === undefined || v === null || v === '') return '';
    if (key === 'dueDate') return new Date(v).toISOString().slice(0, 10);
    return JSON.stringify(v);
  };
  for (const key of EDITABLE) {
    if (req.body[key] === undefined) continue;
    if (norm(key, task[key]) === norm(key, req.body[key])) continue; // no real change
    task[key] = key === 'dueDate' && !req.body[key] ? undefined : req.body[key];
    if (key !== 'order') changed.push(key);
  }
  if (task.status !== before.status) task.completedAt = task.status === 'done' ? new Date() : undefined;
  await task.save();

  req.io.to(`team:${project.teamId}`).emit('taskUpdated', task, await actorOf(req.user.userId));

  if (task.status !== before.status) {
    logActivity(req.io, {
      teamId: project.teamId, actorId: req.user.userId, type: 'task.moved', project, task,
      meta: { from: STATUS_LABEL[before.status], to: STATUS_LABEL[task.status] },
    });
  } else if (changed.length) {
    logActivity(req.io, { teamId: project.teamId, actorId: req.user.userId, type: 'task.updated', project, task, meta: { fields: changed } });
  }
  res.json({ message: 'Task updated', task });
}));

// Delete: the team owner or the person who created the task.
router.delete('/:id', auth, route(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new HttpError(404, 'Task not found');
  const { project, team } = await requireProjectMember(task.projectId, req.user.userId);
  const allowed = String(team.createdBy) === req.user.userId || String(task.createdBy) === req.user.userId;
  if (!allowed) throw new HttpError(403, 'Only the team owner or the task creator can delete this task');

  await task.deleteOne();
  req.io.to(`team:${project.teamId}`).emit('taskDeleted', task._id, task.projectId);
  logActivity(req.io, { teamId: project.teamId, actorId: req.user.userId, type: 'task.deleted', project, task });
  res.json({ message: 'Task deleted' });
}));

module.exports = router;
