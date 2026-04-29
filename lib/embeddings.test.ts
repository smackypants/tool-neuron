import { EmbeddingService } from './embeddings';

global.fetch = jest.fn();

describe('EmbeddingService', () => {
  let service: EmbeddingService;

  beforeEach(() => {
    service = new EmbeddingService();
    jest.clearAllMocks();
  });

  describe('generateEmbedding', () => {
    it('should return an embedding result with 256 dimensions', async () => {
      const result = await service.generateEmbedding('hello world test');

      expect(result.dimensions).toBe(256);
      expect(result.embedding).toHaveLength(256);
    });

    it('should return numeric values in embedding', async () => {
      const result = await service.generateEmbedding('test text');

      result.embedding.forEach((val) => {
        expect(typeof val).toBe('number');
        expect(isNaN(val)).toBe(false);
      });
    });

    it('should produce normalized embedding (unit vector)', async () => {
      const result = await service.generateEmbedding('normalize this text please');

      const magnitude = Math.sqrt(result.embedding.reduce((sum, val) => sum + val * val, 0));

      // Magnitude should be approximately 1 (within floating point tolerance)
      if (magnitude > 0) {
        expect(magnitude).toBeCloseTo(1, 5);
      }
    });

    it('should handle short text', async () => {
      const result = await service.generateEmbedding('hi');

      expect(result.dimensions).toBe(256);
      expect(result.embedding).toHaveLength(256);
    });

    it('should handle longer text', async () => {
      const longText = 'this is a much longer text to test how the embedding service handles larger inputs with multiple words and sentences';
      const result = await service.generateEmbedding(longText);

      expect(result.dimensions).toBe(256);
      expect(result.embedding).toHaveLength(256);
    });

    it('should produce different embeddings for different texts', async () => {
      const result1 = await service.generateEmbedding('hello world machine learning');
      const result2 = await service.generateEmbedding('completely different topic xyz');

      // Embeddings should not be identical
      const areIdentical = result1.embedding.every(
        (val, i) => val === result2.embedding[i]
      );
      expect(areIdentical).toBe(false);
    });

    it('should handle text with only short words (filtered out by tokenizer)', async () => {
      const result = await service.generateEmbedding('a b c');

      expect(result.dimensions).toBe(256);
      expect(result.embedding).toHaveLength(256);
    });

    it('should handle text with special characters', async () => {
      const result = await service.generateEmbedding('hello! world? test: value.');

      expect(result.dimensions).toBe(256);
    });
  });

  describe('generateOllamaEmbedding', () => {
    it('should call Ollama API and return embedding', async () => {
      const mockEmbedding = Array.from({ length: 384 }, (_, i) => i * 0.001);
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ embedding: mockEmbedding }),
      });

      const result = await service.generateOllamaEmbedding('test text', 'http://localhost:11434');

      expect(result.embedding).toEqual(mockEmbedding);
      expect(result.dimensions).toBe(384);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:11434/api/embed',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });

    it('should handle embeddings field in response', async () => {
      const mockEmbedding = [0.1, 0.2, 0.3];
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ embeddings: [mockEmbedding] }),
      });

      const result = await service.generateOllamaEmbedding('test', 'http://localhost:11434');

      expect(result.embedding).toEqual(mockEmbedding);
      expect(result.dimensions).toBe(3);
    });

    it('should fall back to simple embedding when Ollama request fails', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const result = await service.generateOllamaEmbedding('fallback test text', 'http://localhost:11434');

      // Should fall back to local embedding (256 dimensions)
      expect(result.dimensions).toBe(256);
      expect(result.embedding).toHaveLength(256);
    });

    it('should fall back to simple embedding on network error', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      const result = await service.generateOllamaEmbedding('network error test text', 'http://localhost:11434');

      expect(result.dimensions).toBe(256);
    });
  });

  describe('updateIDF', () => {
    it('should update IDF scores for a corpus', async () => {
      const docs = [
        'the quick brown fox',
        'the lazy dog jumped',
        'the fox and the dog',
      ];

      service.updateIDF(docs);

      // After updating IDF, embeddings should be affected
      const result = await service.generateEmbedding('quick brown fox');

      expect(result.dimensions).toBe(256);
      expect(result.embedding).toHaveLength(256);
    });

    it('should handle empty document array', () => {
      expect(() => service.updateIDF([])).not.toThrow();
    });

    it('should handle single document', () => {
      expect(() => service.updateIDF(['just one document with some words'])).not.toThrow();
    });
  });
});

describe('EmbeddingService.cosineSimilarity (static)', () => {
  it('should return 1 for identical vectors', () => {
    const v = [1, 2, 3, 4, 5];
    const similarity = EmbeddingService.cosineSimilarity(v, v);

    expect(similarity).toBeCloseTo(1, 5);
  });

  it('should return 0 for orthogonal vectors', () => {
    const v1 = [1, 0, 0];
    const v2 = [0, 1, 0];
    const similarity = EmbeddingService.cosineSimilarity(v1, v2);

    expect(similarity).toBeCloseTo(0, 5);
  });

  it('should return -1 for opposite vectors', () => {
    const v1 = [1, 0, 0];
    const v2 = [-1, 0, 0];
    const similarity = EmbeddingService.cosineSimilarity(v1, v2);

    expect(similarity).toBeCloseTo(-1, 5);
  });

  it('should calculate similarity for non-trivial vectors', () => {
    const v1 = [1, 2, 3];
    const v2 = [4, 5, 6];
    const similarity = EmbeddingService.cosineSimilarity(v1, v2);

    // Both vectors point in similar directions, so similarity should be high (positive)
    expect(similarity).toBeGreaterThan(0.9);
  });

  it('should throw an error for vectors with different lengths', () => {
    const v1 = [1, 2, 3];
    const v2 = [1, 2];

    expect(() => EmbeddingService.cosineSimilarity(v1, v2)).toThrow(
      'Embeddings must have the same dimensions'
    );
  });

  it('should return 0 for zero vectors', () => {
    const v1 = [0, 0, 0];
    const v2 = [0, 0, 0];
    const similarity = EmbeddingService.cosineSimilarity(v1, v2);

    expect(similarity).toBe(0);
  });

  it('should be commutative', () => {
    const v1 = [1, 2, 3];
    const v2 = [4, 5, 6];

    const sim12 = EmbeddingService.cosineSimilarity(v1, v2);
    const sim21 = EmbeddingService.cosineSimilarity(v2, v1);

    expect(sim12).toBeCloseTo(sim21, 10);
  });
});
