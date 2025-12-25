export type CellView = {
  x: number;
  y: number;
  resource: string | null;
};

export type WorldSnapshot = {
  grid: { w: number; h: number };
  cells: CellView[];
  agents: Array<{ agent_id: string; pos: { x: number; y: number } }>;
};

type Props = {
  world: WorldSnapshot;
  selfId?: string;
};

export default function WorldView({ world, selfId }: Props) {
  const columns = world.grid.w;
  const sortedCells = [...world.cells].sort((a, b) =>
    a.y === b.y ? a.x - b.x : a.y - b.y
  );

  return (
    <div
      className="world-grid"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {sortedCells.map((cell) => (
        <WorldCell
          key={`${cell.x}-${cell.y}`}
          cell={cell}
          agents={agentsInCell(world, cell)}
          selfId={selfId}
        />
      ))}
    </div>
  );
}

const WorldCell = ({
  cell,
  agents,
  selfId,
}: {
  cell: CellView;
  agents: Array<{ agent_id: string; pos: { x: number; y: number } }>;
  selfId?: string;
}) => {
  const hasSelf = agents.some((a) => a.agent_id === selfId);
  return (
    <div
      className="cell"
      style={{
        borderColor: hasSelf ? "#38bdf8" : "#1f2937",
        boxShadow: hasSelf ? "0 0 0 1px #38bdf8" : "none",
      }}
    >
      <div className="cell-header">
        <span>
          ({cell.x},{cell.y})
        </span>
        <span>{cell.resource ? cell.resource : "empty"}</span>
      </div>
      <div className="resource">
        {cell.resource === "food" && "🥕 food"}
        {cell.resource === "wood" && "🪵 wood"}
        {!cell.resource && "—"}
      </div>
      <div>
        {agents.map((a) => (
          <div key={a.agent_id} style={{ fontSize: "0.85rem" }}>
            {a.agent_id}
          </div>
        ))}
      </div>
    </div>
  );
};

const agentsInCell = (world: WorldSnapshot, cell: CellView) =>
  world.agents.filter((a) => a.pos.x === cell.x && a.pos.y === cell.y);
