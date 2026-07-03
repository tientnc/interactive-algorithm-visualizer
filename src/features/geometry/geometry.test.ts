import { describe, expect, it } from 'vitest';
import {
  buildContainmentTree,
  convexHull,
  GeometryPolygon,
  isSelfIntersecting,
  polygonArea,
  rectangleUnionArea,
} from './geometry';

describe('computational geometry utilities', () => {
  it('calculates polygon area independent of orientation', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];

    expect(polygonArea(square)).toBe(100);
    expect(polygonArea([...square].reverse())).toBe(100);
  });

  it('detects a self-intersecting polygon', () => {
    expect(
      isSelfIntersecting([
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
        { x: 10, y: 0 },
      ]),
    ).toBe(true);
  });

  it('builds a convex hull without interior points', () => {
    const hull = convexHull([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 5, y: 5 },
    ]);

    expect(hull).toHaveLength(4);
    expect(polygonArea(hull)).toBe(100);
  });

  it('counts overlapping rectangle area once', () => {
    expect(
      rectangleUnionArea([
        { id: 'left', x1: 0, y1: 0, x2: 10, y2: 10 },
        { id: 'right', x1: 5, y1: 0, x2: 15, y2: 10 },
      ]),
    ).toBe(150);
  });

  it('attaches a polygon to its smallest containing parent', () => {
    const polygons: GeometryPolygon[] = [
      {
        id: 'outer',
        name: 'Outer',
        color: '#fff',
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 100, y: 100 },
          { x: 0, y: 100 },
        ],
      },
      {
        id: 'inner',
        name: 'Inner',
        color: '#fff',
        points: [
          { x: 20, y: 20 },
          { x: 30, y: 20 },
          { x: 30, y: 30 },
          { x: 20, y: 30 },
        ],
      },
      {
        id: 'separate',
        name: 'Separate',
        color: '#fff',
        points: [
          { x: 200, y: 200 },
          { x: 210, y: 200 },
          { x: 210, y: 210 },
          { x: 200, y: 210 },
        ],
      },
    ];

    const tree = buildContainmentTree(polygons);

    expect(tree.children.map(({ polygonId }) => polygonId)).toEqual(['outer', 'separate']);
    expect(tree.children[0].children[0].polygonId).toBe('inner');
  });
});
