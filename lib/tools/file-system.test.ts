import {
  listFiles,
  getFileInfo,
  readFile,
  writeFile,
  deleteFile,
  createDirectory,
  getDocumentDirectory,
  getCacheDirectory,
} from './file-system';
import * as FileSystem from 'expo-file-system';

jest.mock('expo-file-system', () => ({
  documentDirectory: 'file:///app/documents/',
  cacheDirectory: 'file:///app/cache/',
  getInfoAsync: jest.fn(),
  readDirectoryAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
}));

const mockedFileSystem = FileSystem as jest.Mocked<typeof FileSystem>;

describe('listFiles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should list files in an existing directory', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, isDirectory: true });
    (mockedFileSystem.readDirectoryAsync as jest.Mock).mockResolvedValue(['file1.txt', 'file2.txt']);

    const result = await listFiles({ path: 'test-dir' });

    expect(result.files).toEqual(['file1.txt', 'file2.txt']);
    expect(result.count).toBe(2);
  });

  it('should prepend document directory for relative paths', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
    (mockedFileSystem.readDirectoryAsync as jest.Mock).mockResolvedValue([]);

    await listFiles({ path: 'my-dir' });

    expect(mockedFileSystem.getInfoAsync).toHaveBeenCalledWith(
      'file:///app/documents/my-dir'
    );
  });

  it('should use absolute path as-is when starting with file://', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
    (mockedFileSystem.readDirectoryAsync as jest.Mock).mockResolvedValue([]);

    await listFiles({ path: 'file:///absolute/path' });

    expect(mockedFileSystem.getInfoAsync).toHaveBeenCalledWith('file:///absolute/path');
  });

  it('should return empty result for non-existent directory', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });

    const result = await listFiles({ path: 'nonexistent' });

    expect(result.files).toEqual([]);
    expect(result.count).toBe(0);
  });

  it('should return empty result on error', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockRejectedValue(new Error('IO error'));

    const result = await listFiles({ path: 'error-path' });

    expect(result.files).toEqual([]);
    expect(result.count).toBe(0);
  });
});

describe('getFileInfo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return file info for existing file', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({
      exists: true,
      size: 1024,
      isDirectory: false,
      modificationTime: 1700000000,
    });

    const info = await getFileInfo('test.txt');

    expect(info).not.toBeNull();
    expect(info?.name).toBe('test.txt');
    expect(info?.size).toBe(1024);
    expect(info?.isDirectory).toBe(false);
    expect(info?.modificationTime).toBe(1700000000);
  });

  it('should return null for non-existent file', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });

    const info = await getFileInfo('nonexistent.txt');

    expect(info).toBeNull();
  });

  it('should return null on error', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockRejectedValue(new Error('IO error'));

    const info = await getFileInfo('error.txt');

    expect(info).toBeNull();
  });
});

describe('readFile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should read file content', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 50 });
    (mockedFileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('file content here');

    const result = await readFile({ path: 'test.txt' });

    expect(result.content).toBe('file content here');
    expect(result.size).toBe(50);
  });

  it('should return empty content for non-existent file', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });

    const result = await readFile({ path: 'missing.txt' });

    expect(result.content).toBe('');
    expect(result.size).toBe(0);
  });

  it('should return error message on read failure', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 0 });
    (mockedFileSystem.readAsStringAsync as jest.Mock).mockRejectedValue(new Error('Read failed'));

    const result = await readFile({ path: 'error.txt' });

    expect(result.content).toContain('Error reading file');
    expect(result.content).toContain('Read failed');
  });

  it('should prepend document directory for relative paths', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true, size: 0 });
    (mockedFileSystem.readAsStringAsync as jest.Mock).mockResolvedValue('');

    await readFile({ path: 'relative.txt' });

    expect(mockedFileSystem.getInfoAsync).toHaveBeenCalledWith(
      'file:///app/documents/relative.txt',
      { size: true }
    );
  });
});

describe('writeFile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should write file successfully', async () => {
    (mockedFileSystem.writeAsStringAsync as jest.Mock).mockResolvedValue(undefined);

    const result = await writeFile({ path: 'output.txt', content: 'Hello World' });

    expect(result.success).toBe(true);
    expect(result.message).toBe('File written successfully');
    expect(mockedFileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'file:///app/documents/output.txt',
      'Hello World'
    );
  });

  it('should return failure on write error', async () => {
    (mockedFileSystem.writeAsStringAsync as jest.Mock).mockRejectedValue(new Error('Write failed'));

    const result = await writeFile({ path: 'error.txt', content: 'data' });

    expect(result.success).toBe(false);
    expect(result.message).toContain('Write failed');
  });
});

describe('deleteFile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should delete an existing file', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
    (mockedFileSystem.deleteAsync as jest.Mock).mockResolvedValue(undefined);

    const result = await deleteFile('to-delete.txt');

    expect(result.success).toBe(true);
    expect(result.message).toBe('File deleted successfully');
  });

  it('should return failure for non-existent file', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: false });

    const result = await deleteFile('nonexistent.txt');

    expect(result.success).toBe(false);
    expect(result.message).toBe('File or directory does not exist');
  });

  it('should return failure on delete error', async () => {
    (mockedFileSystem.getInfoAsync as jest.Mock).mockResolvedValue({ exists: true });
    (mockedFileSystem.deleteAsync as jest.Mock).mockRejectedValue(new Error('Delete failed'));

    const result = await deleteFile('error.txt');

    expect(result.success).toBe(false);
    expect(result.message).toContain('Delete failed');
  });
});

describe('createDirectory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should create directory successfully', async () => {
    (mockedFileSystem.makeDirectoryAsync as jest.Mock).mockResolvedValue(undefined);

    const result = await createDirectory('new-dir');

    expect(result.success).toBe(true);
    expect(result.message).toBe('Directory created successfully');
    expect(mockedFileSystem.makeDirectoryAsync).toHaveBeenCalledWith(
      'file:///app/documents/new-dir',
      { intermediates: true }
    );
  });

  it('should return failure on error', async () => {
    (mockedFileSystem.makeDirectoryAsync as jest.Mock).mockRejectedValue(new Error('Create failed'));

    const result = await createDirectory('error-dir');

    expect(result.success).toBe(false);
    expect(result.message).toContain('Create failed');
  });
});

describe('getDocumentDirectory', () => {
  it('should return the document directory path', () => {
    const dir = getDocumentDirectory();
    expect(dir).toBe('file:///app/documents/');
  });
});

describe('getCacheDirectory', () => {
  it('should return the cache directory path', () => {
    const dir = getCacheDirectory();
    expect(dir).toBe('file:///app/cache/');
  });
});
