import { describe, expect, test } from 'vitest';
import { generateTimeSeries } from '@/lib/date';
import { fillElapsedLineNulls } from './PageviewsChart';

describe('fillElapsedLineNulls', () => {
  test('zero-fills elapsed empty buckets while keeping future buckets null', () => {
    const start = new Date(2026, 11, 25, 0, 0, 0);
    const end = new Date(2026, 11, 25, 23, 59, 59);
    const raw = [
      { x: '2026-12-25T00:00:00Z', y: 2 },
      { x: '2026-12-25T08:00:00Z', y: 2 },
      { x: '2026-12-25T13:00:00Z', y: 3 },
      { x: '2026-12-25T17:00:00Z', y: 1 },
    ];

    const series = generateTimeSeries(raw, start, end, 'hour', 'en-US');
    const filled = fillElapsedLineNulls(series, 'hour', new Date(2026, 11, 25, 22, 4, 0));

    // Elapsed hours with traffic keep their values
    expect(filled[0].y).toBe(2);
    expect(filled[8].y).toBe(2);
    expect(filled[13].y).toBe(3);
    expect(filled[17].y).toBe(1);

    // Elapsed hours without traffic become 0 so the line stays continuous
    expect(filled[3].y).toBe(0);
    expect(filled[7].y).toBe(0);
    expect(filled[9].y).toBe(0);
    expect(filled[22].y).toBe(0);

    // Future hours stay null so the curve stops at the current hour
    expect(filled[23].y).toBeNull();
  });

  test('zero-fills all buckets for a completed historical day', () => {
    const start = new Date(2026, 11, 24, 0, 0, 0);
    const end = new Date(2026, 11, 24, 23, 59, 59);
    const series = generateTimeSeries(
      [{ x: '2026-12-24T10:00:00Z', y: 4 }],
      start,
      end,
      'hour',
      'en-US',
    );
    const filled = fillElapsedLineNulls(series, 'hour', new Date(2026, 11, 25, 22, 4, 0));

    expect(filled.every(p => typeof p.y === 'number')).toBe(true);
    expect(filled[10].y).toBe(4);
    expect(filled[0].y).toBe(0);
    expect(filled[23].y).toBe(0);
  });
});
