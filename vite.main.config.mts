import { defineConfig } from 'vite';
import { base64Asset } from './vite.base64';

// https://vitejs.dev/config
export default defineConfig({
  plugins: [base64Asset()],
});
