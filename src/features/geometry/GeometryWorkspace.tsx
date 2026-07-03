import { useMemo, useRef, useState } from 'react';
import {
  BoxSelect,
  Brackets,
  GitBranch,
  MousePointer2,
  Pentagon,
  RotateCcw,
  ScanLine,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  buildContainmentTree,
  convexHull,
  GeometryPolygon,
  isSelfIntersecting,
  Point,
  polygonArea,
  polygonsIntersect,
  PolygonTreeNode,
  Rectangle,
  rectangleUnionArea,
} from './geometry';

type GeometryTool = 'playground' | 'convexHull' | 'sweepLine' | 'containment';

const COLORS = ['#818cf8', '#34d399', '#fb7185', '#fbbf24', '#38bdf8', '#c084fc'];
const primaryButton =
  'rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-40';
const secondaryButton =
  'rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';

const toSvgPoint = (svg: SVGSVGElement, clientX: number, clientY: number): Point => {
  const bounds = svg.getBoundingClientRect();
  return {
    x: Math.round(((clientX - bounds.left) / bounds.width) * 800),
    y: Math.round(((clientY - bounds.top) / bounds.height) * 500),
  };
};

const pointsAttribute = (points: Point[]) =>
  points.map((point) => `${point.x},${point.y}`).join(' ');

function GridBackground() {
  return (
    <>
      <defs>
        <pattern id="geometry-grid" width="25" height="25" patternUnits="userSpaceOnUse">
          <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#1e293b" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="800" height="500" fill="#020617" />
      <rect width="800" height="500" fill="url(#geometry-grid)" />
    </>
  );
}

function CanvasCard({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint: string;
}) {
  return (
    <div className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-lg">
      <div className="mb-3 flex items-center gap-2 text-2xs text-slate-400">
        <MousePointer2 size={13} className="text-indigo-400" />
        {hint}
      </div>
      {children}
    </div>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 font-mono text-lg font-bold text-slate-100">{value}</div>
    </div>
  );
}

function PolygonCanvas({
  polygons,
  currentPoints,
  onAddPoint,
  overlay,
}: {
  polygons: GeometryPolygon[];
  currentPoints: Point[];
  onAddPoint: (point: Point) => void;
  overlay?: React.ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 800 500"
      className="aspect-[8/5] w-full cursor-crosshair rounded-lg border border-slate-800"
      onClick={(event) => onAddPoint(toSvgPoint(event.currentTarget, event.clientX, event.clientY))}
      aria-label="Interactive geometry canvas"
    >
      <GridBackground />
      {polygons.map((polygon) => (
        <g key={polygon.id}>
          <polygon
            points={pointsAttribute(polygon.points)}
            fill={polygon.color}
            fillOpacity="0.18"
            stroke={polygon.color}
            strokeWidth="3"
          />
          <text
            x={polygon.points[0]?.x + 8}
            y={polygon.points[0]?.y - 8}
            fill={polygon.color}
            fontSize="13"
            fontWeight="700"
          >
            {polygon.name}
          </text>
        </g>
      ))}
      {currentPoints.length > 0 && (
        <>
          <polyline
            points={pointsAttribute(currentPoints)}
            fill="none"
            stroke="#a5b4fc"
            strokeWidth="3"
            strokeDasharray="7 5"
          />
          {currentPoints.map((point, index) => (
            <circle key={`${point.x}-${point.y}-${index}`} cx={point.x} cy={point.y} r="6" fill="#c7d2fe" />
          ))}
        </>
      )}
      {overlay}
    </svg>
  );
}

function PolygonPlayground() {
  const [polygons, setPolygons] = useState<GeometryPolygon[]>([]);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [message, setMessage] = useState('Click the canvas to place polygon vertices.');

  const finishPolygon = () => {
    if (currentPoints.length < 3) {
      setMessage('A polygon needs at least three vertices.');
      return;
    }
    if (isSelfIntersecting(currentPoints)) {
      setMessage('That polygon crosses itself. Undo a point and try again.');
      return;
    }

    setPolygons((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        name: `Polygon ${previous.length + 1}`,
        color: COLORS[previous.length % COLORS.length],
        points: currentPoints,
      },
    ]);
    setCurrentPoints([]);
    setMessage('Polygon saved. Start clicking to draw another.');
  };

  return (
    <div className="flex flex-col gap-5 xl:flex-row">
      <CanvasCard hint="Click to add vertices. Points connect in the order you place them.">
        <PolygonCanvas
          polygons={polygons}
          currentPoints={currentPoints}
          onAddPoint={(point) => setCurrentPoints((previous) => [...previous, point])}
        />
      </CanvasCard>
      <aside className="w-full space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 xl:w-80">
        <div>
          <h2 className="font-semibold text-slate-100">Polygon Playground</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{message}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Draft vertices" value={currentPoints.length} />
          <Stat label="Saved shapes" value={polygons.length} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className={primaryButton} onClick={finishPolygon} disabled={currentPoints.length < 3}>
            Finish polygon
          </button>
          <button
            className={secondaryButton}
            onClick={() => setCurrentPoints((previous) => previous.slice(0, -1))}
            disabled={currentPoints.length === 0}
          >
            <Undo2 size={13} className="mr-1 inline" /> Undo point
          </button>
          <button
            className={`${secondaryButton} col-span-2`}
            onClick={() => {
              setPolygons([]);
              setCurrentPoints([]);
              setMessage('Canvas cleared. Click to begin a polygon.');
            }}
          >
            <RotateCcw size={13} className="mr-1 inline" /> Clear canvas
          </button>
        </div>
        <div className="space-y-2">
          {polygons.map((polygon) => (
            <div
              key={polygon.id}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3"
            >
              <div>
                <div className="text-xs font-semibold" style={{ color: polygon.color }}>
                  {polygon.name}
                </div>
                <div className="text-[10px] text-slate-500">
                  {polygon.points.length} vertices · area {polygonArea(polygon.points).toFixed(0)}
                </div>
              </div>
              <button
                className="text-slate-500 transition hover:text-rose-400"
                onClick={() => setPolygons((previous) => previous.filter(({ id }) => id !== polygon.id))}
                aria-label={`Delete ${polygon.name}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

function ConvexHullLab() {
  const [points, setPoints] = useState<Point[]>([]);
  const hull = useMemo(() => convexHull(points), [points]);

  return (
    <div className="flex flex-col gap-5 xl:flex-row">
      <CanvasCard hint="Place points anywhere; the monotonic-chain hull updates immediately.">
        <svg
          viewBox="0 0 800 500"
          className="aspect-[8/5] w-full cursor-crosshair rounded-lg border border-slate-800"
          onClick={(event) =>
            setPoints((previous) => [
              ...previous,
              toSvgPoint(event.currentTarget, event.clientX, event.clientY),
            ])
          }
          aria-label="Convex hull canvas"
        >
          <GridBackground />
          {hull.length >= 3 && (
            <polygon
              points={pointsAttribute(hull)}
              fill="#6366f1"
              fillOpacity="0.2"
              stroke="#818cf8"
              strokeWidth="4"
            />
          )}
          {points.map((point, index) => (
            <g key={`${point.x}-${point.y}-${index}`}>
              <circle cx={point.x} cy={point.y} r="7" fill="#e2e8f0" stroke="#6366f1" strokeWidth="3" />
              <text x={point.x + 10} y={point.y - 10} fill="#94a3b8" fontSize="12">
                P{index + 1}
              </text>
            </g>
          ))}
        </svg>
      </CanvasCard>
      <aside className="w-full space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 xl:w-80">
        <div>
          <h2 className="font-semibold text-slate-100">Convex Hull</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Finds the smallest convex polygon containing every point in O(n log n) time.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Input points" value={points.length} />
          <Stat label="Hull points" value={hull.length} />
          <div className="col-span-2">
            <Stat label="Hull area" value={polygonArea(hull).toFixed(0)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            className={secondaryButton}
            onClick={() => setPoints((previous) => previous.slice(0, -1))}
            disabled={points.length === 0}
          >
            <Undo2 size={13} className="mr-1 inline" /> Undo
          </button>
          <button className={secondaryButton} onClick={() => setPoints([])} disabled={points.length === 0}>
            <RotateCcw size={13} className="mr-1 inline" /> Reset
          </button>
        </div>
        <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-3 font-mono text-[11px] leading-relaxed text-indigo-200/80">
          Sort by x-coordinate → build lower hull → build upper hull → join both chains
        </div>
      </aside>
    </div>
  );
}

function SweepLineLab() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [rectangles, setRectangles] = useState<Rectangle[]>([]);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [dragEnd, setDragEnd] = useState<Point | null>(null);
  const area = useMemo(() => rectangleUnionArea(rectangles), [rectangles]);

  const finishRectangle = (point: Point) => {
    if (!dragStart) return;
    const rectangle = {
      id: crypto.randomUUID(),
      x1: Math.min(dragStart.x, point.x),
      y1: Math.min(dragStart.y, point.y),
      x2: Math.max(dragStart.x, point.x),
      y2: Math.max(dragStart.y, point.y),
    };
    if (rectangle.x2 - rectangle.x1 >= 8 && rectangle.y2 - rectangle.y1 >= 8) {
      setRectangles((previous) => [...previous, rectangle]);
    }
    setDragStart(null);
    setDragEnd(null);
  };

  const preview =
    dragStart && dragEnd
      ? {
          x: Math.min(dragStart.x, dragEnd.x),
          y: Math.min(dragStart.y, dragEnd.y),
          width: Math.abs(dragEnd.x - dragStart.x),
          height: Math.abs(dragEnd.y - dragStart.y),
        }
      : null;

  return (
    <div className="flex flex-col gap-5 xl:flex-row">
      <CanvasCard hint="Drag to draw overlapping rectangles; union area is counted only once.">
        <svg
          ref={svgRef}
          viewBox="0 0 800 500"
          className="aspect-[8/5] w-full cursor-crosshair rounded-lg border border-slate-800"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            const point = toSvgPoint(event.currentTarget, event.clientX, event.clientY);
            setDragStart(point);
            setDragEnd(point);
          }}
          onPointerMove={(event) => {
            if (dragStart && svgRef.current) {
              setDragEnd(toSvgPoint(svgRef.current, event.clientX, event.clientY));
            }
          }}
          onPointerUp={(event) =>
            finishRectangle(toSvgPoint(event.currentTarget, event.clientX, event.clientY))
          }
          aria-label="Sweep line rectangle canvas"
        >
          <GridBackground />
          {rectangles.map((rectangle, index) => (
            <g key={rectangle.id}>
              <rect
                x={rectangle.x1}
                y={rectangle.y1}
                width={rectangle.x2 - rectangle.x1}
                height={rectangle.y2 - rectangle.y1}
                fill={COLORS[index % COLORS.length]}
                fillOpacity="0.2"
                stroke={COLORS[index % COLORS.length]}
                strokeWidth="3"
              />
              <text x={rectangle.x1 + 8} y={rectangle.y1 + 18} fill="#cbd5e1" fontSize="12">
                R{index + 1}
              </text>
            </g>
          ))}
          {preview && (
            <rect
              {...preview}
              fill="#818cf8"
              fillOpacity="0.12"
              stroke="#a5b4fc"
              strokeWidth="3"
              strokeDasharray="7 5"
            />
          )}
        </svg>
      </CanvasCard>
      <aside className="w-full space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 xl:w-80">
        <div>
          <h2 className="font-semibold text-slate-100">Sweep-Line Union</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Sweeps across x-events while merging active y-intervals to measure covered area.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Rectangles" value={rectangles.length} />
          <Stat label="Union area" value={area.toFixed(0)} />
        </div>
        <button
          className={`${secondaryButton} w-full`}
          onClick={() => setRectangles([])}
          disabled={rectangles.length === 0}
        >
          <RotateCcw size={13} className="mr-1 inline" /> Clear rectangles
        </button>
        <div className="max-h-56 space-y-2 overflow-auto">
          {rectangles.map((rectangle, index) => (
            <div
              key={rectangle.id}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs"
            >
              <span style={{ color: COLORS[index % COLORS.length] }}>
                R{index + 1}: {(rectangle.x2 - rectangle.x1) * (rectangle.y2 - rectangle.y1)}
              </span>
              <button
                className="text-slate-500 hover:text-rose-400"
                onClick={() =>
                  setRectangles((previous) => previous.filter(({ id }) => id !== rectangle.id))
                }
                aria-label={`Delete rectangle ${index + 1}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

function TreeBranch({
  node,
  polygons,
  depth = 0,
}: {
  node: PolygonTreeNode;
  polygons: GeometryPolygon[];
  depth?: number;
}) {
  const polygon = polygons.find(({ id }) => id === node.polygonId);
  return (
    <div className={depth === 0 ? '' : 'ml-4 border-l border-slate-700 pl-3'}>
      <div className="my-1 flex items-center gap-2 text-xs text-slate-300">
        <span
          className="h-2.5 w-2.5 rounded-sm"
          style={{ backgroundColor: polygon?.color ?? '#475569' }}
        />
        {polygon?.name ?? 'Canvas (root)'}
      </div>
      {node.children.map((child) => (
        <TreeBranch key={child.polygonId} node={child} polygons={polygons} depth={depth + 1} />
      ))}
    </div>
  );
}

function ContainmentTreeLab() {
  const [polygons, setPolygons] = useState<GeometryPolygon[]>([]);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [message, setMessage] = useState('Draw nested, non-overlapping polygons.');
  const tree = useMemo(() => buildContainmentTree(polygons), [polygons]);

  const finishPolygon = () => {
    if (currentPoints.length < 3) {
      setMessage('A polygon needs at least three vertices.');
      return;
    }
    if (isSelfIntersecting(currentPoints)) {
      setMessage('The draft crosses itself and cannot enter the containment tree.');
      return;
    }
    if (polygons.some((polygon) => polygonsIntersect(polygon.points, currentPoints))) {
      setMessage('Polygon boundaries cannot cross or touch in a containment tree.');
      return;
    }

    setPolygons((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        name: `Polygon ${previous.length + 1}`,
        color: COLORS[previous.length % COLORS.length],
        points: currentPoints,
      },
    ]);
    setCurrentPoints([]);
    setMessage('Tree updated. Draw inside an existing polygon to create a child.');
  };

  return (
    <div className="flex flex-col gap-5 xl:flex-row">
      <CanvasCard hint="Draw outer polygons first, then place smaller polygons inside them.">
        <PolygonCanvas
          polygons={polygons}
          currentPoints={currentPoints}
          onAddPoint={(point) => setCurrentPoints((previous) => [...previous, point])}
        />
      </CanvasCard>
      <aside className="w-full space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 xl:w-80">
        <div>
          <h2 className="font-semibold text-slate-100">Containment Tree</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{message}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className={primaryButton} onClick={finishPolygon} disabled={currentPoints.length < 3}>
            Finish polygon
          </button>
          <button
            className={secondaryButton}
            onClick={() => setCurrentPoints((previous) => previous.slice(0, -1))}
            disabled={currentPoints.length === 0}
          >
            <Undo2 size={13} className="mr-1 inline" /> Undo
          </button>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
          <TreeBranch node={tree} polygons={polygons} />
        </div>
        <button
          className={`${secondaryButton} w-full`}
          onClick={() => {
            setPolygons([]);
            setCurrentPoints([]);
          }}
          disabled={polygons.length === 0 && currentPoints.length === 0}
        >
          <RotateCcw size={13} className="mr-1 inline" /> Reset tree
        </button>
      </aside>
    </div>
  );
}

const TOOLS: Array<{
  id: GeometryTool;
  label: string;
  description: string;
  icon: typeof Pentagon;
}> = [
  { id: 'playground', label: 'Polygon Lab', description: 'Draw and measure shapes', icon: Pentagon },
  { id: 'convexHull', label: 'Convex Hull', description: 'Wrap a point set', icon: BoxSelect },
  { id: 'sweepLine', label: 'Sweep Line', description: 'Union of rectangles', icon: ScanLine },
  { id: 'containment', label: 'Containment', description: 'Build a polygon tree', icon: GitBranch },
];

export default function GeometryWorkspace() {
  const [activeTool, setActiveTool] = useState<GeometryTool>('playground');

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 overflow-y-auto p-5 md:p-6 lg:p-7">
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-lg">
        <div className="mb-4 flex items-center gap-2">
          <Brackets size={17} className="text-cyan-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Computational Geometry</h2>
            <p className="text-[10px] text-slate-500">Interactive planar algorithms and spatial relationships</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {TOOLS.map(({ id, label, description, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTool(id)}
              className={`rounded-lg border p-3 text-left transition ${
                activeTool === id
                  ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-100'
                  : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Icon size={14} />
                {label}
              </div>
              <div className="mt-1 text-[10px] text-slate-500">{description}</div>
            </button>
          ))}
        </div>
      </section>

      {activeTool === 'playground' && <PolygonPlayground />}
      {activeTool === 'convexHull' && <ConvexHullLab />}
      {activeTool === 'sweepLine' && <SweepLineLab />}
      {activeTool === 'containment' && <ContainmentTreeLab />}
    </main>
  );
}
