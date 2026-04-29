import { DocumentParser } from './document-parser';
import * as FileSystem from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';

jest.mock('expo-file-system', () => ({
  getInfoAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  EncodingType: { Base64: 'base64' },
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));

const mockedFileSystem = FileSystem as jest.Mocked<typeof FileSystem>;
const mockedDocumentPicker = DocumentPicker as jest.Mocked<typeof DocumentPicker>;

describe('DocumentParser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('pickDocument', () => {
    it('should call getDocumentAsync with correct options', async () => {
      const mockResult = {
        canceled: false,
        assets: [{ uri: 'file:///test.txt', name: 'test.txt', mimeType: 'text/plain', size: 100 }],
      } as any;
      mockedDocumentPicker.getDocumentAsync.mockResolvedValue(mockResult);

      const result = await DocumentParser.pickDocument();

      expect(mockedDocumentPicker.getDocumentAsync).toHaveBeenCalledWith({
        type: ['text/plain', 'application/pdf', 'text/*'],
        copyToCacheDirectory: true,
      });
      expect(result).toEqual(mockResult);
    });

    it('should throw error when picker throws', async () => {
      mockedDocumentPicker.getDocumentAsync.mockRejectedValue(new Error('Picker error'));

      await expect(DocumentParser.pickDocument()).rejects.toThrow('Picker error');
    });
  });

  describe('parseDocument', () => {
    it('should parse a plain text file', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 100 });
      (mockedFileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('Hello World content');

      const result = await DocumentParser.parseDocument(
        'file:///test.txt',
        'text/plain',
        'test.txt'
      );

      expect(result.filename).toBe('test.txt');
      expect(result.type).toBe('text/plain');
      expect(result.content).toBe('Hello World content');
      expect(result.size).toBe(100);
      expect(result.metadata.parsedAt).toBeDefined();
    });

    it('should parse a text/markdown file', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 200 });
      (mockedFileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('# Heading\n\nContent');

      const result = await DocumentParser.parseDocument(
        'file:///test.md',
        'text/markdown',
        'test.md'
      );

      expect(result.content).toBe('# Heading\n\nContent');
    });

    it('should parse a PDF file with fallback to base64', async () => {
      // First call: getInfoAsync for size
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 50000 });
      // readAsStringAsync for base64 PDF content
      (mockedFileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('base64datahere');

      const result = await DocumentParser.parseDocument(
        'file:///test.pdf',
        'application/pdf',
        'test.pdf'
      );

      expect(result.filename).toBe('test.pdf');
      expect(result.type).toBe('application/pdf');
      expect(result.content).toContain('[PDF Document]');
    });

    it('should handle unknown mime type by trying text read', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 100 });
      (mockedFileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('some content');

      const result = await DocumentParser.parseDocument(
        'file:///test.bin',
        'application/octet-stream',
        'test.bin'
      );

      expect(result.content).toBe('some content');
    });

    it('should throw when unknown type and text read fails', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 0 });
      (mockedFileSystem.readAsStringAsync as jest.Mock).mockRejectedValue(new Error('Cannot read binary'));

      await expect(
        DocumentParser.parseDocument('file:///test.bin', 'application/octet-stream', 'test.bin')
      ).rejects.toThrow();
    });

    it('should use 0 size when file does not exist', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });
      (mockedFileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('content');

      const result = await DocumentParser.parseDocument(
        'file:///missing.txt',
        'text/plain',
        'missing.txt'
      );

      expect(result.size).toBe(0);
    });
  });

  describe('isSupportedType', () => {
    it('should return true for text/plain', () => {
      expect(DocumentParser.isSupportedType('text/plain')).toBe(true);
    });

    it('should return true for text/markdown', () => {
      expect(DocumentParser.isSupportedType('text/markdown')).toBe(true);
    });

    it('should return true for text/csv', () => {
      expect(DocumentParser.isSupportedType('text/csv')).toBe(true);
    });

    it('should return true for application/json', () => {
      expect(DocumentParser.isSupportedType('application/json')).toBe(true);
    });

    it('should return true for application/pdf', () => {
      expect(DocumentParser.isSupportedType('application/pdf')).toBe(true);
    });

    it('should return true for text/* types', () => {
      expect(DocumentParser.isSupportedType('text/html')).toBe(true);
      expect(DocumentParser.isSupportedType('text/xml')).toBe(true);
    });

    it('should return false for unsupported types', () => {
      expect(DocumentParser.isSupportedType('application/octet-stream')).toBe(false);
      expect(DocumentParser.isSupportedType('image/png')).toBe(false);
      expect(DocumentParser.isSupportedType('video/mp4')).toBe(false);
    });
  });

  describe('extractTextFromSource', () => {
    it('should return text directly for text source', async () => {
      const result = await DocumentParser.extractTextFromSource('text', 'Hello World');
      expect(result).toBe('Hello World');
    });

    it('should format conversation messages', async () => {
      const messages = [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi there' },
      ];

      const result = await DocumentParser.extractTextFromSource('conversation', messages);

      expect(result).toContain('user: Hello');
      expect(result).toContain('assistant: Hi there');
    });

    it('should return data directly for file source', async () => {
      const result = await DocumentParser.extractTextFromSource('file', 'file content here');
      expect(result).toBe('file content here');
    });

    it('should throw for unsupported source', async () => {
      await expect(
        DocumentParser.extractTextFromSource('unknown' as any, 'data')
      ).rejects.toThrow('Unsupported source: unknown');
    });
  });
});
