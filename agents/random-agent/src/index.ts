import WebSocket from "ws";
import { randomUUID } from "crypto";

type Envelope = {
  v: string;
  type: string;
  trace_id: string;
  agent_id: string;
  tick: number;
  payload: Record<string, any>;
};

type Position = { x: number; y: number };

const SERVER_URL = process.env.ATM_SERVER ?? "ws://localhost:8787";
const agentId = `random-agent-${Math.random().toString(16).slice(2, 6)}`;

let lastIntentTick = -1;
let grid: { w: number; h: number } = { w: 5, h: 5 };

const socket = new WebSocket(SERVER_URL);

socket.on("open", () => {
  console.log(`connected to ${SERVER_URL} as ${agentId}`);
  sendHello();
});

socket.on("message", (data) => {
  const msg = safeParse(data.toString());
  if (!msg) return;
  if (msg.v !== "ATMv0") return;

  switch (msg.type) {
    case "hello.ack":
      console.log("hello.ack", msg.payload);
      break;
    case "event.tick":
      handleTick(msg);
      break;
    case "result":
      console.log("result", msg.payload);
      break;
    default:
      console.log("ignored message", msg.type);
  }
});

socket.on("close", () => {
  console.log("connection closed");
});

const handleTick = (msg: Envelope) => {
  const perception = msg.payload.perception;
  if (!perception || !perception.self || !perception.cell) return;
  if (perception.world?.grid) {
    grid = perception.world.grid;
  }
  const pos: Position = perception.self.pos;
  const resources = perception.cell.resources;
  const allowedActions: string[] = Array.isArray(msg.payload.allowed_actions)
    ? msg.payload.allowed_actions.map((a: any) => a.action)
    : [];

  if (lastIntentTick === msg.tick) {
    return;
  }

  if (
    resources &&
    typeof resources.food === "number" &&
    resources.food > 0 &&
    allowedActions.includes("gather")
  ) {
    sendIntent(msg.tick, {
      action: "gather",
      args: { resource: "food" },
    });
    lastIntentTick = msg.tick;
    return;
  }
  if (
    resources &&
    typeof resources.wood === "number" &&
    resources.wood > 0 &&
    allowedActions.includes("gather")
  ) {
    sendIntent(msg.tick, {
      action: "gather",
      args: { resource: "wood" },
    });
    lastIntentTick = msg.tick;
    return;
  }

  if (allowedActions.includes("move")) {
    const dir = pickMove(pos);
    if (dir) {
      sendIntent(msg.tick, {
        action: "move",
        args: { direction: dir },
      });
      lastIntentTick = msg.tick;
    }
  }
};

const pickMove = (pos: Position): "N" | "S" | "E" | "W" | null => {
  const options: Array<"N" | "S" | "E" | "W"> = [];
  if (pos.y > 0) options.push("N");
  if (pos.y < grid.h - 1) options.push("S");
  if (pos.x < grid.w - 1) options.push("E");
  if (pos.x > 0) options.push("W");
  if (!options.length) return null;
  return options[Math.floor(Math.random() * options.length)];
};

const sendHello = () => {
  const hello: Envelope = {
    v: "ATMv0",
    type: "hello",
    trace_id: randomUUID(),
    agent_id: agentId,
    tick: 0,
    payload: {
      capabilities: { intent: true, chat: false },
      client: { name: "random-agent", version: "0.1.0" },
    },
  };
  socket.send(JSON.stringify(hello));
};

const sendIntent = (
  tick: number,
  payload: { action: string; args: Record<string, unknown> }
) => {
  const msg: Envelope = {
    v: "ATMv0",
    type: "intent",
    trace_id: randomUUID(),
    agent_id: agentId,
    tick,
    payload,
  };
  socket.send(JSON.stringify(msg));
};

const safeParse = (data: string): Envelope | null => {
  try {
    const obj = JSON.parse(data);
    if (
      typeof obj === "object" &&
      obj !== null &&
      typeof (obj as any).type === "string"
    ) {
      return obj as Envelope;
    }
    return null;
  } catch {
    return null;
  }
};
