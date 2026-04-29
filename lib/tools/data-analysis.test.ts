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

describe('parseCSV', () => {
  it('should parse simple CSV data', () => {
    const csv = 'name,age,score\nAlice,30,95\nBob,25,87';
    const result = parseCSV({ csv_data: csv });

    expect(result.rows).toBe(2);
    expect(result.columns).toEqual(['name', 'age', 'score']);
    expect(result.data).toHaveLength(2);
    expect(result.data[0]).toEqual({ name: 'Alice', age: 30, score: 95 });
    expect(result.data[1]).toEqual({ name: 'Bob', age: 25, score: 87 });
  });

  it('should parse numeric values as numbers', () => {
    const csv = 'x,y\n1,2\n3,4';
    const result = parseCSV({ csv_data: csv });

    expect(typeof result.data[0].x).toBe('number');
    expect(typeof result.data[0].y).toBe('number');
  });

  it('should keep non-numeric values as strings', () => {
    const csv = 'name,value\nAlice,hello';
    const result = parseCSV({ csv_data: csv });

    expect(typeof result.data[0].name).toBe('string');
    expect(typeof result.data[0].value).toBe('string');
  });

  it('should provide preview of first 5 rows', () => {
    const rows = Array.from({ length: 10 }, (_, i) => `item${i},${i}`).join('\n');
    const csv = `name,value\n${rows}`;
    const result = parseCSV({ csv_data: csv });

    expect(result.preview).toHaveLength(5);
    expect(result.rows).toBe(10);
  });

  it('should handle CSV with only headers', () => {
    const csv = 'name,age,score';
    const result = parseCSV({ csv_data: csv });

    expect(result.columns).toEqual(['name', 'age', 'score']);
    expect(result.rows).toBe(0);
    expect(result.data).toHaveLength(0);
  });

  it('should trim column names and values', () => {
    const csv = ' name , age \n Alice , 30 ';
    const result = parseCSV({ csv_data: csv });

    expect(result.columns[0]).toBe('name');
    expect(result.columns[1]).toBe('age');
    expect(result.data[0].name).toBe('Alice');
  });

  it('should return empty result for empty string', () => {
    const result = parseCSV({ csv_data: '' });

    // Empty string splits to [''] which gives 0 data rows but 1 column
    expect(result.rows).toBe(0);
    expect(result.data).toEqual([]);
  });
});

describe('calculateStats', () => {
  it('should calculate mean correctly', () => {
    const result = calculateStats({ data: [1, 2, 3, 4, 5] });
    expect(result.mean).toBe(3);
  });

  it('should calculate median for odd-length array', () => {
    const result = calculateStats({ data: [1, 3, 5, 7, 9] });
    expect(result.median).toBe(5);
  });

  it('should calculate median for even-length array', () => {
    const result = calculateStats({ data: [1, 2, 3, 4] });
    expect(result.median).toBe(2.5);
  });

  it('should calculate min and max', () => {
    const result = calculateStats({ data: [5, 3, 8, 1, 9, 2] });
    expect(result.min).toBe(1);
    expect(result.max).toBe(9);
  });

  it('should calculate sum', () => {
    const result = calculateStats({ data: [1, 2, 3, 4, 5] });
    expect(result.sum).toBe(15);
  });

  it('should calculate count', () => {
    const result = calculateStats({ data: [10, 20, 30] });
    expect(result.count).toBe(3);
  });

  it('should calculate standard deviation', () => {
    const result = calculateStats({ data: [2, 4, 4, 4, 5, 5, 7, 9] });
    // stddev = 2
    expect(result.stddev).toBeCloseTo(2, 1);
  });

  it('should return zeros for empty array', () => {
    const result = calculateStats({ data: [] });
    expect(result.mean).toBe(0);
    expect(result.median).toBe(0);
    expect(result.min).toBe(0);
    expect(result.max).toBe(0);
    expect(result.count).toBe(0);
  });

  it('should filter out non-numeric values', () => {
    const result = calculateStats({ data: [1, 2, NaN, 3, 4] as number[] });
    expect(result.count).toBe(4);
    expect(result.mean).toBe(2.5);
  });

  it('should handle single value', () => {
    const result = calculateStats({ data: [42] });
    expect(result.mean).toBe(42);
    expect(result.median).toBe(42);
    expect(result.min).toBe(42);
    expect(result.max).toBe(42);
    expect(result.stddev).toBe(0);
  });
});

describe('groupBy', () => {
  it('should group data by specified column', () => {
    const data = [
      { category: 'A', value: 1 },
      { category: 'B', value: 2 },
      { category: 'A', value: 3 },
    ];

    const groups = groupBy(data, 'category');

    expect(Object.keys(groups)).toEqual(['A', 'B']);
    expect(groups['A']).toHaveLength(2);
    expect(groups['B']).toHaveLength(1);
  });

  it('should handle empty data', () => {
    const groups = groupBy([], 'category');
    expect(groups).toEqual({});
  });

  it('should group by numeric values', () => {
    const data = [
      { score: 90, name: 'A' },
      { score: 80, name: 'B' },
      { score: 90, name: 'C' },
    ];

    const groups = groupBy(data, 'score');

    expect(groups[90]).toHaveLength(2);
    expect(groups[80]).toHaveLength(1);
  });
});

describe('filterData', () => {
  const data = [
    { name: 'Alice', age: 30, active: true },
    { name: 'Bob', age: 25, active: false },
    { name: 'Charlie', age: 35, active: true },
  ];

  it('should filter by exact value', () => {
    const result = filterData(data, { active: true });
    expect(result).toHaveLength(2);
    expect(result.every((r) => r.active === true)).toBe(true);
  });

  it('should filter by multiple conditions', () => {
    const result = filterData(data, { active: true, age: 30 });
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('Alice');
  });

  it('should support function conditions', () => {
    const result = filterData(data, { age: (val: number) => val > 28 });
    expect(result).toHaveLength(2);
  });

  it('should return empty array when no matches', () => {
    const result = filterData(data, { name: 'Dave' });
    expect(result).toEqual([]);
  });

  it('should return all data when conditions are empty', () => {
    const result = filterData(data, {});
    expect(result).toHaveLength(3);
  });

  it('should handle empty data', () => {
    const result = filterData([], { name: 'Alice' });
    expect(result).toEqual([]);
  });
});

describe('sortData', () => {
  const data = [
    { name: 'Charlie', age: 35 },
    { name: 'Alice', age: 25 },
    { name: 'Bob', age: 30 },
  ];

  it('should sort numerically in ascending order', () => {
    const result = sortData(data, 'age', 'asc');
    expect(result[0].age).toBe(25);
    expect(result[1].age).toBe(30);
    expect(result[2].age).toBe(35);
  });

  it('should sort numerically in descending order', () => {
    const result = sortData(data, 'age', 'desc');
    expect(result[0].age).toBe(35);
    expect(result[2].age).toBe(25);
  });

  it('should sort alphabetically in ascending order', () => {
    const result = sortData(data, 'name', 'asc');
    expect(result[0].name).toBe('Alice');
    expect(result[1].name).toBe('Bob');
    expect(result[2].name).toBe('Charlie');
  });

  it('should sort alphabetically in descending order', () => {
    const result = sortData(data, 'name', 'desc');
    expect(result[0].name).toBe('Charlie');
  });

  it('should default to ascending order', () => {
    const result = sortData(data, 'age');
    expect(result[0].age).toBe(25);
  });

  it('should not mutate original array', () => {
    const original = [...data];
    sortData(data, 'age');
    expect(data).toEqual(original);
  });

  it('should handle empty data', () => {
    expect(sortData([], 'name')).toEqual([]);
  });
});

describe('getUniqueValues', () => {
  it('should return unique values from a column', () => {
    const data = [
      { category: 'A' },
      { category: 'B' },
      { category: 'A' },
      { category: 'C' },
    ];

    const unique = getUniqueValues(data, 'category');
    expect(unique).toEqual(['A', 'B', 'C']);
  });

  it('should handle single unique value', () => {
    const data = [{ x: 1 }, { x: 1 }, { x: 1 }];
    const unique = getUniqueValues(data, 'x');
    expect(unique).toEqual([1]);
  });

  it('should return empty array for empty data', () => {
    const unique = getUniqueValues([], 'col');
    expect(unique).toEqual([]);
  });
});

describe('calculateCorrelation', () => {
  it('should return 1 for perfectly correlated data', () => {
    const data = [
      { x: 1, y: 2 },
      { x: 2, y: 4 },
      { x: 3, y: 6 },
      { x: 4, y: 8 },
    ];

    const correlation = calculateCorrelation(data, 'x', 'y');
    expect(correlation).toBeCloseTo(1, 5);
  });

  it('should return -1 for perfectly negatively correlated data', () => {
    const data = [
      { x: 1, y: 4 },
      { x: 2, y: 3 },
      { x: 3, y: 2 },
      { x: 4, y: 1 },
    ];

    const correlation = calculateCorrelation(data, 'x', 'y');
    expect(correlation).toBeCloseTo(-1, 5);
  });

  it('should return 0 for uncorrelated data', () => {
    const data = [
      { x: 1, y: 1 },
      { x: 2, y: 4 },
      { x: 3, y: 1 },
      { x: 4, y: 4 },
    ];

    const correlation = calculateCorrelation(data, 'x', 'y');
    expect(Math.abs(correlation)).toBeLessThan(0.5);
  });

  it('should return 0 for fewer than 2 data points', () => {
    const data = [{ x: 1, y: 1 }];
    const correlation = calculateCorrelation(data, 'x', 'y');
    expect(correlation).toBe(0);
  });

  it('should return 0 when denominator is zero (constant values)', () => {
    const data = [
      { x: 1, y: 5 },
      { x: 1, y: 5 },
      { x: 1, y: 5 },
    ];

    const correlation = calculateCorrelation(data, 'x', 'y');
    expect(correlation).toBe(0);
  });

  it('should filter out non-numeric values', () => {
    const data = [
      { x: 1, y: 2 },
      { x: 'text', y: 3 },
      { x: 2, y: 4 },
      { x: 3, y: 6 },
    ];

    const correlation = calculateCorrelation(data, 'x', 'y');
    // Should still compute correlation from numeric pairs
    expect(correlation).toBeCloseTo(1, 5);
  });

  it('should handle empty data', () => {
    const correlation = calculateCorrelation([], 'x', 'y');
    expect(correlation).toBe(0);
  });
});

describe('generateTextChart', () => {
  it('should generate a text chart with bars', () => {
    const data = [10, 20, 30];
    const chart = generateTextChart(data);

    expect(chart).toContain('Item 1');
    expect(chart).toContain('Item 2');
    expect(chart).toContain('Item 3');
    expect(chart).toContain('█');
  });

  it('should use custom labels when provided', () => {
    const data = [10, 20];
    const labels = ['Apple', 'Banana'];
    const chart = generateTextChart(data, labels);

    expect(chart).toContain('Apple');
    expect(chart).toContain('Banana');
  });

  it('should return message for empty data', () => {
    const chart = generateTextChart([]);
    expect(chart).toBe('No data to display');
  });

  it('should show values in chart', () => {
    const data = [42, 58];
    const chart = generateTextChart(data);

    expect(chart).toContain('42');
    expect(chart).toContain('58');
  });

  it('should handle single data point', () => {
    const chart = generateTextChart([100]);
    expect(chart).toContain('100');
    expect(chart).toContain('█');
  });

  it('should make largest bar fill full width', () => {
    const data = [50, 100];
    const chart = generateTextChart(data);
    const lines = chart.split('\n');

    // The line with value 100 should have more █ characters
    const line100 = lines.find((l) => l.includes('100')) || '';
    const line50 = lines.find((l) => l.includes('50')) || '';

    const count100 = (line100.match(/█/g) || []).length;
    const count50 = (line50.match(/█/g) || []).length;

    expect(count100).toBeGreaterThan(count50);
  });
});
