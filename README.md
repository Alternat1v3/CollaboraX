# CollaboraX

A real-time team workspace: Kanban boards that stay in sync across everyone on a project, live presence, a team activity feed and one-to-one messages with typing indicators.

**[Live demo](https://moonlit-salamander.netlify.app/)** (register an account to try it)

![Board with a teammate's change arriving live](docs/screenshots/01-board-live.png)

| Dashboard | Task panel |
| --- | --- |
| ![Dashboard](docs/screenshots/02-dashboard.png) | ![Task detail](docs/screenshots/03-task-detail.png) |
| **Messages (dark)** | **Board (dark)** |
| ![Inbox](docs/screenshots/04-inbox-dark.png) | ![Board dark](docs/screenshots/05-board-dark.png) |

## What it does

- **Live Kanban boards.** Drag cards between and within columns (mouse or keyboard). Other people on the project see the card move, with a note saying who moved it.
- **Presence.** See who on your team is online, on the board header, the team page and in messages.
- **Activity feed.** Every task, project and membership change is recorded with who did it and when, and pushed to the team as it happens.
- **Direct messages.** One-to-one chat with typing indicators, unread counts and message grouping.
- **Teams and permissions.** Owners manage members and projects; any member can create and move tasks. Every API route checks team membership on the server.
- **Light and dark themes.** Both come from one set of design tokens.

## How the real-time layer works

- Each socket authenticates with the user's JWT. The server, not the client, joins it to `user:<id>` and to a `team:<id>` room for each team the user belongs to. Adding or removing a member updates their open sockets' rooms straight away.
- Task, project, team and activity events go to the team room. The client writes them straight into the React Query cache, so every screen showing that data updates without refetching.
- Card order uses fractional positions: a move changes one document, not the whole column.
- Presence counts open tabs per user, so closing one of two tabs does not mark you offline.

## Stack

React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, dnd-kit, Socket.IO, Express 5, MongoDB with Mongoose, JWT auth, Cloudinary for avatars.

## Run it locally

No database account is needed for the demo: it starts an in-memory MongoDB with sample data.

```bash
npm install
npm --prefix client install
npm run demo                  # API and sockets on :8000, seeded data
npm --prefix client run dev   # app on http://localhost:5173
```

Sign in with one of the demo accounts on the sign-in screen (password `demo1234`). To see live updates on your own, run `npm run demo:team` in a third terminal: it signs three demo teammates in over real sockets (`-- --busy` makes them move cards now and then).

To run against your own database, create `.env` with `MONGODB_URI`, `JWT_SECRET` and the `CLOUDINARY_*` keys, then `npm run dev`. Set `VITE_API_URL` for the client when the API is on another origin.
