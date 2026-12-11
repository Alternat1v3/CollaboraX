const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');
const auth = require('../middleware/authMiddleware');
const { HttpError, requireTeamMember, route } = require('../lib/access');
const { logActivity } = require('../lib/activity');

const MEMBER_FIELDS = 'name email avatarUrl';

// Create a team; the creator is its owner and first member.
router.post('/', auth, route(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw new HttpError(400, 'Team name is required');

  const team = await Team.create({ name, members: [req.user.userId], createdBy: req.user.userId });
  await User.findByIdAndUpdate(req.user.userId, { $addToSet: { teams: team._id } });
  await team.populate('members', MEMBER_FIELDS);

  // Every open tab of the creator starts listening to the new team.
  req.io.in(`user:${req.user.userId}`).socketsJoin(`team:${team._id}`);
  req.io.to(`user:${req.user.userId}`).emit('teamUpdated', team);
  logActivity(req.io, { teamId: team._id, actorId: req.user.userId, type: 'team.created' });

  res.status(201).json({ message: 'Team created', team });
}));

// Teams the caller belongs to.
router.get('/', auth, route(async (req, res) => {
  const teams = await Team.find({ members: req.user.userId })
    .populate('members', MEMBER_FIELDS)
    .sort({ createdAt: 1 });
  res.json(teams);
}));

router.get('/:id', auth, route(async (req, res) => {
  const team = await requireTeamMember(req.params.id, req.user.userId);
  await team.populate('members', MEMBER_FIELDS);
  res.json(team);
}));

// Add a member by email (owner only).
router.post('/:id/add', auth, route(async (req, res) => {
  const team = await requireTeamMember(req.params.id, req.user.userId);
  if (String(team.createdBy) !== req.user.userId) throw new HttpError(403, 'Only the team owner can add members');

  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ email });
  if (!user) throw new HttpError(404, 'No CollaboraX account uses that email');
  if (team.members.some((m) => String(m) === String(user._id))) throw new HttpError(400, 'Already a member of this team');

  team.members.push(user._id);
  await team.save();
  await User.findByIdAndUpdate(user._id, { $addToSet: { teams: team._id } });
  await team.populate('members', MEMBER_FIELDS);

  req.io.in(`user:${user._id}`).socketsJoin(`team:${team._id}`);
  req.io.to(`team:${team._id}`).emit('teamUpdated', team);
  logActivity(req.io, { teamId: team._id, actorId: req.user.userId, type: 'member.added', meta: { name: user.name } });

  res.json({ message: 'Member added', team });
}));

// Remove a member (owner only; the owner cannot remove themselves).
router.delete('/:id/members/:memberId', auth, route(async (req, res) => {
  const { id: teamId, memberId } = req.params;
  const team = await requireTeamMember(teamId, req.user.userId);
  if (String(team.createdBy) !== req.user.userId) throw new HttpError(403, 'Only the team owner can remove members');
  if (String(team.createdBy) === memberId) throw new HttpError(400, 'The owner cannot be removed');

  const removed = await User.findById(memberId).select('name');
  team.members = team.members.filter((m) => String(m) !== memberId);
  await team.save();
  await User.findByIdAndUpdate(memberId, { $pull: { teams: team._id } });
  await team.populate('members', MEMBER_FIELDS);

  req.io.to(`user:${memberId}`).emit('teamDeleted', teamId);
  req.io.in(`user:${memberId}`).socketsLeave(`team:${teamId}`);
  req.io.to(`team:${teamId}`).emit('teamUpdated', team);
  logActivity(req.io, { teamId, actorId: req.user.userId, type: 'member.removed', meta: { name: removed ? removed.name : 'A member' } });

  res.json({ message: 'Member removed', team });
}));

// Delete a team with its projects, tasks and activity (owner only).
router.delete('/:id', auth, route(async (req, res) => {
  const teamId = req.params.id;
  const team = await requireTeamMember(teamId, req.user.userId);
  if (String(team.createdBy) !== req.user.userId) throw new HttpError(403, 'Only the team owner can delete the team');

  const projectIds = (await Project.find({ teamId }).select('_id')).map((p) => p._id);
  await Task.deleteMany({ projectId: { $in: projectIds } });
  await Project.deleteMany({ teamId });
  await Activity.deleteMany({ team: teamId });
  await User.updateMany({ _id: { $in: team.members } }, { $pull: { teams: team._id } });
  await team.deleteOne();

  req.io.to(`team:${teamId}`).emit('teamDeleted', teamId);
  req.io.in(`team:${teamId}`).socketsLeave(`team:${teamId}`);

  res.json({ message: 'Team deleted' });
}));

module.exports = router;
