/**
 * Demo data for `npm run demo`. Inserted through the raw driver so the
 * timestamps below are kept (Mongoose would overwrite them).
 */
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const { ObjectId } = mongoose.Types;
const H = 36e5;
const D = 24 * H;

async function seed() {
  const db = mongoose.connection.db;
  const now = Date.now();
  const at = (ms) => new Date(now + ms);
  const passwordHash = await bcrypt.hash('demo1234', 10);

  const people = {
    alex: 'Alex Morgan', mei: 'Mei Lin', daniel: 'Daniel Brooks',
    priya: 'Priya Raman', omar: 'Omar Haddad', sofia: 'Sofia Alvarez',
  };
  const u = {};
  Object.entries(people).forEach(([key, name]) => {
    u[key] = { _id: new ObjectId(), name, email: `${key}@example.com`, passwordHash, avatarUrl: '', teams: [], createdAt: at(-30 * D), updatedAt: at(-30 * D) };
  });

  const team = (name, owner, members) => ({ _id: new ObjectId(), name, createdBy: u[owner]._id, members: members.map((m) => u[m]._id), createdAt: at(-28 * D), updatedAt: at(-2 * D) });
  const product = team('Product Team', 'alex', ['alex', 'mei', 'daniel', 'priya', 'omar']);
  const growth = team('Growth & Marketing', 'sofia', ['sofia', 'alex', 'mei']);
  [product, growth].forEach((t) => t.members.forEach((id) => Object.values(u).find((x) => x._id.equals(id)).teams.push(t._id)));

  const project = (t, name, description, owner) => ({ _id: new ObjectId(), teamId: t._id, name, description, createdBy: u[owner]._id, createdAt: at(-20 * D), updatedAt: at(-1 * D) });
  const mobile = project(product, 'Mobile App 2.0', 'Rebuild of the iOS and Android app with offline sync and a faster board.', 'alex');
  const billing = project(product, 'Billing Revamp', 'Move invoicing to usage-based plans and self-serve upgrades.', 'alex');
  const design = project(product, 'Design System', 'Shared components and tokens for web and mobile.', 'alex');
  const site = project(growth, 'Website Relaunch', 'New marketing site with clearer pricing and customer stories.', 'sofia');
  const campaign = project(growth, 'Spring Campaign', 'Email and paid social push for the April launch.', 'sofia');

  const order = {};
  const tasks = [];
  const task = (p, status, title, priority, who, { due, done, desc, created } = {}) => {
    const key = `${p._id}:${status}`;
    order[key] = (order[key] || 0) + 1024;
    const t = {
      _id: new ObjectId(), projectId: p._id, title, description: desc || '', status, priority,
      assignee: who.map((k) => u[k]._id), order: order[key], createdBy: u.alex._id,
      dueDate: due === undefined ? undefined : at(due * D),
      completedAt: done === undefined ? undefined : at(done * D),
      createdAt: at((created ?? -9) * D), updatedAt: at(-2 * H),
    };
    tasks.push(t);
    return t;
  };

  // Mobile App 2.0 — the board used in the screenshots.
  task(mobile, 'todo', 'Offline queue for task edits', 'high', ['daniel'], { due: 5, desc: 'Edits made without a connection are queued and replayed in order when the socket reconnects.' });
  task(mobile, 'todo', 'Push notification preferences screen', 'medium', ['mei'], { due: 8 });
  task(mobile, 'todo', 'Accessibility audit: VoiceOver labels', 'medium', ['priya'], { due: 10 });
  task(mobile, 'todo', 'Crash reporting with source maps', 'low', ['omar']);
  const sync = task(mobile, 'doing', 'Sync engine: conflict resolution', 'urgent', ['daniel', 'alex'], {
    due: 2,
    desc: 'When two people edit the same task offline, keep the newest field-level change and record the other in the activity feed.\n\nAcceptance:\n- No silent data loss\n- Conflicts visible to both users\n- Covered by the 42 replay cases',
  });
  task(mobile, 'doing', 'Onboarding flow redesign', 'high', ['mei'], { due: 3 });
  task(mobile, 'doing', 'Migrate auth to refresh tokens', 'high', ['omar'], { due: -1 });
  task(mobile, 'doing', 'Dark mode for settings', 'low', ['priya']);
  task(mobile, 'done', 'Kanban drag and drop', 'high', ['alex'], { done: -1 });
  task(mobile, 'done', 'CI builds for TestFlight', 'medium', ['omar'], { done: -2 });
  task(mobile, 'done', 'Profile photo upload', 'low', ['mei'], { done: -3 });
  task(mobile, 'done', 'API rate limit handling', 'medium', ['daniel'], { done: -4 });

  task(billing, 'todo', 'Proration rules for plan changes', 'high', ['alex'], { due: 4 });
  task(billing, 'todo', 'Usage meter for API calls', 'medium', ['daniel'], { due: 12 });
  task(billing, 'doing', 'Invoice PDF template', 'medium', ['alex', 'mei'], { due: 1 });
  task(billing, 'done', 'Webhook retries with backoff', 'high', ['omar'], { done: -5 });
  task(billing, 'done', 'Tax ID field on checkout', 'low', ['priya'], { done: -6 });

  task(design, 'todo', 'Document colour usage', 'medium', ['priya', 'alex'], { due: -2 });
  task(design, 'doing', 'Date picker component', 'medium', ['mei'], { due: 6 });
  task(design, 'done', 'Button and input tokens', 'high', ['mei'], { done: -8 });
  task(design, 'done', 'Icon set at 20px', 'low', ['priya'], { done: -9 });
  task(design, 'done', 'Spacing scale', 'medium', ['mei'], { done: -10 });

  task(site, 'todo', 'Hero illustration', 'medium', ['mei'], { due: 9 });
  task(site, 'doing', 'Pricing page copy', 'high', ['sofia', 'alex'], { due: 2 });
  task(site, 'done', 'SEO meta tags', 'low', ['sofia'], { done: -3 });
  task(campaign, 'todo', 'Email sequence draft', 'medium', ['sofia'], { due: 14 });
  task(campaign, 'todo', 'Audience segments', 'low', ['alex'], { due: 11 });

  // Conversations
  const conversations = [];
  const messages = [];
  const convo = (a, b, lines) => {
    const c = { _id: new ObjectId(), members: [u[a]._id, u[b]._id], createdAt: at(-10 * D) };
    lines.forEach(([who, text, ms]) => messages.push({ _id: new ObjectId(), conversationId: c._id, sender: u[who]._id, content: text, createdAt: at(ms), updatedAt: at(ms) }));
    const last = messages[messages.length - 1];
    c.lastMessage = last._id;
    c.updatedAt = last.createdAt;
    conversations.push(c);
  };
  convo('alex', 'mei', [
    ['mei', 'Morning! I pushed the new onboarding screens to Figma. Could you look before standup?', -26 * H],
    ['alex', 'Will do. Is the copy final or still being reviewed?', -25.8 * H],
    ['mei', 'Final from my side, Sofia signed off yesterday.', -25.7 * H],
    ['alex', 'Looked through it. The three-step version reads much better than the old carousel.', -3.2 * H],
    ['mei', 'Agreed. I moved "Onboarding flow redesign" to In progress so Daniel knows the copy is locked.', -3.1 * H],
    ['alex', 'Perfect. Can we keep the skip button on step one? Support asked for it.', -3 * H],
    ['mei', 'Yes, adding it now. I will share a TestFlight link this afternoon.', -2.9 * H],
    ['alex', 'Thanks. I will review the sync conflicts PR in the meantime.', -0.4 * H],
  ]);
  convo('alex', 'daniel', [
    ['alex', 'How is the conflict resolver looking?', -20 * H],
    ['daniel', 'All 42 replay cases pass now. Pushing the branch tonight.', -1.2 * H],
  ]);
  convo('alex', 'priya', [
    ['alex', 'Could you check the VoiceOver labels on the board screen this week?', -2 * D],
    ['priya', 'Sure, I added it to the To do column.', -1.9 * D],
  ]);
  convo('alex', 'sofia', [
    ['sofia', 'Pricing page copy draft is in the doc, comments welcome.', -5 * H],
  ]);

  // Activity feed
  const activity = [];
  const act = (who, type, t, ms, { p, taskRef, meta } = {}) => activity.push({
    _id: new ObjectId(), team: t._id, actor: u[who]._id, type,
    project: p ? { id: p._id, name: p.name } : undefined,
    task: taskRef ? { id: taskRef._id, title: taskRef.title } : undefined,
    meta: meta || {}, createdAt: at(ms), updatedAt: at(ms),
  });
  const find = (title) => tasks.find((t) => t.title === title);
  act('alex', 'member.added', product, -30 * H, { meta: { name: 'Priya Raman' } });
  act('alex', 'project.created', product, -29 * H, { p: design });
  act('omar', 'task.moved', product, -22 * H, { p: mobile, taskRef: find('CI builds for TestFlight'), meta: { from: 'In progress', to: 'Done' } });
  act('sofia', 'task.created', growth, -9 * H, { p: site, taskRef: find('Pricing page copy') });
  act('daniel', 'task.updated', product, -6 * H, { p: mobile, taskRef: sync, meta: { fields: ['description'] } });
  act('mei', 'task.moved', product, -3.1 * H, { p: mobile, taskRef: find('Onboarding flow redesign'), meta: { from: 'To do', to: 'In progress' } });
  act('priya', 'task.created', product, -1.9 * H, { p: mobile, taskRef: find('Accessibility audit: VoiceOver labels') });
  act('alex', 'task.moved', product, -1.5 * H, { p: mobile, taskRef: find('Kanban drag and drop'), meta: { from: 'In progress', to: 'Done' } });
  act('omar', 'task.updated', product, -0.9 * H, { p: mobile, taskRef: find('Migrate auth to refresh tokens'), meta: { fields: ['dueDate'] } });
  act('mei', 'task.moved', product, -0.3 * H, { p: design, taskRef: find('Date picker component'), meta: { from: 'To do', to: 'In progress' } });

  await db.collection('users').insertMany(Object.values(u));
  await db.collection('teams').insertMany([product, growth]);
  await db.collection('projects').insertMany([mobile, billing, design, site, campaign]);
  await db.collection('tasks').insertMany(tasks);
  await db.collection('conversations').insertMany(conversations);
  await db.collection('messages').insertMany(messages);
  await db.collection('activities').insertMany(activity);

  return { users: Object.keys(people).map((k) => u[k].email) };
}

module.exports = { seed };
