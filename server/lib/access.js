const Team = require('../models/Team');
const Project = require('../models/Project');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isMember = (team, userId) => team.members.some((m) => String(m._id || m) === String(userId));

/** Loads a team and checks the caller belongs to it. */
async function requireTeamMember(teamId, userId) {
  const team = await Team.findById(teamId);
  if (!team) throw new HttpError(404, 'Team not found');
  if (!isMember(team, userId)) throw new HttpError(403, 'You are not a member of this team');
  return team;
}

/** Loads a project and its team, and checks the caller belongs to the team. */
async function requireProjectMember(projectId, userId) {
  const project = await Project.findById(projectId);
  if (!project) throw new HttpError(404, 'Project not found');
  const team = await requireTeamMember(project.teamId, userId);
  return { project, team };
}

/** Wraps an async route so thrown HttpErrors become JSON responses. */
const route = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ message: status === 500 ? 'Something went wrong on the server' : err.message });
  }
};

module.exports = { HttpError, isMember, requireTeamMember, requireProjectMember, route };
