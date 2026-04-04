export default {
  displayName: 'grocery-booking-api',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../../coverage/apps/grocery-booking-api',
  testMatch: ['**/?(*.)+(spec|test|e2e-spec).[jt]s?(x)'],
};
