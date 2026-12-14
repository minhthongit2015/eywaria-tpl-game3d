import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Node, not jsdom: everything under test here is renderer-independent by
    // construction. A rules suite that needs a DOM is a sign the rules leaked
    // into the presentation layer.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
