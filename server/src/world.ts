import WebSocket from "ws";
import { buildMessage, Envelope } from "./protocol";

export type Resource = "food" | "wood";
export type Direction = "N" | "S" | "E" | "W";
export type Position = { x: number; y: number };

type Cell = { resource: Resource | null };

type AgentState = {
  id: string;
  socket: WebSocket;
  pos: Position;
  inv: Record<Resource, number>;
  lastIntentTick: number | null;
};

export type IntentPayload = {
  action: "move" | "gather" | "message";
  args?: Record<string, unknown>;
  note?: string;
};

type ResultPayload = {
  ok: boolean;
  error: string | null;
  cost: { energy: number };
  delta: { inv?: Partial<Record<Resource, number>>; pos?: Position };
  effects: Array<{ type: "log"; msg: string }>;
};

type AllowedAction = {
  action: IntentPayload["action"];
  args_schema: Record<string, string>;
};

const GRID_SIZE = 5;
const TICK_MS = 500;
const WORLD_SEED = 424242;

class RNG {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed >>> 0;
  }

  next(): number {
    this.seed = (1664525 * this.seed + 1013904223) % 0xffffffff;
    return this.seed / 0xffffffff;
  }

  pick<T>(items: T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}

export class World {
  private grid: Cell[][];
  private agents = new Map<string, AgentState>();
  private tick = 0;
  private spawnRng: RNG;
  private placementRng: RNG;
  private timer?: NodeJS.Timeout;
  readonly worldId = "world-1";
  readonly seed = WORLD_SEED;

  constructor() {
    this.grid = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => ({ resource: null }))
    );
    this.spawnRng = new RNG(WORLD_SEED);
    this.placementRng = new RNG(WORLD_SEED + 1);
  }

  start() {
    this.timer = setInterval(() => this.step(), TICK_MS);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  addAgent(id: string, socket: WebSocket): AgentState {
    const pos: Position = {
      x: Math.floor(this.placementRng.next() * GRID_SIZE),
      y: Math.floor(this.placementRng.next() * GRID_SIZE),
    };
    const state: AgentState = {
      id,
      socket,
      pos,
      inv: { food: 0, wood: 0 },
      lastIntentTick: null,
    };
    this.agents.set(id, state);
    return state;
  }

  hasAgent(id: string) {
    return this.agents.has(id);
  }

  removeAgent(id: string) {
    this.agents.delete(id);
  }

  handleIntent(agentId: string, envelope: Envelope): ResultPayload {
    const state = this.agents.get(agentId);
    if (!state) {
      return this.failure("unknown_agent");
    }
    if (state.lastIntentTick === this.tick) {
      return this.failure("rate_limited");
    }
    state.lastIntentTick = this.tick;

    const payload = envelope.payload as Record<string, unknown>;
    const action = payload.action;
    const args = (payload.args as Record<string, unknown>) || {};
    if (action !== "move" && action !== "gather" && action !== "message") {
      return this.failure("invalid_action");
    }
    if (action === "move") {
      const dir = args.direction;
      if (dir !== "N" && dir !== "S" && dir !== "E" && dir !== "W") {
        return this.failure("invalid_args");
      }
      const nextPos = this.computeMove(state.pos, dir);
      if (!nextPos) {
        return this.failure("out_of_bounds");
      }
      state.pos = nextPos;
      return {
        ok: true,
        error: null,
        cost: { energy: 1 },
        delta: { pos: { ...nextPos } },
        effects: [{ type: "log", msg: `moved ${dir}` }],
      };
    }

    if (action === "gather") {
      const resource = args.resource;
      if (resource !== "food" && resource !== "wood") {
        return this.failure("invalid_args");
      }
      const cell = this.grid[state.pos.y][state.pos.x];
      if (cell.resource !== resource) {
        return this.failure("nothing_to_gather");
      }
      cell.resource = null;
      state.inv[resource] += 1;
      return {
        ok: true,
        error: null,
        cost: { energy: 1 },
        delta: { inv: { [resource]: 1 } },
        effects: [{ type: "log", msg: `gathered ${resource}` }],
      };
    }

    // message
    const text = typeof args.text === "string" ? args.text : "";
    return {
      ok: true,
      error: null,
      cost: { energy: 0 },
      delta: {},
      effects: [{ type: "log", msg: text ? `message: ${text}` : "message" }],
    };
  }

  private failure(error: string): ResultPayload {
    return {
      ok: false,
      error,
      cost: { energy: 0 },
      delta: {},
      effects: [{ type: "log", msg: error }],
    };
  }

  private step() {
    this.tick += 1;
    this.spawnResources();
    this.broadcastTick();
  }

  getTick() {
    return this.tick;
  }

  getWorldInfo() {
    return {
      grid: { w: GRID_SIZE, h: GRID_SIZE },
      resources: ["food", "wood"],
      actions: ["move", "gather", "message"],
    };
  }

  private spawnResources() {
    const chance = 0.35;
    if (this.spawnRng.next() > chance) return;
    const x = Math.floor(this.spawnRng.next() * GRID_SIZE);
    const y = Math.floor(this.spawnRng.next() * GRID_SIZE);
    const cell = this.grid[y][x];
    if (cell.resource === null) {
      cell.resource = this.spawnRng.pick<Resource>(["food", "wood"]);
    }
  }

  private broadcastTick() {
    const allowedActions = this.allowedActions();
    for (const state of this.agents.values()) {
      if (state.socket.readyState !== WebSocket.OPEN) continue;
      const perception = this.buildPerception(state);
      const message = buildMessage({
        type: "event.tick",
        agentId: state.id,
        tick: this.tick,
        payload: {
          perception,
          allowed_actions: allowedActions,
        },
      });
      state.socket.send(JSON.stringify(message));
    }
  }

  private buildPerception(agent: AgentState) {
    const cell = this.grid[agent.pos.y][agent.pos.x];
    const nearby = Array.from(this.agents.values())
      .filter((a) => a.id !== agent.id)
      .map((a) => ({ agent_id: a.id, pos: { ...a.pos } }));
    const cells = [];
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        cells.push({
          x,
          y,
          resource: this.grid[y][x].resource,
        });
      }
    }
    return {
      self: { pos: { ...agent.pos }, inv: { ...agent.inv } },
      cell: { pos: { ...agent.pos }, resources: this.resourcesForCell(cell) },
      nearby: { agents: nearby },
      world: {
        grid: { w: GRID_SIZE, h: GRID_SIZE },
        cells,
        agents: Array.from(this.agents.values()).map((a) => ({
          agent_id: a.id,
          pos: { ...a.pos },
        })),
      },
    };
  }

  private resourcesForCell(cell: Cell) {
    return {
      food: cell.resource === "food" ? 1 : 0,
      wood: cell.resource === "wood" ? 1 : 0,
    };
  }

  private computeMove(pos: Position, direction: Direction): Position | null {
    const next = { ...pos };
    if (direction === "N") next.y -= 1;
    if (direction === "S") next.y += 1;
    if (direction === "E") next.x += 1;
    if (direction === "W") next.x -= 1;
    if (
      next.x < 0 ||
      next.y < 0 ||
      next.x >= GRID_SIZE ||
      next.y >= GRID_SIZE
    ) {
      return null;
    }
    return next;
  }

  private allowedActions(): AllowedAction[] {
    return [
      { action: "move", args_schema: { direction: "N|S|E|W" } },
      { action: "gather", args_schema: { resource: "food|wood" } },
      { action: "message", args_schema: { text: "string" } },
    ];
  }
}
