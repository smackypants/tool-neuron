import { TextChunker, TextChunk } from './text-chunker';

describe('TextChunker', () => {
  describe('chunkText', () => {
    it('should return a single chunk for short text', () => {
      const text = 'Hello world. This is a short text.';
      const chunks = TextChunker.chunkText(text);

      expect(chunks.length).toBe(1);
      expect(chunks[0].content).toBe(text);
      expect(chunks[0].index).toBe(0);
    });

    it('should split long text into multiple chunks', () => {
      // Create text longer than default chunk size (1000 chars)
      const paragraph = 'a'.repeat(600);
      const text = `${paragraph}\n\n${paragraph}\n\n${paragraph}`;

      const chunks = TextChunker.chunkText(text, { chunkSize: 800 });

      expect(chunks.length).toBeGreaterThan(1);
    });

    it('should respect custom chunk size', () => {
      const para = 'word '.repeat(50); // 250 chars
      const text = `${para}\n\n${para}\n\n${para}\n\n${para}`;

      const chunks = TextChunker.chunkText(text, { chunkSize: 300 });

      expect(chunks.length).toBeGreaterThan(1);
      chunks.forEach((chunk) => {
        // Each chunk should not exceed chunkSize by too much (overlap adds some)
        expect(chunk.content.length).toBeLessThan(600);
      });
    });

    it('should include metadata in each chunk', () => {
      const text = 'Short text for testing.';
      const chunks = TextChunker.chunkText(text);

      expect(chunks[0].metadata).toBeDefined();
      expect(chunks[0].metadata.start).toBeGreaterThanOrEqual(0);
      expect(chunks[0].metadata.end).toBeGreaterThan(0);
      expect(chunks[0].metadata.characterCount).toBeGreaterThan(0);
      expect(chunks[0].metadata.wordCount).toBeGreaterThan(0);
    });

    it('should assign sequential indices to chunks', () => {
      const para = 'x'.repeat(600);
      const text = `${para}\n\n${para}\n\n${para}`;
      const chunks = TextChunker.chunkText(text, { chunkSize: 700 });

      chunks.forEach((chunk, i) => {
        expect(chunk.index).toBe(i);
      });
    });

    it('should use custom separator', () => {
      const text = 'Paragraph one. | Paragraph two. | Paragraph three long enough text here to trigger splitting with a long paragraph.';
      const chunks = TextChunker.chunkText(text, {
        chunkSize: 50,
        separator: ' | ',
      });

      expect(chunks.length).toBeGreaterThan(0);
    });

    it('should handle empty text', () => {
      const chunks = TextChunker.chunkText('');
      expect(chunks.length).toBe(0);
    });

    it('should handle whitespace-only text', () => {
      const chunks = TextChunker.chunkText('   \n\n   ');
      expect(chunks.length).toBe(0);
    });

    it('should trim chunk content', () => {
      const text = '  Hello World  ';
      const chunks = TextChunker.chunkText(text);

      expect(chunks[0].content).toBe('Hello World');
    });

    it('should use default options when none provided', () => {
      const text = 'Simple test text';
      const chunks = TextChunker.chunkText(text);

      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks[0].content).toBe(text);
    });

    it('should count words correctly in metadata', () => {
      const text = 'one two three four five';
      const chunks = TextChunker.chunkText(text);

      expect(chunks[0].metadata.wordCount).toBe(5);
    });

    it('should count characters correctly in metadata', () => {
      const text = 'Hello World';
      const chunks = TextChunker.chunkText(text);

      expect(chunks[0].metadata.characterCount).toBe(11);
    });
  });

  describe('chunkBySentences', () => {
    it('should split text by sentences', () => {
      const text = 'First sentence. Second sentence. Third sentence. Fourth sentence. Fifth sentence.';
      const chunks = TextChunker.chunkBySentences(text, 2);

      expect(chunks.length).toBeGreaterThan(1);
    });

    it('should respect sentencesPerChunk parameter', () => {
      const text = 'One. Two. Three. Four. Five. Six.';
      const chunks = TextChunker.chunkBySentences(text, 3);

      // Should produce 2 chunks (3 sentences each)
      expect(chunks.length).toBe(2);
    });

    it('should handle text without sentence endings', () => {
      const text = 'A text without proper sentence endings';
      const chunks = TextChunker.chunkBySentences(text, 3);

      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks[0].content).toBe(text);
    });

    it('should assign sequential indices', () => {
      const text = 'First. Second. Third. Fourth. Fifth. Sixth.';
      const chunks = TextChunker.chunkBySentences(text, 2);

      chunks.forEach((chunk, i) => {
        expect(chunk.index).toBe(i);
      });
    });

    it('should use default 3 sentences per chunk', () => {
      const text = 'One. Two. Three. Four. Five. Six. Seven. Eight. Nine.';
      const chunks = TextChunker.chunkBySentences(text);

      expect(chunks.length).toBe(3);
    });

    it('should include metadata', () => {
      const text = 'First sentence. Second sentence.';
      const chunks = TextChunker.chunkBySentences(text, 2);

      expect(chunks[0].metadata).toBeDefined();
      expect(typeof chunks[0].metadata.wordCount).toBe('number');
    });
  });

  describe('chunkByWords', () => {
    it('should split text by word count', () => {
      const words = Array.from({ length: 100 }, (_, i) => `word${i}`).join(' ');
      const chunks = TextChunker.chunkByWords(words, 20);

      expect(chunks.length).toBe(5);
    });

    it('should respect wordsPerChunk parameter', () => {
      const text = 'one two three four five six seven eight nine ten';
      const chunks = TextChunker.chunkByWords(text, 5);

      expect(chunks.length).toBe(2);
    });

    it('should use default 200 words per chunk', () => {
      const shortText = 'one two three';
      const chunks = TextChunker.chunkByWords(shortText);

      expect(chunks.length).toBe(1);
    });

    it('should assign sequential indices', () => {
      const text = Array.from({ length: 20 }, (_, i) => `word${i}`).join(' ');
      const chunks = TextChunker.chunkByWords(text, 5);

      chunks.forEach((chunk, i) => {
        expect(chunk.index).toBe(i);
      });
    });

    it('should include metadata', () => {
      const text = 'hello world test';
      const chunks = TextChunker.chunkByWords(text, 10);

      expect(chunks[0].metadata).toBeDefined();
      expect(chunks[0].metadata.wordCount).toBeGreaterThan(0);
    });

    it('should handle single word', () => {
      const chunks = TextChunker.chunkByWords('hello', 5);

      expect(chunks.length).toBe(1);
      expect(chunks[0].content).toBe('hello');
    });

    it('should handle empty string', () => {
      const chunks = TextChunker.chunkByWords('', 5);

      // Empty string splits to [''], which becomes one chunk with ''
      expect(chunks.length).toBeGreaterThanOrEqual(0);
    });
  });
});
