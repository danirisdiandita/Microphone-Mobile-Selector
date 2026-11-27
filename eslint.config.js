// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const SCREEN_MESSAGE =
  'Screens render; hooks do the work. Import a named hook from @/hooks, a component from @/components or tokens from @/theme instead (AGENTS.md, Architecture rules).';

const screenRestrictions = (allowQueryProvider) => ({
  paths: [
    ...(allowQueryProvider ? [] : [{ name: '@tanstack/react-query', message: SCREEN_MESSAGE }]),
    { name: 'expo-audio', message: SCREEN_MESSAGE },
    { name: 'expo-clipboard', message: SCREEN_MESSAGE },
    { name: 'expo-linking', message: SCREEN_MESSAGE },
    { name: 'react-native', importNames: ['Linking', 'AppState'], message: SCREEN_MESSAGE },
  ],
  patterns: [
    { group: ['@tanstack/react-query/*'], message: SCREEN_MESSAGE },
    { group: ['**/modules/microphone', '**/modules/microphone/*'], message: SCREEN_MESSAGE },
    { group: ['@/services', '@/services/*', '**/services/*'], message: SCREEN_MESSAGE },
    { group: ['@/domain', '@/domain/*', '**/domain/*'], message: SCREEN_MESSAGE },
  ],
});

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*'],
  },
  {
    files: ['src/app/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', screenRestrictions(false)] },
  },
  {
    // The root layout owns the single QueryClientProvider; it still may not touch services or native code.
    files: ['src/app/_layout.tsx'],
    rules: { 'no-restricted-imports': ['error', screenRestrictions(true)] },
  },
]);
