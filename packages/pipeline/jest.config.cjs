module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/__tests__/**/*.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@omega-v/worker$': '<rootDir>/../worker/src/index.ts',
  },
  globals: {
    'ts-jest': {
      diagnostics: false,
    },
  },
};
