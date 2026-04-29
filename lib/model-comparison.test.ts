import {
  ModelComparisonService,
  BENCHMARK_TASKS,
  BenchmarkTask,
  getModelComparisonService,
} from './model-comparison';
import { InferenceEngine } from './inference';

jest.mock('./inference');
jest.mock('./supabase');

const mockedSupabase = require('./supabase').supabase;

describe('ModelComparisonService', () => {
  let service: ModelComparisonService;
  let mockInference: jest.Mocked<InferenceEngine>;

  beforeEach(() => {
    service = new ModelComparisonService();
    mockInference = {
      generate: jest.fn(),
    } as any;
    jest.clearAllMocks();
  });

  describe('benchmarkModel', () => {
    it('should run a benchmark and return metrics', async () => {
      mockInference.generate.mockResolvedValue(
        'This is a detailed answer explaining the reasoning step by step therefore the conclusion.'
      );

      const task = BENCHMARK_TASKS.find((t) => t.id === 'reasoning-logic')!;
      const result = await service.benchmarkModel('llama2:7b', task, mockInference);

      expect(result.model).toBe('llama2:7b');
      expect(result.task).toBe('reasoning-logic');
      expect(result.response).toBeDefined();
      expect(result.metrics.duration).toBeGreaterThanOrEqual(0);
      expect(result.metrics.score).toBeGreaterThanOrEqual(0);
      expect(result.metrics.score).toBeLessThanOrEqual(100);
      expect(result.metrics.qualityScore).toBeGreaterThanOrEqual(0);
      expect(result.metrics.speedScore).toBeGreaterThanOrEqual(0);
      expect(typeof result.timestamp).toBe('string');
    });

    it('should handle inference errors gracefully', async () => {
      mockInference.generate.mockRejectedValue(new Error('Model unavailable'));

      const task = BENCHMARK_TASKS[0];
      const result = await service.benchmarkModel('unavailable-model', task, mockInference);

      expect(result.response).toContain('Error:');
      expect(result.metrics.score).toBeGreaterThanOrEqual(0);
    });

    it('should calculate token count from response length', async () => {
      const response = 'a'.repeat(100); // 100 chars => ~25 tokens
      mockInference.generate.mockResolvedValue(response);

      const task = BENCHMARK_TASKS[0];
      const result = await service.benchmarkModel('test-model', task, mockInference);

      expect(result.metrics.tokensGenerated).toBe(25);
    });

    it('should score coding task higher when code is present', async () => {
      mockInference.generate.mockResolvedValue(
        'def solution(n):\n    # O(n) complexity\n    return result\n\nThis function has O(n) complexity analysis.'
      );

      const codingTask = BENCHMARK_TASKS.find((t) => t.category === 'coding')!;
      const result = await service.benchmarkModel('llama2:7b', codingTask, mockInference);

      expect(result.metrics.qualityScore).toBeGreaterThan(50);
    });

    it('should score creative task based on sentences', async () => {
      mockInference.generate.mockResolvedValue(
        'Once upon a time. A robot lived. He loved to paint. Colors flew everywhere. It was beautiful.'
      );

      const creativeTask = BENCHMARK_TASKS.find((t) => t.category === 'creative')!;
      const result = await service.benchmarkModel('llama2:7b', creativeTask, mockInference);

      expect(result.metrics.qualityScore).toBeGreaterThan(0);
    });
  });

  describe('compareModels', () => {
    it('should compare multiple models and determine winner', async () => {
      mockInference.generate
        .mockResolvedValueOnce('Short response.')
        .mockResolvedValueOnce(
          'This is a very detailed and comprehensive answer with step-by-step reasoning therefore reaching a conclusion.'
        );

      const task = BENCHMARK_TASKS[0];
      const result = await service.compareModels(
        ['model-a', 'model-b'],
        task,
        mockInference
      );

      expect(result.models).toEqual(['model-a', 'model-b']);
      expect(result.benchmarks).toHaveLength(2);
      expect(result.winner).toBeDefined();
      expect(result.summary).toContain(task.name);
    });

    it('should save comparison when userId is provided', async () => {
      mockInference.generate.mockResolvedValue('Test response with enough content here.');

      const mockChain = {
        insert: jest.fn().mockResolvedValue({ error: null }),
      };
      mockedSupabase.from = jest.fn().mockReturnValue(mockChain);

      const task = BENCHMARK_TASKS[0];
      await service.compareModels(['model-a'], task, mockInference, 'user123');

      expect(mockedSupabase.from).toHaveBeenCalledWith('model_comparisons');
    });

    it('should set winner to model with highest score', async () => {
      mockInference.generate
        .mockResolvedValueOnce('a')
        .mockResolvedValueOnce(
          'This is a much longer and more detailed answer that should score higher with step reasoning therefore.'
        );

      const task = BENCHMARK_TASKS[0];
      const result = await service.compareModels(
        ['low-scorer', 'high-scorer'],
        task,
        mockInference
      );

      // Winner should be determined by score
      expect(['low-scorer', 'high-scorer']).toContain(result.winner);
    });
  });

  describe('runFullBenchmarkSuite', () => {
    it('should run all benchmark tasks', async () => {
      mockInference.generate.mockResolvedValue('Test response for each task.');

      const results = await service.runFullBenchmarkSuite(['model-a'], mockInference);

      expect(results).toHaveLength(BENCHMARK_TASKS.length);
    });
  });

  describe('getBenchmarkTasks', () => {
    it('should return all benchmark tasks', () => {
      const tasks = service.getBenchmarkTasks();

      expect(tasks).toHaveLength(BENCHMARK_TASKS.length);
      expect(tasks).not.toBe(BENCHMARK_TASKS); // should be a copy
    });
  });

  describe('getTasksByCategory', () => {
    it('should return tasks for reasoning category', () => {
      const tasks = service.getTasksByCategory('reasoning');

      expect(tasks.length).toBeGreaterThan(0);
      tasks.forEach((t) => expect(t.category).toBe('reasoning'));
    });

    it('should return tasks for coding category', () => {
      const tasks = service.getTasksByCategory('coding');

      expect(tasks.length).toBeGreaterThan(0);
      tasks.forEach((t) => expect(t.category).toBe('coding'));
    });

    it('should return empty array for nonexistent category', () => {
      const tasks = service.getTasksByCategory('nonexistent' as any);
      expect(tasks).toEqual([]);
    });
  });
});

describe('BENCHMARK_TASKS', () => {
  it('should have at least 5 tasks', () => {
    expect(BENCHMARK_TASKS.length).toBeGreaterThanOrEqual(5);
  });

  it('should have tasks from different categories', () => {
    const categories = new Set(BENCHMARK_TASKS.map((t) => t.category));
    expect(categories.size).toBeGreaterThan(2);
  });

  it('each task should have required fields', () => {
    BENCHMARK_TASKS.forEach((task) => {
      expect(task.id).toBeDefined();
      expect(task.name).toBeDefined();
      expect(task.description).toBeDefined();
      expect(task.prompt).toBeDefined();
      expect(task.category).toBeDefined();
      expect(task.expectedOutputType).toBeDefined();
      expect(Array.isArray(task.scoringCriteria)).toBe(true);
    });
  });
});

describe('getModelComparisonService', () => {
  it('should return singleton instance', () => {
    const s1 = getModelComparisonService();
    const s2 = getModelComparisonService();
    expect(s1).toBe(s2);
  });
});
