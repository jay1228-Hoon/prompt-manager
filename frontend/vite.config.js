import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    proxy: {
      '/api/apps/prompt-manager/api': {
        target: 'http://localhost:4022',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/apps\/prompt-manager\/api/, '')
      },
      '/api/apps/prompt-manager': {
        target: 'http://localhost:4022',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/apps\/prompt-manager/, '')
      }
    }
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-core': ['react', 'react-dom'],
          'zustand': ['zustand'],
          'antd': ['antd', '@ant-design/icons'],
        }
      }
    }
  }
})
