// @ts-check
import { defineConfig } from 'astro/config';

// V3 is a design concept for the Yondr marketing site: static output, served by Cloudflare Workers static assets.
export default defineConfig({
  site: 'https://v3.overyondrdev.com',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
  image: { responsiveStyles: false },
});
