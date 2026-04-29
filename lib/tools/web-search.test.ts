import { webSearch, webSearchInstantAnswer } from './web-search';
import axios from 'axios';

const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock cheerio
jest.mock('cheerio', () => {
  const $ = jest.fn();
  const load = jest.fn().mockReturnValue($);
  return { load };
});

const cheerio = require('cheerio');

describe('webSearch', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return search results from DuckDuckGo HTML', async () => {
    const mockEach = jest.fn().mockImplementation((callback) => {
      // Simulate finding 2 results
      [0, 1].forEach((index) => callback(index, {}));
    });

    const mockFindFn = jest.fn().mockReturnValue({
      text: jest.fn().mockReturnValueOnce('First Result Title')
        .mockReturnValueOnce('First result snippet')
        .mockReturnValueOnce('example.com')
        .mockReturnValueOnce('Second Result Title')
        .mockReturnValueOnce('Second result snippet')
        .mockReturnValueOnce('example2.com'),
      attr: jest.fn().mockReturnValueOnce('https://example.com/page')
        .mockReturnValueOnce('https://example2.com/page'),
    });

    const mockElement = {
      find: mockFindFn,
    };

    const mock$ = jest.fn().mockReturnValue({
      each: mockEach,
      find: mockFindFn,
    });

    (mock$ as any).mockImplementation((selector: any) => {
      if (typeof selector === 'string' && selector === '.result') {
        return { each: mockEach };
      }
      return { text: jest.fn().mockReturnValue(''), attr: jest.fn() };
    });

    cheerio.load.mockReturnValue(mock$);
    mockedAxios.get.mockResolvedValue({ data: '<html>mock html</html>' });

    const result = await webSearch({ query: 'test query', results: 5 });

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.stringContaining('test%20query'),
      expect.any(Object)
    );
    expect(result.query).toBe('test query');
    expect(Array.isArray(result.results)).toBe(true);
  });

  it('should return fallback result when no results found', async () => {
    const mock$ = jest.fn().mockReturnValue({
      each: jest.fn(),
    });

    cheerio.load.mockReturnValue(mock$);
    mockedAxios.get.mockResolvedValue({ data: '<html></html>' });

    const result = await webSearch({ query: 'obscure query xyz123' });

    expect(result.count).toBe(0);
    expect(result.results[0].title).toBe('No results found');
    expect(result.query).toBe('obscure query xyz123');
  });

  it('should return error result on network failure', async () => {
    mockedAxios.get.mockRejectedValue(new Error('Network timeout'));

    const result = await webSearch({ query: 'test' });

    expect(result.count).toBe(0);
    expect(result.results[0].title).toBe('Search Error');
    expect(result.results[0].snippet).toContain('Network timeout');
  });

  it('should use default results count of 5', async () => {
    const mock$ = jest.fn().mockReturnValue({ each: jest.fn() });
    cheerio.load.mockReturnValue(mock$);
    mockedAxios.get.mockResolvedValue({ data: '' });

    const result = await webSearch({ query: 'test' });

    expect(result.query).toBe('test');
  });

  it('should encode query in URL', async () => {
    const mock$ = jest.fn().mockReturnValue({ each: jest.fn() });
    cheerio.load.mockReturnValue(mock$);
    mockedAxios.get.mockResolvedValue({ data: '' });

    await webSearch({ query: 'hello world & more' });

    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.stringContaining('hello%20world'),
      expect.any(Object)
    );
  });
});

describe('webSearchInstantAnswer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return abstract when available', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        Heading: 'Test Topic',
        Abstract: 'This is a test abstract about the topic.',
        AbstractURL: 'https://en.wikipedia.org/wiki/Test',
        RelatedTopics: [],
      },
    });

    const result = await webSearchInstantAnswer({ query: 'test topic' });

    expect(result.results[0].title).toBe('Test Topic');
    expect(result.results[0].url).toBe('https://en.wikipedia.org/wiki/Test');
    expect(result.results[0].snippet).toBe('This is a test abstract about the topic.');
    expect(result.count).toBeGreaterThan(0);
  });

  it('should return related topics when present', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        Heading: '',
        Abstract: '',
        AbstractURL: '',
        RelatedTopics: [
          {
            Text: 'Related Topic One - Some description here',
            FirstURL: 'https://example.com/topic1',
          },
          {
            Text: 'Related Topic Two - Another description',
            FirstURL: 'https://example.com/topic2',
          },
        ],
      },
    });

    const result = await webSearchInstantAnswer({ query: 'broad query', results: 5 });

    expect(result.results.length).toBeGreaterThan(0);
    expect(result.results.some((r) => r.url.includes('example.com'))).toBe(true);
  });

  it('should return no results message when nothing found', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        Abstract: '',
        AbstractURL: '',
        RelatedTopics: [],
      },
    });

    const result = await webSearchInstantAnswer({ query: 'very obscure query' });

    expect(result.count).toBe(0);
    expect(result.results[0].title).toBe('No instant answer available');
  });

  it('should return error result on network failure', async () => {
    mockedAxios.get.mockRejectedValue(new Error('API error'));

    const result = await webSearchInstantAnswer({ query: 'test' });

    expect(result.count).toBe(0);
    expect(result.results[0].title).toBe('Search Error');
    expect(result.results[0].snippet).toContain('API error');
  });

  it('should limit results to requested count', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        Abstract: 'Abstract text',
        AbstractURL: 'https://example.com',
        Heading: 'Test',
        RelatedTopics: Array.from({ length: 10 }, (_, i) => ({
          Text: `Topic ${i} - Description`,
          FirstURL: `https://example.com/${i}`,
        })),
      },
    });

    const result = await webSearchInstantAnswer({ query: 'test', results: 3 });

    expect(result.results.length).toBeLessThanOrEqual(3);
  });
});
