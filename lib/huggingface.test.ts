import { HuggingFaceService, huggingFaceService } from './huggingface';
import axios from 'axios';
import * as FileSystem from 'expo-file-system';

jest.mock('expo-file-system', () => ({
  documentDirectory: 'file:///app/documents/',
  getInfoAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
  createDownloadResumable: jest.fn(),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedFileSystem = FileSystem as jest.Mocked<typeof FileSystem>;

describe('HuggingFaceService', () => {
  let service: HuggingFaceService;

  beforeEach(() => {
    service = new HuggingFaceService();
    jest.clearAllMocks();
  });

  describe('searchModels', () => {
    it('should return a list of models', async () => {
      const mockData = [
        {
          id: 'TheBloke/Llama-2-7B-GGUF',
          modelId: 'TheBloke/Llama-2-7B-GGUF',
          author: 'TheBloke',
          likes: 1000,
          downloads: 5000,
          tags: ['gguf', 'text-generation'],
          pipeline_tag: 'text-generation',
          library_name: 'transformers',
        },
      ];

      mockedAxios.get.mockResolvedValue({ data: mockData });

      const result = await service.searchModels('llama');

      expect(result).toHaveLength(1);
      expect(result[0].author).toBe('TheBloke');
      expect(result[0].likes).toBe(1000);
      expect(result[0].downloads).toBe(5000);
    });

    it('should use default options', async () => {
      mockedAxios.get.mockResolvedValue({ data: [] });

      await service.searchModels();

      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('filter=gguf'),
      );
    });

    it('should apply custom options', async () => {
      mockedAxios.get.mockResolvedValue({ data: [] });

      await service.searchModels('mistral', { limit: 5, sort: 'likes' });

      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('limit=5'),
      );
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('sort=likes'),
      );
    });

    it('should throw error when request fails', async () => {
      mockedAxios.get.mockRejectedValue(new Error('Network error'));

      await expect(service.searchModels()).rejects.toThrow(
        'Failed to search HuggingFace models'
      );
    });

    it('should extract model name from id', async () => {
      mockedAxios.get.mockResolvedValue({
        data: [
          {
            id: 'TheBloke/Llama-2-7B-GGUF',
            likes: 0,
            downloads: 0,
            tags: [],
          },
        ],
      });

      const result = await service.searchModels();

      expect(result[0].name).toBe('Llama-2-7B-GGUF');
      expect(result[0].author).toBe('TheBloke');
    });
  });

  describe('getModelFiles', () => {
    it('should return GGUF files', async () => {
      mockedAxios.get.mockResolvedValue({
        data: [
          { path: 'model.gguf', size: 4000000000 },
          { path: 'model.safetensors', size: 5000000000 },
          { path: 'config.json', size: 1000 },
        ],
      });

      const files = await service.getModelFiles('TheBloke/Llama-2-7B-GGUF');

      expect(files).toHaveLength(1);
      expect(files[0].rfilename).toBe('model.gguf');
      expect(files[0].size).toBe(4000000000);
    });

    it('should include lfs info when present', async () => {
      mockedAxios.get.mockResolvedValue({
        data: [
          {
            path: 'model.Q4_K_M.gguf',
            size: 4000000000,
            lfs: { oid: 'abc123', size: 4000000000, pointerSize: 100 },
          },
        ],
      });

      const files = await service.getModelFiles('SomeModel');

      expect(files[0].lfs).toBeDefined();
      expect(files[0].lfs?.oid).toBe('abc123');
    });

    it('should throw error when request fails', async () => {
      mockedAxios.get.mockRejectedValue(new Error('Not found'));

      await expect(service.getModelFiles('invalid-model')).rejects.toThrow(
        'Failed to fetch model files'
      );
    });

    it('should return empty array when no GGUF files', async () => {
      mockedAxios.get.mockResolvedValue({
        data: [{ path: 'config.json', size: 1000 }],
      });

      const files = await service.getModelFiles('SomeModel');
      expect(files).toHaveLength(0);
    });
  });

  describe('downloadModel', () => {
    it('should download a model and return local path', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
      const mockDownloadResumable = {
        downloadAsync: jest.fn().mockResolvedValue({ uri: 'file:///app/documents/models/model.gguf' }),
      };
      (mockedFileSystem.createDownloadResumable as jest.Mock).mockReturnValue(mockDownloadResumable);

      const result = await service.downloadModel('TheBloke/Llama-2-7B-GGUF', 'model.gguf');

      expect(result).toBe('file:///app/documents/models/model.gguf');
      expect(mockedFileSystem.createDownloadResumable).toHaveBeenCalledWith(
        'https://huggingface.co/TheBloke/Llama-2-7B-GGUF/resolve/main/model.gguf',
        'file:///app/documents/models/model.gguf',
        {},
        expect.any(Function)
      );
    });

    it('should create models directory if it does not exist', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });
      (mockedFileSystem.makeDirectoryAsync as jest.Mock).mockResolvedValue(undefined);
      const mockDownloadResumable = {
        downloadAsync: jest.fn().mockResolvedValue({ uri: 'file:///some/path' }),
      };
      (mockedFileSystem.createDownloadResumable as jest.Mock).mockReturnValue(mockDownloadResumable);

      await service.downloadModel('SomeModel', 'model.gguf');

      expect(mockedFileSystem.makeDirectoryAsync).toHaveBeenCalledWith(
        'file:///app/documents/models',
        { intermediates: true }
      );
    });

    it('should call onProgress callback', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
      const onProgress = jest.fn();

      (mockedFileSystem.createDownloadResumable as jest.Mock).mockImplementation(
        (_url: string, _path: string, _opts: any, cb: any) => {
          // Immediately invoke the progress callback to simulate progress
          cb({
            totalBytesWritten: 500000,
            totalBytesExpectedToWrite: 1000000,
          });
          return {
            downloadAsync: jest.fn().mockResolvedValue({ uri: 'file:///app/path' }),
          };
        }
      );

      await service.downloadModel('SomeModel', 'model.gguf', onProgress);

      expect(onProgress).toHaveBeenCalledWith({
        progress: 50,
        bytesWritten: 500000,
        totalBytes: 1000000,
      });
    });

    it('should throw when download fails', async () => {
      (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
      (mockedFileSystem.createDownloadResumable as jest.Mock).mockReturnValue({
        downloadAsync: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.downloadModel('SomeModel', 'model.gguf')
      ).rejects.toThrow('Failed to download model');
    });
  });

  describe('getPopularModels', () => {
    it('should fetch popular models sorted by downloads', async () => {
      mockedAxios.get.mockResolvedValue({ data: [] });

      await service.getPopularModels();

      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('sort=downloads')
      );
    });
  });

  describe('getModelInfo', () => {
    it('should return model info', async () => {
      const mockInfo = { id: 'test-model', tags: ['gguf'] };
      mockedAxios.get.mockResolvedValue({ data: mockInfo });

      const result = await service.getModelInfo('test-model');

      expect(result).toEqual(mockInfo);
    });

    it('should throw when request fails', async () => {
      mockedAxios.get.mockRejectedValue(new Error('Not found'));

      await expect(service.getModelInfo('invalid')).rejects.toThrow(
        'Failed to fetch model information'
      );
    });
  });

  describe('formatFileSize', () => {
    it('should return "0 B" for 0 bytes', () => {
      expect(service.formatFileSize(0)).toBe('0 B');
    });

    it('should format bytes correctly', () => {
      expect(service.formatFileSize(500)).toBe('500 B');
    });

    it('should format kilobytes correctly', () => {
      expect(service.formatFileSize(1024)).toBe('1 KB');
    });

    it('should format megabytes correctly', () => {
      expect(service.formatFileSize(1024 * 1024)).toBe('1 MB');
    });

    it('should format gigabytes correctly', () => {
      expect(service.formatFileSize(1024 * 1024 * 1024)).toBe('1 GB');
    });

    it('should format with decimal places', () => {
      expect(service.formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
    });
  });

  describe('getQuantizationFromFilename', () => {
    it('should extract Q4_K_M quantization', () => {
      // regex captures group after Q: /Q(\d+_K_[MS])/i -> "4_K_M"
      expect(service.getQuantizationFromFilename('model.Q4_K_M.gguf')).toBe('4_K_M');
    });

    it('should extract Q4_K_S quantization', () => {
      expect(service.getQuantizationFromFilename('llama-2-7b.Q4_K_S.gguf')).toBe('4_K_S');
    });

    it('should extract Q4_0 quantization', () => {
      // regex captures group after Q: /Q(\d+_\d+)/i -> "4_0"
      expect(service.getQuantizationFromFilename('model.Q4_0.gguf')).toBe('4_0');
    });

    it('should extract Q8 quantization', () => {
      // regex captures group after Q: /Q(\d+)/i -> "8"
      expect(service.getQuantizationFromFilename('model.Q8.gguf')).toBe('8');
    });

    it('should extract f16 quantization', () => {
      expect(service.getQuantizationFromFilename('model.f16.gguf')).toMatch(/F16/i);
    });

    it('should extract f32 quantization', () => {
      expect(service.getQuantizationFromFilename('model.f32.gguf')).toMatch(/F32/i);
    });

    it('should return Unknown for unrecognized filename', () => {
      expect(service.getQuantizationFromFilename('random-file.bin')).toBe('Unknown');
    });
  });
});

describe('huggingFaceService singleton', () => {
  it('should be an instance of HuggingFaceService', () => {
    expect(huggingFaceService).toBeInstanceOf(HuggingFaceService);
  });
});
