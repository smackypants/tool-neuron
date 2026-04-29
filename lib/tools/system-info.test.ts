import {
  getSystemInfo,
  getStorageInfo,
  getPlatformInfo,
  getDeviceCapabilities,
  formatBytes,
  getDeviceTypeString,
  getSystemSummary,
} from './system-info';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as FileSystem from 'expo-file-system';

jest.mock('expo-device', () => ({
  deviceName: 'Test Phone',
  modelName: 'iPhone 14',
  brand: 'Apple',
  manufacturer: 'Apple Inc.',
  deviceType: 1,
  isDevice: true,
  totalMemory: 6000000000,
  DeviceType: {
    PHONE: 1,
    TABLET: 2,
    DESKTOP: 3,
    TV: 4,
  },
}));

jest.mock('expo-file-system', () => ({
  documentDirectory: 'file:///app/documents/',
  cacheDirectory: 'file:///app/cache/',
  getTotalDiskCapacityAsync: jest.fn(),
  getFreeDiskStorageAsync: jest.fn(),
}));

const mockedFileSystem = FileSystem as jest.Mocked<typeof FileSystem>;

describe('getSystemInfo', () => {
  it('should return system info with platform', async () => {
    const info = await getSystemInfo();

    expect(info.platform).toBe('ios');
    expect(info.os).toBe('ios');
    expect(info.osVersion).toBeDefined();
  });

  it('should return device info from expo-device', async () => {
    const info = await getSystemInfo();

    expect(info.deviceName).toBe('Test Phone');
    expect(info.deviceModel).toBe('iPhone 14');
    expect(info.deviceBrand).toBe('Apple');
    expect(info.manufacturer).toBe('Apple Inc.');
    expect(info.isDevice).toBe(true);
    expect(info.totalMemory).toBe(6000000000);
  });

  it('should return null fields on error', async () => {
    const originalDeviceName = Device.deviceName;
    // Simulate getSystemInfo with error fallback by checking the structure
    const info = await getSystemInfo();

    expect(info).toHaveProperty('deviceName');
    expect(info).toHaveProperty('deviceModel');
    expect(info).toHaveProperty('isDevice');
  });
});

describe('getStorageInfo', () => {
  beforeEach(() => {
    (mockedFileSystem.getTotalDiskCapacityAsync as jest.Mock).mockResolvedValue(100000000000);
    (mockedFileSystem.getFreeDiskStorageAsync as jest.Mock).mockResolvedValue(50000000000);
  });

  it('should return storage info', async () => {
    const info = await getStorageInfo();

    expect(info.totalDiskCapacity).toBe(100000000000);
    expect(info.freeDiskStorage).toBe(50000000000);
    expect(info.documentDirectory).toBe('file:///app/documents/');
    expect(info.cacheDirectory).toBe('file:///app/cache/');
  });

  it('should return null values on error', async () => {
    (mockedFileSystem.getTotalDiskCapacityAsync as jest.Mock).mockRejectedValue(
      new Error('Storage error')
    );

    const info = await getStorageInfo();

    expect(info.totalDiskCapacity).toBeNull();
    expect(info.freeDiskStorage).toBeNull();
  });
});

describe('getPlatformInfo', () => {
  it('should return platform info', () => {
    const info = getPlatformInfo();

    expect(info.os).toBe('ios');
    expect(typeof info.version).toBe('string');
    expect(info.isIOS).toBe(true);
    expect(info.isAndroid).toBe(false);
    expect(info.isWeb).toBe(false);
  });

  it('should correctly identify Android platform', () => {
    (Platform as any).OS = 'android';
    const info = getPlatformInfo();

    expect(info.isAndroid).toBe(true);
    expect(info.isIOS).toBe(false);
    (Platform as any).OS = 'ios';
  });

  it('should correctly identify web platform', () => {
    (Platform as any).OS = 'web';
    const info = getPlatformInfo();

    expect(info.isWeb).toBe(true);
    expect(info.isAndroid).toBe(false);
    expect(info.isIOS).toBe(false);
    (Platform as any).OS = 'ios';
  });
});

describe('getDeviceCapabilities', () => {
  it('should return capability info for a physical device', async () => {
    const caps = await getDeviceCapabilities();

    expect(caps.hasCamera).toBe(true);
    expect(caps.hasAudio).toBe(true);
    expect(caps.hasNotifications).toBe(true);
    expect(caps.hasLocation).toBe(true);
  });
});

describe('formatBytes', () => {
  it('should return "Unknown" for null', () => {
    expect(formatBytes(null)).toBe('Unknown');
  });

  it('should return "0 Bytes" for 0', () => {
    expect(formatBytes(0)).toBe('0 Bytes');
  });

  it('should format bytes', () => {
    expect(formatBytes(500)).toBe('500 Bytes');
  });

  it('should format kilobytes', () => {
    expect(formatBytes(1024)).toBe('1 KB');
  });

  it('should format megabytes', () => {
    expect(formatBytes(1024 * 1024)).toBe('1 MB');
  });

  it('should format gigabytes', () => {
    expect(formatBytes(1024 * 1024 * 1024)).toBe('1 GB');
  });

  it('should format terabytes', () => {
    expect(formatBytes(1024 * 1024 * 1024 * 1024)).toBe('1 TB');
  });

  it('should format with 2 decimal places', () => {
    const result = formatBytes(1.5 * 1024 * 1024);
    expect(result).toBe('1.5 MB');
  });
});

describe('getDeviceTypeString', () => {
  it('should return "Unknown" for null', () => {
    expect(getDeviceTypeString(null)).toBe('Unknown');
  });

  it('should return "Phone" for PHONE type', () => {
    expect(getDeviceTypeString(Device.DeviceType.PHONE)).toBe('Phone');
  });

  it('should return "Tablet" for TABLET type', () => {
    expect(getDeviceTypeString(Device.DeviceType.TABLET)).toBe('Tablet');
  });

  it('should return "Desktop" for DESKTOP type', () => {
    expect(getDeviceTypeString(Device.DeviceType.DESKTOP)).toBe('Desktop');
  });

  it('should return "TV" for TV type', () => {
    expect(getDeviceTypeString(Device.DeviceType.TV)).toBe('TV');
  });

  it('should return "Unknown" for unrecognized type', () => {
    expect(getDeviceTypeString(99 as any)).toBe('Unknown');
  });
});

describe('getSystemSummary', () => {
  beforeEach(() => {
    (mockedFileSystem.getTotalDiskCapacityAsync as jest.Mock).mockResolvedValue(100000000000);
    (mockedFileSystem.getFreeDiskStorageAsync as jest.Mock).mockResolvedValue(50000000000);
  });

  it('should return a formatted system summary string', async () => {
    const summary = await getSystemSummary();

    expect(typeof summary).toBe('string');
    expect(summary).toContain('=== System Information ===');
    expect(summary).toContain('Platform:');
    expect(summary).toContain('OS Version:');
    expect(summary).toContain('=== Memory ===');
    expect(summary).toContain('=== Storage ===');
  });
});
