module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/lib', '<rootDir>/hooks'],
  testMatch: ['**/__tests__/**/*.test.ts', '**/?(*.)+(spec|test).ts'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        jsx: 'react',
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        noImplicitAny: false,
      },
    }],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(expo-file-system|expo-device|expo-constants|expo-modules-core|@react-native|react-native)/)',
  ],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  collectCoverageFrom: [
    'lib/**/*.{ts,tsx}',
    'hooks/**/*.{ts,tsx}',
    '!**/*.d.ts',
    '!**/node_modules/**',
  ],
  coverageThreshold: {
    // Coverage is currently being built up iteratively across a large lib/
    // surface area. Keep thresholds disabled until the suite covers most
    // modules; rely on CI + per-PR improvements instead.
    global: {
      branches: 0,
      functions: 0,
      lines: 0,
      statements: 0,
    },
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  modulePaths: ['<rootDir>'],
  testPathIgnorePatterns: ['/node_modules/'],
  // react-native tests currently rely on react-test-renderer, which logs a
  // deprecation warning to stderr under React 19+. Keep this out of CI noise.
  // (Errors from tests still fail the run.)
  silent: true,
};
