import { defineConfig } from 'vite';
import { base64Asset } from './vite.base64';

// https://vitejs.dev/config
export default defineConfig({
  plugins: [base64Asset()],
  build: {
    rollupOptions: {
      // `unzipper` (llega por `exceljs`) lo pide solo dentro de su lector de S3, que la app no llama.
      external: ['@aws-sdk/client-s3'],
    },
  },
});
