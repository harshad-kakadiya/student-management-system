import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** Tailwind only watches files that existed when the CSS was built, so rebuild it when a new source file appears. */
function refreshCssOnNewFiles() {
  return {
    name: 'refresh-css-on-new-files',
    apply: 'serve',
    configureServer(server) {
      server.watcher.on('add', (file) => {
        if (!/[\\/]src[\\/].*\.jsx?$/.test(file)) return;
        const mods = server.moduleGraph.getModulesByFile(`${server.config.root}/src/index.css`) || [];
        for (const mod of mods) {
          server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: 'update', updates: [{ type: 'js-update', path: mod.url, acceptedPath: mod.url, timestamp: Date.now() }] });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), refreshCssOnNewFiles()],
  server: { port: 5173 },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('jspdf')) return 'pdf';
          if (id.includes('react-dom') || id.includes('react-router') || id.includes('/react/')) return 'react-vendor';
          if (id.includes('axios') || id.includes('zod') || id.includes('@hookform')) return 'form-vendor';
          if (id.includes('lucide-react')) return 'icons';
          return undefined;
        },
      },
    },
  },
});
