import {
  MultiModelEnsembleService,
  getMultiModelEnsembleService,
  EnsembleConfig,
} from './multi-model-ensemble';
import { InferenceEngine } from './inference';

jest.mock('./inference');
jest.mock('./supabase');

describe('MultiModelEnsembleService', () => {
  let service: MultiModelEnsembleService;
  let mockInference: jest.Mocked<InferenceEngine>;

  beforeEach(() => {
    service = new MultiModelEnsembleService();
    mockInference = {
      generate: jest.fn(),
    } as any;
    jest.clearAllMocks();
  });

  describe('getAvailableStrategies', () => {
    it('should return all available strategies', () => {
      const strategies = service.getAvailableStrategies();

      expect(strategies).toContain('parallel');
      expect(strategies).toContain('sequential');
      expect(strategies).toContain('voting');
      expect(strategies).toContain('weighted');
      expect(strategies).toContain('best-of-n');
    });

    it('should return 5 strategies', () => {
      const strategies = service.getAvailableStrategies();
      expect(strategies).toHaveLength(5);
    });
  });

  describe('runEnsemble with parallel strategy', () => {
    it('should run models in parallel and combine results', async () => {
      mockInference.generate
        .mockResolvedValueOnce('Response from model A')
        .mockResolvedValueOnce('Response from model B');

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'parallel',
      };

      const result = await service.runEnsemble('Test prompt', config, mockInference);

      expect(result.strategy).toBe('parallel');
      expect(result.models).toEqual(['model-a', 'model-b']);
      expect(result.individualResponses).toHaveLength(2);
      expect(result.combinedResponse).toContain('model-a');
      expect(result.combinedResponse).toContain('model-b');
      expect(result.totalTokens).toBeGreaterThan(0);
      expect(result.prompt).toBe('Test prompt');
    });

    it('should handle errors from individual models gracefully', async () => {
      mockInference.generate
        .mockResolvedValueOnce('Good response')
        .mockRejectedValueOnce(new Error('Model B failed'));

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'parallel',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.individualResponses).toHaveLength(2);
      const errorResponse = result.individualResponses.find((r) => r.model === 'model-b');
      expect(errorResponse?.response).toContain('Error:');
    });
  });

  describe('runEnsemble with sequential strategy', () => {
    it('should run models sequentially', async () => {
      mockInference.generate
        .mockResolvedValueOnce('First model response')
        .mockResolvedValueOnce('Second model refined response');

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'sequential',
      };

      const result = await service.runEnsemble('Test prompt', config, mockInference);

      expect(result.strategy).toBe('sequential');
      expect(result.individualResponses).toHaveLength(2);
      // Final response is last model's output
      expect(result.combinedResponse).toBe('Second model refined response');
    });

    it('should pass previous response to next model', async () => {
      mockInference.generate
        .mockResolvedValueOnce('First response')
        .mockResolvedValueOnce('Improved response');

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'sequential',
      };

      await service.runEnsemble('Original prompt', config, mockInference);

      // Second call should include previous response
      const secondCallArgs = mockInference.generate.mock.calls[1];
      expect(secondCallArgs[1]).toContain('Previous response');
    });

    it('should stop on error in sequential mode', async () => {
      mockInference.generate
        .mockResolvedValueOnce('First response')
        .mockRejectedValueOnce(new Error('Error in second model'));

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b', 'model-c'],
        strategy: 'sequential',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      // Should stop after error
      expect(result.individualResponses.length).toBeLessThan(3);
    });
  });

  describe('runEnsemble with voting strategy', () => {
    it('should return the longest response as consensus', async () => {
      mockInference.generate
        .mockResolvedValueOnce('Short response.')
        .mockResolvedValueOnce(
          'This is a much longer and more detailed response that should win the vote.'
        )
        .mockResolvedValueOnce('Medium length response here.');

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b', 'model-c'],
        strategy: 'voting',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.strategy).toBe('voting');
      expect(result.combinedResponse).toContain('much longer');
    });

    it('should handle all empty responses', async () => {
      mockInference.generate
        .mockRejectedValueOnce(new Error('Error 1'))
        .mockRejectedValueOnce(new Error('Error 2'));

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'voting',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.combinedResponse).toBe('No valid responses from models.');
    });
  });

  describe('runEnsemble with weighted strategy', () => {
    it('should apply weights to models', async () => {
      mockInference.generate
        .mockResolvedValueOnce('High weight model response')
        .mockResolvedValueOnce('Low weight model response');

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'weighted',
        weights: { 'model-a': 2, 'model-b': 1 },
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.strategy).toBe('weighted');
      expect(result.combinedResponse).toContain('model-a');
      // Higher weight model should appear first
      const indexA = result.combinedResponse.indexOf('model-a');
      const indexB = result.combinedResponse.indexOf('model-b');
      expect(indexA).toBeLessThan(indexB);
    });

    it('should use equal weights when none specified', async () => {
      mockInference.generate
        .mockResolvedValueOnce('Response A')
        .mockResolvedValueOnce('Response B');

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'weighted',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.individualResponses).toHaveLength(2);
      // All confidence values should be 0.5 (equal weights)
      result.individualResponses.forEach((r) => {
        expect(r.confidence).toBeCloseTo(0.5, 5);
      });
    });
  });

  describe('runEnsemble with best-of-n strategy', () => {
    it('should select the best response', async () => {
      mockInference.generate
        .mockResolvedValueOnce('Short.')
        .mockResolvedValueOnce(
          'This is a much more detailed and comprehensive response that should win best-of-n.'
        );

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'best-of-n',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.strategy).toBe('best-of-n');
      expect(result.metadata.selectedModel).toBeDefined();
    });

    it('should return placeholder when all models fail', async () => {
      mockInference.generate
        .mockRejectedValueOnce(new Error('All fail'))
        .mockRejectedValueOnce(new Error('All fail too'));

      const config: EnsembleConfig = {
        models: ['model-a', 'model-b'],
        strategy: 'best-of-n',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.combinedResponse).toBe('No valid responses');
    });
  });

  describe('runEnsemble error handling', () => {
    it('should throw for unknown strategy', async () => {
      const config: EnsembleConfig = {
        models: ['model-a'],
        strategy: 'unknown-strategy' as any,
      };

      await expect(
        service.runEnsemble('Test', config, mockInference)
      ).rejects.toThrow('Unknown strategy: unknown-strategy');
    });
  });

  describe('runEnsemble result metadata', () => {
    it('should include timing info', async () => {
      mockInference.generate.mockResolvedValue('Response');

      const config: EnsembleConfig = {
        models: ['model-a'],
        strategy: 'parallel',
      };

      const result = await service.runEnsemble('Test', config, mockInference);

      expect(result.totalDuration).toBeGreaterThanOrEqual(0);
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeDefined();
    });

    it('should save result when userId is provided', async () => {
      mockInference.generate.mockResolvedValue('Response from model');

      const mockSupabase = require('./supabase').supabase;
      const mockInsert = jest.fn().mockResolvedValue({ error: null });
      mockSupabase.from = jest.fn().mockReturnValue({ insert: mockInsert });

      const config: EnsembleConfig = {
        models: ['model-a'],
        strategy: 'parallel',
      };

      await service.runEnsemble('Test', config, mockInference, 'user123');

      expect(mockSupabase.from).toHaveBeenCalledWith('ensemble_results');
    });
  });
});

describe('getMultiModelEnsembleService', () => {
  it('should return singleton instance', () => {
    const s1 = getMultiModelEnsembleService();
    const s2 = getMultiModelEnsembleService();
    expect(s1).toBe(s2);
  });

  it('should be an instance of MultiModelEnsembleService', () => {
    const s = getMultiModelEnsembleService();
    expect(s).toBeInstanceOf(MultiModelEnsembleService);
  });
});
