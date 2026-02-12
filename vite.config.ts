import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { devvit } from '@devvit/start/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwind(), devvit()],
  build: {
    outDir: 'dist/client', // match devvit.json
    rollupOptions: {
      input: {
        game: path.resolve(__dirname, 'src/client/game.html'), // main entry
      },
    },
  },
});