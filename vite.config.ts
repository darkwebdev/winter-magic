import { readdirSync } from 'node:fs';
import react from '@vitejs/plugin-react';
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

export default defineConfig({
  base: '/winter-magic/',
  plugins: [react()],
  define: { __AUDIO_FILES__: JSON.stringify(audioFiles()) },
  test: { include: ['tests/**/*.test.ts'] },
});
