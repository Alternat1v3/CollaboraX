/**
 * `npm run demo:team` (with `npm run demo` running): signs a few demo
 * teammates in over real sockets, so one person can see presence, live board
 * moves and typing without opening extra windows. Everything goes through the
 * public API and socket events, exactly as a browser would.
 *
 *   npm run demo:team            teammates come online and stay idle
 *   npm run demo:team -- --busy  they also move cards and reply now and then
 */
const { io } = require('socket.io-client');

const BASE = process.env.API_URL || 'http://localhost:8000';
const PEOPLE = ['mei', 'daniel', 'priya', 'omar'];

async function call(path, token, init = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

async function signIn(key) {
  const { token, user } = await call('/auth/login', null, {
    method: 'POST',
    body: JSON.stringify({ email: `${key}@example.com`, password: 'demo1234' }),
  });
  const socket = io(BASE, { auth: { token }, transports: ['websocket'] });
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  return {
    key,
    user,
    socket,
    api: (path, init) => call(path, token, init),
    typing: (conversationId, typing) => socket.emit('chat:typing', { conversationId, typing }),
  };
}

const connectTeammates = (keys = PEOPLE) => Promise.all(keys.map(signIn));

async function busyLoop(team) {
  const next = { todo: 'doing', doing: 'done', done: 'todo' };
  for (;;) {
    await new Promise((r) => setTimeout(r, 20000 + Math.random() * 20000));
    const mate = team[Math.floor(Math.random() * team.length)];
    try {
      const teams = await mate.api('/teams');
      const projects = await mate.api(`/projects/team/${teams[0]._id}`);
      const tasks = await mate.api(`/tasks/project/${projects[0]._id}`);
      const task = tasks[Math.floor(Math.random() * tasks.length)];
      await mate.api(`/tasks/${task._id}`, { method: 'PATCH', body: JSON.stringify({ status: next[task.status] }) });
      console.log(`${mate.user.name} moved "${task.title}" to ${next[task.status]}`);
    } catch (err) {
      console.warn(err.message);
    }
  }
}

if (require.main === module) {
  connectTeammates()
    .then((team) => {
      console.log(`Online: ${team.map((t) => t.user.name).join(', ')}. Ctrl+C to sign them out.`);
      if (process.argv.includes('--busy')) busyLoop(team);
    })
    .catch((err) => {
      console.error(`Could not reach the demo server at ${BASE}: ${err.message}`);
      process.exit(1);
    });
}

module.exports = { connectTeammates, signIn };
