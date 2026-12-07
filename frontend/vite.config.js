import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serwuje projekt pod /<nazwa-repo>/ — VITE_BASE ustawia workflow.
// Lokalnie (npm run dev) zostaje '/'.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  // Vitest — testy jednostkowe (npm test)
  test: {
    environment: 'jsdom', // window, localStorage, URLSearchParams jak w przeglądarce
    include: ['src/**/*.test.{js,jsx}'],
    restoreMocks: true, // vi.spyOn / vi.fn przywracane po każdym teście
    unstubGlobals: true, // vi.stubGlobal (np. fetch) przywracany po każdym teście
  },
});
