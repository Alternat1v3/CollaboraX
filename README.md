# CollaboraX

A real-time workspace for small teams. Kanban boards stay in sync for everyone on a project, teammates show as online, every change lands in a shared activity feed, and direct messages show who is typing.

**[Live demo](https://moonlit-salamander.netlify.app/)** · [Features](#features) · [Architecture](#architecture) · [Run it locally](#run-it-locally) · [API](#api)

![A teammate's change arriving live on the board](docs/screenshots/01-board-live.png)

| Dashboard | Task panel |
| --- | --- |
| ![Dashboard with open work, project progress and live activity](docs/screenshots/02-dashboard.png) | ![Task side panel](docs/screenshots/03-task-detail.png) |
| **Direct messages (dark theme)** | **Board (dark theme)** |
| ![Inbox with unread count and typing indicator](docs/screenshots/04-inbox-dark.png) | ![Kanban board in dark theme](docs/screenshots/05-board-dark.png) |
| **Team** | **Sign in** |
| ![Team page with members and activity](docs/screenshots/06-team.png) | ![Sign-in page](docs/screenshots/07-sign-in.png) |

## Features

**Boards**
- Drag cards between columns and reorder them inside a column, with the mouse or the keyboard.
- A side panel edits status, priority, due date, assignees and description, and saves each change as it is made.
- When someone else changes a card, it updates on your screen and shows who changed it and what they did.
- Press `C` to add a task to the board you are looking at.

**Teams**
- Owners add and remove members and create, rename or delete projects. Any member can create, move and edit tasks.
- Presence shows who is online in the board header, on the team page and in messages.
- An activity feed records every task, project and membership change with who made it, and pushes it to the team as it happens.

**Messages**
- One-to-one conversations with typing indicators, unread counts, day dividers and grouped messages.

**Everywhere**
- A dashboard of your open, completed and overdue work, the tasks assigned to you and progress for each project.
- Light and dark themes from one set of colour tokens, using the system setting by default.
- Works on mobile and tablet screen sizes.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages] --> RQ[(React Query cache)]
    UI --> SC[Socket.IO client]
    SC -- events --> RQ
  end
  UI -- REST + JWT --> API[Express routes]
  SC -- JWT handshake --> IO[Socket.IO server]
  API --> AC{Membership check}
  AC --> DB[(MongoDB)]
  API -- emit to team room --> IO
  IO -- "team:&lt;id&gt; / user:&lt;id&gt;" --> SC
```

**How changes travel**
1. A client changes data through the REST API. Every route checks on the server that the user belongs to the team that owns the data.
2. The route saves the change, records an activity entry and emits an event to the team's Socket.IO room.
3. Every other client in that room writes the event straight into its React Query cache, so each screen showing that data updates without fetching it again.

**Design choices**
- **The server assigns rooms.** Each socket signs in with the user's JWT, and the server joins it to `user:<id>` and to one `team:<id>` room per team. When a member is added or removed, their open sockets join or leave the room immediately, so access changes take effect without reconnecting.
- **Fractional ordering.** A card's position is a number between its neighbours, so moving a card writes one document instead of renumbering the whole column.
- **Presence by connection count.** The server counts open sockets per user, so closing one of two tabs does not show you as offline.
- **Typing indicators are relayed only between the people in that conversation**, not broadcast to the team.

## Tech stack

| Layer | Tools |
| --- | --- |
| Client | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, dnd-kit, lucide icons |
| Real-time | Socket.IO 4 |
| Server | Node.js, Express 5, Mongoose 8 |
| Data | MongoDB, Cloudinary for avatars and attachments |
| Auth | JWT (7-day tokens), bcrypt password hashing |
| Demo | mongodb-memory-server with seed data, scripted teammates over real sockets |

## Run it locally

**Requirements:** Node.js 20.19 or later. No MongoDB install or cloud account is needed for the demo.

```bash
npm install
npm --prefix client install

npm run demo                  # API and sockets on :8000, in-memory MongoDB with sample data
npm --prefix client run dev   # app on http://localhost:5173
```

The sign-in page lists the demo accounts (password `demo1234`).

**Seeing the real-time features on your own.** In a third terminal, run:

```bash
npm run demo:team             # signs three teammates in over real sockets
npm run demo:team -- --busy   # ...and has them move cards every 20-40 seconds
```

Then open a board and watch their changes, presence and typing arrive.

### Running against your own database

Create a `.env` file in the project root:

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Secret for signing session tokens |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For uploads | Avatar and file storage |
| `CLIENT_ORIGIN` | No | Allowed browser origins, comma-separated (default: any) |
| `PORT` | No | API port (default `8000`) |

Then start the server with `npm run dev` and the client with `npm --prefix client run dev`. In development, Vite forwards `/api` and `/socket.io` to the local server. When the client is hosted separately, set `VITE_API_URL` to the server's address when building it.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API server with auto-restart (nodemon) |
| `npm start` | API server for production |
| `npm run build` | Installs and builds the client into `client/dist`, which the server then serves |
| `npm run demo` | API server on an in-memory database with sample data |
| `npm run demo:team` | Signs demo teammates in over real sockets |

## API

All routes except register and login need an `Authorization: Bearer <token>` header.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register`, `/api/auth/login` | Create an account or sign in |
| `GET` | `/api/overview` | Dashboard: counts, my tasks, project progress, recent activity |
| `GET` `POST` | `/api/teams` | List my teams, create a team |
| `GET` `DELETE` | `/api/teams/:id` | Team details, delete a team (owner) |
| `POST` | `/api/teams/:id/add` | Add a member by email (owner) |
| `DELETE` | `/api/teams/:id/members/:memberId` | Remove a member (owner) |
| `GET` | `/api/projects/team/:teamId` | Projects in a team, with task counts |
| `POST` | `/api/projects` | Create a project (owner) |
| `GET` `PATCH` `DELETE` | `/api/projects/:id` | Read, rename or delete a project |
| `GET` | `/api/tasks/project/:projectId` | Tasks on a board, in order |
| `POST` | `/api/tasks` | Create a task |
| `PATCH` `DELETE` | `/api/tasks/:id` | Update or move a task, delete a task |
| `GET` | `/api/chat/conversations` | My conversations |
| `POST` | `/api/chat/start` | Start a conversation by email |
| `GET` | `/api/chat/messages/:conversationId` | Messages in a conversation |
| `POST` | `/api/chat/messages` | Send a message |
| `PATCH` | `/api/users/:id/avatar` | Change my avatar |
| `POST` | `/api/upload` | Upload a file to Cloudinary |
| `GET` | `/api/health` | Health check |

**Socket events (server to client):** `taskCreated`, `taskUpdated`, `taskDeleted`, `projectCreated`, `projectUpdated`, `projectDeleted`, `teamUpdated`, `teamDeleted`, `activity:new`, `newMessage`, `presence:list`, `presence:update`, `chat:typing`.

## Project structure

```
client/
  src/
    components/   ui kit (buttons, fields, modals, avatars), app shell, activity feed
    context/      auth, theme, toasts, real-time connection and presence
    lib/          API client, React Query hooks, types, formatting helpers
    pages/        dashboard, teams, team, board/, inbox, settings, sign-in
server/
  demo/           in-memory database, seed data, scripted teammates
  lib/            access checks, activity logging
  models/         User, Team, Project, Task, Activity, Conversation, Message
  routes/         REST endpoints
  socket.js       socket authentication, rooms, presence, typing
server.js         Express app, routes, Socket.IO, serves the built client
docs/screenshots/ the images in this README
```
