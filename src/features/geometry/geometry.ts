export interface Point {
  x: number;
  y: number;
}

export interface Rectangle {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface GeometryPolygon {
  id: string;
  name: string;
  color: string;
  points: Point[];
}

export interface PolygonTreeNode {
  polygonId: string | null;
  children: PolygonTreeNode[];
}

const EPSILON = 1e-9;

const cross = (origin: Point, a: Point, b: Point) =>
  (a.x - origin.x) * (b.y - origin.y) - (a.y - origin.y) * (b.x - origin.x);

const pointOnSegment = (point: Point, start: Point, end: Point) =>
  Math.abs(cross(start, end, point)) < EPSILON &&
  point.x >= Math.min(start.x, end.x) - EPSILON &&
  point.x <= Math.max(start.x, end.x) + EPSILON &&
  point.y >= Math.min(start.y, end.y) - EPSILON &&
  point.y <= Math.max(start.y, end.y) + EPSILON;

export const segmentsIntersect = (a: Point, b: Point, c: Point, d: Point) => {
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);

  if (
    ((abC > EPSILON && abD < -EPSILON) || (abC < -EPSILON && abD > EPSILON)) &&
    ((cdA > EPSILON && cdB < -EPSILON) || (cdA < -EPSILON && cdB > EPSILON))
  ) {
    return true;
  }

  return (
    (Math.abs(abC) < EPSILON && pointOnSegment(c, a, b)) ||
    (Math.abs(abD) < EPSILON && pointOnSegment(d, a, b)) ||
    (Math.abs(cdA) < EPSILON && pointOnSegment(a, c, d)) ||
    (Math.abs(cdB) < EPSILON && pointOnSegment(b, c, d))
  );
};

export const polygonArea = (points: Point[]) => {
  if (points.length < 3) return 0;

  return Math.abs(
    points.reduce((sum, point, index) => {
      const next = points[(index + 1) % points.length];
      return sum + point.x * next.y - next.x * point.y;
    }, 0) / 2,
  );
};

export const isSelfIntersecting = (points: Point[]) => {
  if (points.length < 4) return false;

  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];

    for (let j = i + 1; j < points.length; j += 1) {
      const c = points[j];
      const d = points[(j + 1) % points.length];
      const adjacent =
        i === j ||
        (i + 1) % points.length === j ||
        i === (j + 1) % points.length;

      if (!adjacent && segmentsIntersect(a, b, c, d)) return true;
    }
  }

  return false;
};

export const polygonsIntersect = (first: Point[], second: Point[]) => {
  for (let i = 0; i < first.length; i += 1) {
    const a = first[i];
    const b = first[(i + 1) % first.length];

    for (let j = 0; j < second.length; j += 1) {
      const c = second[j];
      const d = second[(j + 1) % second.length];
      if (segmentsIntersect(a, b, c, d)) return true;
    }
  }

  return false;
};

export const isPointInPolygon = (point: Point, polygon: Point[]) => {
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (pointOnSegment(point, a, b)) return true;

    const crossesRay =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    if (crossesRay) inside = !inside;
  }

  return inside;
};

export const convexHull = (input: Point[]) => {
  const points = Array.from(
    new Map(input.map((point) => [`${point.x}:${point.y}`, point])).values(),
  ).sort((a, b) => a.x - b.x || a.y - b.y);

  if (points.length <= 2) return points;

  const lower: Point[] = [];
  for (const point of points) {
    while (lower.length >= 2 && cross(lower.at(-2)!, lower.at(-1)!, point) <= 0) {
      lower.pop();
    }
    lower.push(point);
  }

  const upper: Point[] = [];
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];
    while (upper.length >= 2 && cross(upper.at(-2)!, upper.at(-1)!, point) <= 0) {
      upper.pop();
    }
    upper.push(point);
  }

  lower.pop();
  upper.pop();
  return [...lower, ...upper];
};

export const rectangleUnionArea = (rectangles: Rectangle[]) => {
  const events = rectangles
    .flatMap((rectangle) => [
      { x: rectangle.x1, type: 1 as const, rectangle },
      { x: rectangle.x2, type: -1 as const, rectangle },
    ])
    .sort((a, b) => a.x - b.x || b.type - a.type);

  const active = new Map<string, Rectangle>();
  let previousX = events[0]?.x ?? 0;
  let area = 0;

  for (const event of events) {
    const intervals = Array.from(active.values())
      .map(({ y1, y2 }) => [y1, y2] as const)
      .sort((a, b) => a[0] - b[0]);

    let coveredY = 0;
    let start = 0;
    let end = 0;
    intervals.forEach(([nextStart, nextEnd], index) => {
      if (index === 0) {
        start = nextStart;
        end = nextEnd;
      } else if (nextStart <= end) {
        end = Math.max(end, nextEnd);
      } else {
        coveredY += end - start;
        start = nextStart;
        end = nextEnd;
      }
    });
    if (intervals.length > 0) coveredY += end - start;

    area += (event.x - previousX) * coveredY;
    if (event.type === 1) active.set(event.rectangle.id, event.rectangle);
    else active.delete(event.rectangle.id);
    previousX = event.x;
  }

  return area;
};

export const buildContainmentTree = (polygons: GeometryPolygon[]): PolygonTreeNode => {
  const nodes = new Map<string, PolygonTreeNode>(
    polygons.map((polygon) => [polygon.id, { polygonId: polygon.id, children: [] }]),
  );
  const root: PolygonTreeNode = { polygonId: null, children: [] };

  for (const polygon of polygons) {
    const possibleParents = polygons
      .filter(
        (candidate) =>
          candidate.id !== polygon.id &&
          polygonArea(candidate.points) > polygonArea(polygon.points) &&
          isPointInPolygon(polygon.points[0], candidate.points),
      )
      .sort((a, b) => polygonArea(a.points) - polygonArea(b.points));

    const parent = possibleParents[0];
    (parent ? nodes.get(parent.id)! : root).children.push(nodes.get(polygon.id)!);
  }

  return root;
};
