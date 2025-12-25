export type AgentInfo = { agent_id: string; pos: { x: number; y: number } };

type Props = {
  agents: AgentInfo[];
  selfId?: string;
};

export default function AgentPanel({ agents, selfId }: Props) {
  if (!agents.length) {
    return <div className="agents-list">No agents connected yet.</div>;
  }
  return (
    <div className="agents-list">
      {agents.map((agent) => (
        <div
          key={agent.agent_id}
          className="agent-pill"
          style={{
            borderColor: agent.agent_id === selfId ? "#38bdf8" : "#1f2937",
          }}
        >
          <span>{agent.agent_id}</span>
          <span>
            ({agent.pos.x},{agent.pos.y})
          </span>
        </div>
      ))}
    </div>
  );
}
