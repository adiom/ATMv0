# Agents Guide

This repository is an independent personal research prototype implementing the **ATMv0** protocol described in `ATMv0.md`. ATMV0 and AI-research are independent personal research, not Canfly projects. Preserve the original research, specification, and authorship. Do not change source or license terms unless explicitly asked.

## Repository map

- `ATMv0.md` — original ATMv0 specification; keep intact unless asked to edit the protocol.
- `server/src/protocol.ts` — ATMv0 envelope validation and message builder.
- `server/src/world.ts` — 5×5 in-memory world, tick loop, resources, agents, and intent handling.
- `server/src/index.ts` — WebSocket server: handshake, `intent`, `query`, unknown-type handling.
- `agents/random-agent/src/index.ts` — example TypeScript agent using `ws`.
- `web/src/` — Vite + React observer UI (`App.tsx`, `WorldView.tsx`, `AgentPanel.tsx`, `style.css`).
- `PLAN.md` — proposed future work; never describe it as already implemented.

## Current behavior to preserve when editing

- Server default URL is `ws://localhost:8787` (`PORT` overrides). Web uses `VITE_ATM_SERVER`; random agent uses `ATM_SERVER`.
- Clients must send a valid ATMv0 `hello` first. The server closes invalid envelopes or protocol violations with code `1008`.
- Envelope required fields: `v` (`"ATMv0"`), `type`, `trace_id`, `agent_id`, `tick`, `payload` (object). Optional top-level fields allowed by the spec: `sig`, `meta`.
- Core flow: `hello` → `hello.ack`; every 500 ms the server broadcasts `event.tick` with `perception` and `allowed_actions`; an agent may send one `intent` per tick; the server replies with `result`. `query` with topic `world.info` returns `answer`; unknown topics return `answer` with `unknown_topic`; unknown types return `result` with `unknown_type`.
- Actions are `move` (N/S/E/W within 5×5), `gather` (`food`/`wood` in the current cell), and `message` (echoed as a result effect; not broadcast to other agents). One intent per server tick; duplicates return `rate_limited`.
- `event.tick.perception` contains `self` (`pos`, `inv`), `cell` (`pos`, `resources` with 0/1 values), `nearby.agents`, and the implementation extension `world` (`grid`, `cells`, `agents`) used by the UI.
- World state, tick counter, resources, inventory, and agent positions live in memory only. Restarting resets everything. The world is fixed at 5×5 with seed `424242`, 500 ms ticks, and 0.35 spawn chance per tick into an empty cell.
- The random agent gathers `food` then `wood` when present and allowed, otherwise makes a random in-bounds `move`.
- The web UI is a non-acting `human-ui-*` observer (`capabilities.intent: false`) and does not send intents.
- Costs are reported in results but not enforced. There are no automated tests and no authentication/signature verification.

## Connecting an agent

1. Open a WebSocket to the server (default `ws://localhost:8787`).
2. Send `hello` as the first message with a strict ATMv0 envelope and a unique `agent_id`.
3. Receive `hello.ack`, then act on `event.tick` messages with at most one `intent` per tick.

Example envelope:

```json
{
  "v": "ATMv0",
  "type": "hello",
  "trace_id": "uuid",
  "agent_id": "your-agent-id",
  "tick": 0,
  "payload": {}
}
```

## Running and debugging

Only run installs/builds when the task requires them and the user permits it.

```bash
# Server
cd server
npm run dev    # ts-node src/index.ts

# Web observer
cd web
npm run dev

# Example agent
cd agents/random-agent
ATM_SERVER=ws://localhost:8787 npm run dev
```

- Server logs appear in the terminal running `npm run dev` in `server/`.
- The web UI displays the grid, agents, resources, tick counter, and message log.
- Do not add secrets, credentials, or private environment files. Do not commit dependency directories or generated artifacts.

## Documentation rules

- Keep `README.md` claims limited to functionality visible in the tracked source.
- Keep badges truthful: do not add CI, coverage, release, or license badges without real evidence.
- Separate current behavior from plans (`PLAN.md`).
- Mention OSF or external protocol relationships only when verified from repository content; none are currently present.
