import {
  parseCSV,
  calculateStats,
  groupBy,
  filterData,
  sortData,
  getUniqueValues,
  calculateCorrelation,
  generateTextChart,
} from './data-analysis';

describe('data-analysis tools', () => {
  describe('parseCSV', () => {
    it('parses headers and values (numbers coerced)', () => {
      const result = parseCSV({ csv_data: 'name,score\nAlice,10\nBob,20' });

      expect(result.columns).toEqual(['name', 'score']);
      expect(result.rows).toBe(2);
      expect(result.data).toEqual([
        { name: 'Alice', score: 10 },
        { name: 'Bob', score: 20 },
      ]);
      expect(result.preview).toHaveLength(2);
    });

    it('handles empty input', () => {
      const result = parseCSV({ csv_data: '' });
      expect(result.rows).toBe(0);
      // Current implementation treats empty string as a single empty column.
      expect(result.columns).toEqual(['']);
    });
  });

  describe('calculateStats', () => {
    it('returns zeros for empty data', () => {
      const result = calculateStats({ data: [] });
      expect(result.count).toBe(0);
      expect(result.sum).toBe(0);
      expect(result.mean).toBe(0);
    });

    it('filters out non-numbers', () => {
      const result = calculateStats({ data: [1, 2, NaN, 3, null as any, '4' as any] });
      expect(result.count).toBe(3);
      expect(result.sum).toBe(6);
      expect(result.mean).toBe(2);
      expect(result.median).toBe(2);
      expect(result.min).toBe(1);
      expect(result.max).toBe(3);
    });
  });

  it('groupBy groups rows by key', () => {
    const data = [
      { type: 'a', v: 1 },
      { type: 'b', v: 2 },
      { type: 'a', v: 3 },
    ];

    expect(groupBy(data, 'type')).toEqual({
      a: [
        { type: 'a', v: 1 },
        { type: 'a', v: 3 },
      ],
      b: [{ type: 'b', v: 2 }],
    });
  });

  it('filterData supports literal and predicate conditions', () => {
    const data = [
      { type: 'a', v: 1 },
      { type: 'b', v: 2 },
      { type: 'a', v: 3 },
    ];

    expect(filterData(data, { type: 'a' })).toHaveLength(2);
    expect(filterData(data, { v: (x: number) => x > 1 })).toEqual([
      { type: 'b', v: 2 },
      { type: 'a', v: 3 },
    ]);
  });

  it('sortData sorts numbers and strings', () => {
    const nums = [{ v: 2 }, { v: 1 }, { v: 3 }];
    expect(sortData(nums, 'v', 'asc').map((r) => r.v)).toEqual([1, 2, 3]);
    expect(sortData(nums, 'v', 'desc').map((r) => r.v)).toEqual([3, 2, 1]);

    const strs = [{ v: 'b' }, { v: 'a' }, { v: 'c' }];
    expect(sortData(strs, 'v', 'asc').map((r) => r.v)).toEqual(['a', 'b', 'c']);
  });

  it('getUniqueValues returns uniques', () => {
    const data = [{ t: 'a' }, { t: 'b' }, { t: 'a' }];
    expect(getUniqueValues(data, 't').sort()).toEqual(['a', 'b']);
  });

  describe('calculateCorrelation', () => {
    it('returns 0 for insufficient pairs', () => {
      const data = [{ x: 1, y: 'nope' }];
      expect(calculateCorrelation(data, 'x', 'y')).toBe(0);
    });

    it('returns positive correlation for linear data', () => {
      const data = [
        { x: 1, y: 2 },
        { x: 2, y: 4 },
        { x: 3, y: 6 },
        { x: 4, y: 8 },
      ];
      const corr = calculateCorrelation(data, 'x', 'y');
      expect(corr).toBeGreaterThan(0.99);
    });
  });

  describe('generateTextChart', () => {
    it('returns message for empty data', () => {
      expect(generateTextChart([])).toBe('No data to display');
    });

    it('renders bars with default and custom labels', () => {
      const chart = generateTextChart([1, 2], ['A', 'B']);
      expect(chart).toContain('A');
      expect(chart).toContain('B');
      expect(chart.split('\n')).toHaveLength(2);
    });
  });
});
