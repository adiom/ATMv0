import { useEffect, useMemo, useRef, useState } from "react";
import WorldView, { WorldSnapshot } from "./WorldView";
import AgentPanel, { AgentInfo } from "./AgentPanel";

type Envelope = {
  v: string;
  type: string;
  trace_id: string;
  agent_id: string;
  tick: number;
  payload: Record<string, any>;
};

const defaultWorld = (): WorldSnapshot => ({
  grid: { w: 5, h: 5 },
  cells: Array.from({ length: 25 }).map((_, idx) => ({
    x: idx % 5,
    y: Math.floor(idx / 5),
    resource: null,
  })),
  agents: [],
});

const WS_URL = import.meta.env.VITE_ATM_SERVER ?? "ws://localhost:8787";

export default function App() {
  const agentId = useMemo(
    () => `human-ui-${Math.random().toString(16).slice(2, 8)}`,
    []
  );
  const [world, setWorld] = useState<WorldSnapshot>(() => defaultWorld());
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [tick, setTick] = useState<number>(0);
  const [connected, setConnected] = useState<boolean>(false);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const socket = new WebSocket(WS_URL);
    socketRef.current = socket;

    socket.addEventListener("open", () => {
      setConnected(true);
      log(`connected to ${WS_URL}`);
      sendHello(socket, agentId);
    });

    socket.addEventListener("close", () => {
      setConnected(false);
      log("connection closed");
    });

    socket.addEventListener("message", (event) => {
      const parsed = safeParse(event.data.toString());
      if (!parsed) return;
      if (parsed.v !== "ATMv0") return;
      switch (parsed.type) {
        case "hello.ack":
          log("hello.ack received");
          break;
        case "event.tick":
          handleTick(parsed);
          break;
        case "result":
          log(`result: ${JSON.stringify(parsed.payload)}`);
          break;
        case "answer":
          log(`answer: ${JSON.stringify(parsed.payload)}`);
          break;
        default:
          log(`unknown message ${parsed.type}`);
      }
    });

    return () => {
      socket.close();
    };
  }, [agentId]);

  const handleTick = (msg: Envelope) => {
    setTick(msg.tick);
    const perception = msg.payload.perception ?? {};
    const worldView = perception.world as WorldSnapshot | undefined;
    if (worldView) {
      setWorld(worldView);
      setAgents(worldView.agents);
    } else {
      // degrade gracefully with at least self/cell info
      setAgents(
        perception.nearby?.agents
          ? perception.nearby.agents.concat(
              perception.self
                ? [{ agent_id: agentId, pos: perception.self.pos }]
                : []
            )
          : []
      );
    }
    log(`tick ${msg.tick}`);
  };

  const log = (line: string) => {
    setLogs((prev) => {
      const next = [`[${new Date().toLocaleTimeString()}] ${line}`, ...prev];
      return next.slice(0, 200);
    });
  };

  return (
    <div className="app-shell">
      <div className="panel">
        <div className="status-row">
          <span>Agent: {agentId}</span>
          <span>Status: {connected ? "connected" : "disconnected"}</span>
          <span>Tick: {tick}</span>
        </div>
        <WorldView world={world} selfId={agentId} />
      </div>
      <div className="panel">
        <h2>Agents</h2>
        <AgentPanel agents={agents} selfId={agentId} />
        <h2>Live log</h2>
        <div className="log">
          {logs.map((line, idx) => (
            <div key={idx} className="log-entry">
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const sendHello = (socket: WebSocket, agentId: string) => {
  const hello: Envelope = {
    v: "ATMv0",
    type: "hello",
    trace_id: crypto.randomUUID(),
    agent_id: agentId,
    tick: 0,
    payload: {
      capabilities: { intent: false, chat: false },
      client: { name: "human-ui", version: "0.1.0" },
    },
  };
  socket.send(JSON.stringify(hello));
};

const safeParse = (data: string): Envelope | null => {
  try {
    const obj = JSON.parse(data);
    if (
      typeof obj === "object" &&
      obj !== null &&
      obj.v === "ATMv0" &&
      typeof obj.type === "string"
    ) {
      return obj as Envelope;
    }
    return null;
  } catch {
    return null;
  }
};
