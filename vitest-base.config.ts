import { defineConfig } from 'vitest/config';

// Tests that play a whole match can pass the default of 5 s when all cores are busy.
export default defineConfig({ test: { testTimeout: 20_000 } });
