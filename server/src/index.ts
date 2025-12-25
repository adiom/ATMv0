import { WebSocketServer } from "ws";
import { buildMessage, parseMessage } from "./protocol";
import { World } from "./world";

const PORT = Number(process.env.PORT ?? 8787);

const world = new World();
world.start();

const wss = new WebSocketServer({ port: PORT });

console.log(`ATMv0 server listening on ws://localhost:${PORT}`);

wss.on("connection", (socket) => {
  let authed = false;
  let agentId: string | null = null;

  socket.on("message", (data) => {
    const parsed = parseMessage(data.toString());
    if (!parsed.ok) {
      socket.close(1008, parsed.error);
      return;
    }
    const msg = parsed.envelope;

    if (!authed) {
      if (msg.type !== "hello") {
        socket.close(1008, "hello_required");
        return;
      }
      if (world.hasAgent(msg.agent_id)) {
        socket.close(1008, "agent_id_in_use");
        return;
      }
      authed = true;
      agentId = msg.agent_id;
      world.addAgent(agentId, socket);
      const ack = buildMessage({
        type: "hello.ack",
        agentId,
        traceId: msg.trace_id,
        tick: world.getTick(),
        payload: {
          server: { name: "metaverse-server", version: "0.1.0" },
          limits: { intent_per_tick: 1, max_payload_bytes: 65536 },
          world: { id: world.worldId, seed: world.seed },
        },
      });
      socket.send(JSON.stringify(ack));
      return;
    }

    if (msg.agent_id !== agentId) {
      socket.close(1008, "agent_id_mismatch");
      return;
    }

    switch (msg.type) {
      case "intent": {
        const resultPayload = world.handleIntent(agentId, msg);
        const result = buildMessage({
          type: "result",
          agentId,
          tick: msg.tick,
          payload: resultPayload,
          traceId: msg.trace_id,
        });
        socket.send(JSON.stringify(result));
        break;
      }
      case "query": {
        const topic =
          typeof msg.payload.topic === "string" ? msg.payload.topic : "";
        const answer = buildMessage({
          type: "answer",
          agentId,
          tick: msg.tick,
          traceId: msg.trace_id,
          payload: {
            topic,
            data:
              topic === "world.info"
                ? world.getWorldInfo()
                : { note: "unknown_topic" },
          },
        });
        socket.send(JSON.stringify(answer));
        break;
      }
      default: {
        const rejection = buildMessage({
          type: "result",
          agentId,
          tick: msg.tick,
          traceId: msg.trace_id,
          payload: {
            ok: false,
            error: "unknown_type",
            cost: { energy: 0 },
            delta: {},
            effects: [{ type: "log", msg: "unknown_type" }],
          },
        });
        socket.send(JSON.stringify(rejection));
      }
    }
  });

  socket.on("close", () => {
    if (agentId) {
      world.removeAgent(agentId);
    }
  });
});
