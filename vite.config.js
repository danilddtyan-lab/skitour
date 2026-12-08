import { defineConfig } from 'vite';

export default defineConfig({
  base: '/skitour/',
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three'], scroll: ['gsap', 'gsap/ScrollTrigger', 'lenis'] } },
    },
  },
});
