import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Netlify serves the site from the domain root. GitHub Pages overrides this
  // with --base=/ujjwal-portfolio/ in .github/workflows/deploy.yml.
  base: '/',
  plugins: [react()],
});
