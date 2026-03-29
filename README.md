# paperclip-discord-bot

A fully-featured Discord bot for [Paperclip](https://github.com/paperclipai/paperclip) — the open-source AI agent orchestration platform. Manage issues, monitor agents, action approvals, and receive real-time notifications, all from Discord.

---

## Features

### Issue management
- `/issue new` — create an issue via modal (title, description, priority, assignee)
- `/issue view <id>` — rich embed with status, priority, agent, and action buttons
- `/issue list` — paginated list with status/agent/project filters
- `/issue comment <id> <text>` — add a comment
- `/issue close <id>` — close with optional resolution note
- **Buttons:** Open Thread · Close · Comment

### Agent dashboard
- `/agents list` — all agents sorted by activity, with status and heartbeat
- `/agents status <name>` — detail view with budget bar and last heartbeat
- `/agents pause <name> [reason]` — pause an agent (admin role)
- `/agents resume <name>` — resume a paused agent (admin role)

### Approval workflows
- `/approve list` — pending approval requests
- `/approve view <id>` — detail embed with payload preview and action buttons
- `/approve all` — bulk-approve all pending (admin role, confirmation required)
- **Buttons:** Approve · Reject (with reason) · Request Revision (with feedback)

### Search
- `/search issues <query>` — keyword search across title, identifier, and description
- `/search agent <name>` — all issues assigned to an agent
- `/search status <status>` — all issues with a given status

### Real-time polling
The bot polls Paperclip every 15 seconds (configurable) and posts to Discord when:
- A new approval request is created → posted to your approvals channel with action buttons
- An agent enters an error state → alert posted to notifications channel
- An issue becomes blocked → alert posted to notifications channel
- An issue is completed → completion notice posted to notifications channel

---

## Requirements

- Node.js 20+
- A running [Paperclip](https://github.com/paperclipai/paperclip) instance
- A Discord application with bot token ([guide below](#discord-setup))

---

## Quick start

```bash
git clone https://github.com/capt-marbles/paperclip-discord-bot
cd paperclip-discord-bot
npm install
cp .env.example .env
# Fill in .env (see Configuration below)
npm run deploy-commands   # Register slash commands with your Discord server
npm run dev               # Start the bot
```

---

## Configuration

Copy `.env.example` to `.env` and fill in the values:

| Variable | Required | Description |
|---|---|---|
| `DISCORD_TOKEN` | ✅ | Bot token from Discord Developer Portal |
| `DISCORD_CLIENT_ID` | ✅ | Application ID from Discord Developer Portal |
| `DISCORD_GUILD_ID` | ✅ | Your Discord server's Guild ID |
| `PAPERCLIP_API_URL` | ✅ | Base URL of your Paperclip instance (e.g. `http://localhost:3101`) |
| `PAPERCLIP_COMPANY_ID` | ✅ | Company UUID — find it at `GET /api/companies` |
| `PAPERCLIP_API_KEY` | | API key if your Paperclip instance requires auth |
| `APPROVAL_CHANNEL_ID` | | Channel ID where new approval requests are posted |
| `NOTIFICATIONS_CHANNEL_ID` | | Channel for agent errors, blocked/completed issues (defaults to `APPROVAL_CHANNEL_ID`) |
| `BOT_ADMIN_ROLE_ID` | | Role that can pause/resume agents and bulk-approve (open to all if unset) |
| `APPROVER_ROLE_ID` | | Role that can action individual approval requests (open to all if unset) |
| `POLL_INTERVAL_MS` | | Polling interval in milliseconds (default: `15000`) |

### Finding your Company ID

```bash
curl http://localhost:3101/api/companies
```

---

## Discord setup

1. Go to [discord.com/developers/applications](https://discord.com/developers/applications) and create a new application.
2. Under **Bot**, click **Add Bot** and copy the token → `DISCORD_TOKEN`
3. Copy the **Application ID** from the General Information page → `DISCORD_CLIENT_ID`
4. Under **OAuth2 → URL Generator**, select scopes: `bot`, `applications.commands`. Select bot permissions: **Send Messages**, **Embed Links**, **Read Message History**, **Use Slash Commands**, **Create Public Threads**.
5. Open the generated URL to invite the bot to your server.
6. Right-click your server icon → **Copy Server ID** → `DISCORD_GUILD_ID`
7. Right-click your approvals channel → **Copy Channel ID** → `APPROVAL_CHANNEL_ID`
8. Run `npm run deploy-commands` to register slash commands.

---

## Project structure

```
src/
  api/
    paperclip.ts       # Typed Paperclip REST client
  commands/
    definitions.ts     # Slash command schemas (deploy-commands reads this)
    issue.ts           # /issue subcommands
    agents.ts          # /agents subcommands
    approve.ts         # /approve subcommands
    search.ts          # /search subcommands
  embeds/
    issue.ts           # Issue embed and action row builders
    agent.ts           # Agent embed builders
    approval.ts        # Approval embed and action row builders
  handlers/
    buttons.ts         # All button interaction handlers
    modals.ts          # All modal submit handlers
  utils/
    auth.ts            # Role-based access helpers
    cache.ts           # 30s in-memory cache for agents/projects (autocomplete)
    config.ts          # Environment variable validation
    format.ts          # Emoji maps, relative time, budget bar
    pagination.ts      # Stateless pagination (state encoded in button custom_id)
  index.ts             # Bot bootstrap and interaction router
  poller.ts            # Polling loop for real-time notifications
scripts/
  deploy-commands.ts   # Registers slash commands with Discord
```

---

## Pagination

Pagination is stateless — no Redis required. Page number and filter context are encoded directly in each button's `custom_id`. This means the bot works out of the box with no external dependencies.

---

## Development

```bash
npm run dev        # Run with tsx (hot-ish reload via restart)
npm run build      # Compile TypeScript to dist/
npm start          # Run compiled output
```

After adding or changing slash command definitions, re-run:
```bash
npm run deploy-commands
```

---

## Deployment

The bot is a plain Node.js process. Run it anywhere alongside your Paperclip instance:

**PM2**
```bash
npm run build
pm2 start dist/index.js --name paperclip-bot
```

**Docker** (add your own Dockerfile — the built output in `dist/` with `node dist/index.js` is the entrypoint)

**Railway / Render / Fly.io** — set environment variables in the dashboard, point the start command to `npm start`.

---

## Paperclip API notes

A few non-obvious behaviours discovered during development:

- Single-resource endpoints (`GET /issues/:id`, `PATCH /issues/:id`, `POST /issues/:id/comments`) do **not** take a company prefix — use `/api/issues/:id`, not `/api/companies/:companyId/issues/:id`.
- Issue priority values are `low`, `medium`, `high`, `critical` — not `normal`.
- New issues default to `backlog` status unless you pass `"status": "todo"` explicitly. This bot defaults to `todo`.
- The permissions API (`PATCH /api/agents/:id/permissions`) requires both `canCreateAgents` and `canAssignTasks` in the same request.

---

## Roadmap

- [ ] Multi-company support (one Discord server per company)
- [ ] `/issue assign <id> <agent>` command
- [ ] Thread auto-seeding when polling detects new issues
- [ ] Heartbeat monitoring alerts (agent hasn't checked in for N minutes)

---

## License

MIT
