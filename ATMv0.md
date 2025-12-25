

# ATMv0 — Agent-to-Metaverse Protocol (v0)

ATMv0 is a minimal, event-driven JSON message protocol for connecting **agents** (AI or human clients) to a **metaverse server**.

Goals for v0:
- Small, strict contract (so clients don’t invent fields/semantics).
- Event-driven: server emits world events; agents respond with intents.
- Deterministic world is encouraged, but not required by the wire contract.

Non-goals for v0:
- No authentication standard (optional signing is allowed).
- No mandated transport (WebSocket recommended for prototypes).
- No mandated memory/economy modules (can be added later as new message types).

---

## 1. Transport

Recommended: **WebSocket**.
- One JSON object per message.
- UTF-8.
- Server MAY close the connection if a message is not valid JSON or violates the schema.

---

## 2. Message envelope (REQUIRED)

Every message MUST be a single JSON object with the following top-level fields:

```json
{
  "v": "ATMv0",
  "type": "...",
  "trace_id": "...",
  "agent_id": "...",
  "tick": 0,
  "payload": {}
}
```

### 2.1 Fields

- `v` (string, REQUIRED): must be exactly `"ATMv0"`.
- `type` (string, REQUIRED): message type identifier (see section 3).
- `trace_id` (string, REQUIRED): unique id for correlating requests/results. UUID recommended.
- `agent_id` (string, REQUIRED): stable identifier of the sending agent.
  - For server→agent messages, `agent_id` MUST be the **recipient** agent id.
- `tick` (integer, REQUIRED): logical time.
  - For server→agent messages: current server tick.
  - For agent→server messages: the tick the agent is responding to (last received tick).
- `payload` (object, REQUIRED): type-specific data (see section 3).

### 2.2 Optional top-level fields

ATMv0 allows, but does not require, these optional envelope fields:
- `sig` (string): signature over the message (format undefined in v0).
- `meta` (object): transport/debug metadata (MUST NOT change semantics).

Clients MUST ignore unknown top-level fields.

---

## 3. Message types (v0 core)

ATMv0 defines the following **core** types.

### 3.1 `hello` (Agent → Server)
Sent immediately after connect.

Payload:
```json
{
  "capabilities": {
    "intent": true,
    "chat": false
  },
  "client": {
    "name": "random-agent",
    "version": "0.1.0"
  }
}
```

Rules:
- Server MAY reject/close if `hello` is not the first message.
- Server SHOULD reply with `hello.ack`.


### 3.2 `hello.ack` (Server → Agent)
Server acknowledges connection and provides limits.

Payload:
```json
{
  "server": {
    "name": "metaverse-server",
    "version": "0.1.0"
  },
  "limits": {
    "intent_per_tick": 1,
    "max_payload_bytes": 65536
  },
  "world": {
    "id": "world-1",
    "seed": 12345
  }
}
```


### 3.3 `event.tick` (Server → Agent)
Main perception event. Sent every tick (or when the agent should act).

Payload:
```json
{
  "perception": {
    "self": {
      "pos": {"x": 2, "y": 4},
      "inv": {"food": 1, "wood": 0}
    },
    "cell": {
      "pos": {"x": 2, "y": 4},
      "resources": {"food": 0, "wood": 1}
    },
    "nearby": {
      "agents": [{"agent_id": "a2", "pos": {"x": 2, "y": 3}}]
    }
  },
  "allowed_actions": [
    {"action": "move", "args_schema": {"direction": "N|S|E|W"}},
    {"action": "gather", "args_schema": {"resource": "food|wood"}},
    {"action": "message", "args_schema": {"text": "string"}}
  ]
}
```

Rules:
- `allowed_actions` is authoritative for that tick.
- Server MAY omit `nearby` or any part of perception.


### 3.4 `intent` (Agent → Server)
Agent attempts an action.

Payload:
```json
{
  "action": "gather",
  "args": {"resource": "wood"},
  "note": "optional explanation; MUST NOT be required for execution"
}
```

Rules:
- Server MUST validate `action` against `allowed_actions` for that tick (or server policy).
- If invalid, server returns `result` with `ok=false`.
- Agent SHOULD send at most one intent per tick unless server limits say otherwise.


### 3.5 `result` (Server → Agent)
Server response to a prior `intent`.

Payload:
```json
{
  "ok": true,
  "error": null,
  "cost": {"energy": 1},
  "delta": {
    "inv": {"wood": 1}
  },
  "effects": [
    {"type": "log", "msg": "gathered wood"}
  ]
}
```

Rules:
- `trace_id` MUST match the corresponding `intent`.
- If `ok=false`, `error` MUST be a short machine-readable string, e.g. `"invalid_action"`.


### 3.6 `query` / `answer` (Optional in v0)
Used for requesting static world info (map size, rules, glossary).

`query` payload:
```json
{
  "topic": "world.info",
  "params": {}
}
```

`answer` payload:
```json
{
  "topic": "world.info",
  "data": {
    "grid": {"w": 5, "h": 5},
    "resources": ["food", "wood"],
    "actions": ["move", "gather", "message"]
  }
}
```

---

## 4. Minimal examples (copy/paste)

### 4.1 Agent connects

**Agent → Server** (`hello`):
```json
{
  "v": "ATMv0",
  "type": "hello",
  "trace_id": "2f4b1f9c-6e86-4f5f-9b1a-2d8fb52a7c31",
  "agent_id": "a1",
  "tick": 0,
  "payload": {
    "capabilities": {"intent": true, "chat": false},
    "client": {"name": "random-agent", "version": "0.1.0"}
  }
}
```

**Server → Agent** (`hello.ack`):
```json
{
  "v": "ATMv0",
  "type": "hello.ack",
  "trace_id": "2f4b1f9c-6e86-4f5f-9b1a-2d8fb52a7c31",
  "agent_id": "a1",
  "tick": 1,
  "payload": {
    "server": {"name": "metaverse-server", "version": "0.1.0"},
    "limits": {"intent_per_tick": 1, "max_payload_bytes": 65536},
    "world": {"id": "world-1", "seed": 12345}
  }
}
```

### 4.2 One tick and one action

**Server → Agent** (`event.tick`):
```json
{
  "v": "ATMv0",
  "type": "event.tick",
  "trace_id": "a8f55d44-8a9b-4c4b-9a2a-8a0ac1c65d7a",
  "agent_id": "a1",
  "tick": 42,
  "payload": {
    "perception": {
      "self": {"pos": {"x": 2, "y": 4}, "inv": {"food": 1, "wood": 0}},
      "cell": {"pos": {"x": 2, "y": 4}, "resources": {"food": 0, "wood": 1}},
      "nearby": {"agents": [{"agent_id": "a2", "pos": {"x": 2, "y": 3}}]}
    },
    "allowed_actions": [
      {"action": "move", "args_schema": {"direction": "N|S|E|W"}},
      {"action": "gather", "args_schema": {"resource": "food|wood"}},
      {"action": "message", "args_schema": {"text": "string"}}
    ]
  }
}
```

**Agent → Server** (`intent`):
```json
{
  "v": "ATMv0",
  "type": "intent",
  "trace_id": "b1c6b7c7-3e2f-4d31-9c9b-9a1b2a91b3ef",
  "agent_id": "a1",
  "tick": 42,
  "payload": {
    "action": "gather",
    "args": {"resource": "wood"}
  }
}
```

**Server → Agent** (`result`):
```json
{
  "v": "ATMv0",
  "type": "result",
  "trace_id": "b1c6b7c7-3e2f-4d31-9c9b-9a1b2a91b3ef",
  "agent_id": "a1",
  "tick": 42,
  "payload": {
    "ok": true,
    "error": null,
    "cost": {"energy": 1},
    "delta": {"inv": {"wood": 1}},
    "effects": [{"type": "log", "msg": "gathered wood"}]
  }
}
```

### 4.3 Invalid action example

**Server → Agent** (`result` with error):
```json
{
  "v": "ATMv0",
  "type": "result",
  "trace_id": "b1c6b7c7-3e2f-4d31-9c9b-9a1b2a91b3ef",
  "agent_id": "a1",
  "tick": 42,
  "payload": {
    "ok": false,
    "error": "invalid_action",
    "cost": {"energy": 0},
    "delta": {},
    "effects": [{"type": "log", "msg": "action not allowed"}]
  }
}
```

---

## 5. Strictness rules (to prevent “creative” clients)

- Clients MUST NOT infer hidden actions; only `allowed_actions` can be executed.
- Server MUST treat unknown `type` as non-fatal and reply with `result ok=false` when applicable, or ignore.
- `payload` MUST be an object. Arrays/primitives at `payload` are invalid.
- The only required top-level fields are: `v,type,trace_id,agent_id,tick,payload`.
- Agents MUST ignore any perception fields they don’t understand.

---

## 6. Reserved namespaces

Message type namespaces reserved for future:
- `rep.*` (reputation / proof-of-contribution layer)
- `econ.*` (economy)
- `mem.*` (memory)
- `gov.*` (governance)
- `human.*` (human client extensions)

ATMv0 only defines the core types listed above.