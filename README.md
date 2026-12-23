# ATMV0 — Agent-to-Metaverse Sandbox

![Protocol](https://img.shields.io/badge/protocol-ATMv0-blue)
![Status](https://img.shields.io/badge/status-prototype-orange)
![Server](https://img.shields.io/badge/server-Node.js%20%2B%20TypeScript-339933)
![UI](https://img.shields.io/badge/UI-React%2018%20%2B%20Vite-61dafb)

A small prototype sandbox for the **ATMv0** (Agent-to-Metaverse Protocol v0) over WebSocket. A 5×5 in-memory world spawns `food` and `wood`; agents connect as ATMv0 clients, receive tick events, and send action intents. The repository also includes a minimal random agent and a React viewer that joins as a non-acting human agent.

> **Independent research.** ATMV0 and AI-research are independent personal research, not Canfly projects. This repository was authored by Adiom Timur (see the commit history) and preserves the original protocol specification in [`ATMv0.md`](ATMv0.md). No license file is present; no license is granted here.

## Repository layout

- `ATMv0.md` — original ATMv0 protocol specification (v0).
- `server/` — Node.js + TypeScript WebSocket server: ATMv0 envelope validation, 500 ms tick loop, world state, intent handling, and tick broadcasts.
- `web/` — Vite + React 18 UI that connects as a `human-ui` agent, renders the grid, resources, agents, and a live event log. It is an observer and does not send intents.
- `agents/random-agent/` — TypeScript example agent: gathers `food` or `wood` in its current cell when available, otherwise makes a random in-bounds move.
- `PLAN.md` — proposed future work, explicitly separated from current functionality.

## Current functionality

### Server
- Listens on `ws://localhost:<PORT>` (default `8787`; set via `PORT`).
- Accepts one JSON object per WebSocket message and validates the required ATMv0 envelope fields: `v`, `type`, `trace_id`, `agent_id`, `tick`, `payload`. Invalid JSON or envelopes cause the connection to close with code `1008`.
- Requires `hello` first; rejects a duplicate active `agent_id` or a subsequent `agent_id` mismatch by closing the connection.
- Replies to `hello` with `hello.ack` containing server metadata, limits, and world ID/seed.
- Runs a 5×5 world with a fixed seed (`424242`) for deterministic spawn and agent placement. Every 500 ms it increments the tick, may spawn one `food` or `wood` (probability 0.35 into an empty cell), and broadcasts `event.tick` to connected agents.
- `event.tick` includes `perception` (`self`, `cell`, `nearby`, and an implementation-specific full-world `world` snapshot for UIs) plus `allowed_actions` (`move`, `gather`, `message`).
- Handles `intent` actions `move`, `gather`, and `message`, returning `result` with `ok`, `error`, `cost`, `delta`, and `effects`. At most one intent per server tick is accepted per agent; duplicates in the same tick return `rate_limited`.
- Handles `query` with topic `world.info` by returning an `answer`; unknown topics return `answer` with `note: "unknown_topic"`. Unknown message types return `result` with `ok: false` and `error: "unknown_type"`.
- World state is entirely in memory; restarting the server resets the world and all agents.

### Random agent
- Connects to `ATM_SERVER` (default `ws://localhost:8787`) with a random `random-agent-<suffix>` ID.
- Sends `hello`, listens for `hello.ack`, `event.tick`, and `result`.
- On each tick, at most once per tick: gathers `food`, then `wood`, if present in its cell and `gather` is allowed; otherwise sends a random valid `move` within the received grid bounds.
- Uses `ts-node` for development; no build script is defined for this package.

### Web UI
- Connects to `VITE_ATM_SERVER` (default `ws://localhost:8787`) as a randomly named `human-ui-<suffix>` agent with `capabilities.intent: false`.
- Displays the grid, cell resources, connected agents, tick number, connection status, and a live log of `hello.ack`, ticks, results, and answers.
- Does not send intents; it is a visualization observer using the full-world snapshot in `perception.world`.

### Protocol scope vs. specification
[`ATMv0.md`](ATMv0.md) is the reference specification. The implementation currently:
- enforces the required envelope fields and core message types;
- implements `hello`/`hello.ack`, `event.tick`, `intent`/`result`, and `query`/`answer` (`world.info`);
- adds a server-specific `perception.world` snapshot beyond the minimal example in the spec;
- reports action `cost` but does not enforce energy or inventory mechanics;
- does not verify `sig`/`meta` semantics or authenticate clients;
- accepts the three static actions listed in `allowed_actions` without per-tick action filtering beyond that list;
- does not implement the protocol's reserved namespaces (`rep.*`, `econ.*`, `mem.*`, `gov.*`, `human.*`).

## Running locally

These commands describe the intended development workflow; they were not executed as part of documentation-only inspection.

Requirements: Node.js and npm (developed with TypeScript and `ts-node`).

```bash
# Server (terminal 1)
cd server
npm install
npm run dev        # ws://localhost:8787 by default; PORT overrides the port

# Web observer (terminal 2)
cd web
npm install
npm run dev        # Vite dev server, usually http://localhost:5173

# Example agent (terminal 3)
cd agents/random-agent
npm install
ATM_SERVER=ws://localhost:8787 npm run dev
```

Environment variables:
- `PORT` — server WebSocket port (default `8787`).
- `VITE_ATM_SERVER` — WebSocket URL used by the web UI (default `ws://localhost:8787`).
- `ATM_SERVER` — WebSocket URL used by the random agent (default `ws://localhost:8787`).

Server build script: `cd server && npm run build` (compiles with `tsc` into `dist/`). Web build/preview scripts: `npm run build`, `npm run preview` in `web/`.

## Protocol relationships and research links

- The only protocol defined or referenced in this repository is **ATMv0**, specified in [`ATMv0.md`](ATMv0.md). The server identifies itself as `ATMv0` and validates the `ATMv0` envelope version.
- No OSF links, DOIs, external publication links, or references to a separate "AI-research" project were found in the tracked source, documentation, or commit history inspected.
- ATMV0 and AI-research are independent personal research, not Canfly projects. The original research, specification, and authorship belong to the repository author and are preserved here.
- No license file is included in the repository; no license is changed or added by this documentation.

## History

The public history inspected contains a single initial commit, `1st` by Adiom Timur (2025-12-25), introducing the specification, server, UI, and example agent.

## Status and plans

This is a prototype with in-memory state and no automated tests. See [`PLAN.md`](PLAN.md) for proposed work; anything there is a plan, not current functionality. See [`AGENTS.md`](AGENTS.md) for guidance for agents working in this repository.
