import { readdirSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Audio is optional: list what really exists so the page never requests a missing file. */
function audioFiles(): string[] {
  try {
    return readdirSync('public/audio', { recursive: true })
      .map(String)
      .filter((f) => /\.(mp3|m4a|ogg|wav)$/.test(f))
      .map((f) => f.replaceAll('\\', '/'));
  } catch {
    return [];
  }
}

/** Names the build in the page, so an open copy can tell when a newer one is live. */
const buildName = (): Plugin => ({
  name: 'build-name',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { name: 'build', content: (process.env.GITHUB_SHA ?? `local-${Date.now()}`).slice(0, 20) }, injectTo: 'head' },
  ],
});

export default defineConfig({
  base: '/winter-magic/',
  plugins: [react(), buildName()],
  define: { __AUDIO_FILES__: JSON.stringify(audioFiles()) },
  test: { include: ['tests/**/*.test.ts'] },
});
