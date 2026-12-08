import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendPort = env.VITE_BACKEND_PORT || '5000';

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: `https://api.bhaveshrto.com`,
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('recharts') || id.includes('/d3-') || id.includes('victory-vendor')) {
              return 'charts';
            }
            if (id.includes('write-excel-file')) {
              return 'excel';
            }
            if (id.includes('@tanstack/react-query') || id.includes('react-router') || id.includes('/react-dom/') || id.includes('/react/')) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
  };
});
