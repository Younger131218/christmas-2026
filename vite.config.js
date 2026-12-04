import { defineConfig } from 'vite';

/**
 * Zero-dependency Vite plugin that inlines the final minified JS & CSS
 * directly into dist/index.html so mobile/WeChat loads the entire app
 * in a single HTTP request (< 30 KB raw, ~10 KB gzip) with zero white flash.
 */
function inlineSingleFile() {
  return {
    name: 'inline-single-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = bundle['index.html'];
      if (!htmlAsset || htmlAsset.type !== 'asset') return;

      let html = String(htmlAsset.source);
      const toDelete = [];

      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (fileName === 'index.html') continue;
        const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        if (chunk.type === 'asset' && fileName.endsWith('.css')) {
          const css = String(chunk.source).trim();
          const re = new RegExp(`<link[^>]*href=["'](?:\\./|/)?${escaped}["'][^>]*>`);
          if (re.test(html)) {
            html = html.replace(re, () => `<style>${css}</style>`);
            toDelete.push(fileName);
          }
        } else if (chunk.type === 'chunk' && fileName.endsWith('.js')) {
          const js = chunk.code.trim().replace(/<\/script>/gi, '<\\/script>');
          const re = new RegExp(`<script[^>]*src=["'](?:\\./|/)?${escaped}["'][^>]*><\\/script>`);
          if (re.test(html)) {
            html = html.replace(re, () => `<script type="module">${js}</script>`);
            toDelete.push(fileName);
          }
        }
      }

      for (const name of toDelete) {
        delete bundle[name];
      }

      // Light HTML whitespace trim between tags
      html = html
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\s*\n\s*/g, ' ')
        .replace(/>\s+</g, '><')
        .trim();
      htmlAsset.source = html;

      // Keep .nojekyll for GitHub Pages
      this.emitFile({
        type: 'asset',
        fileName: '.nojekyll',
        source: '',
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [inlineSingleFile()],
  esbuild: {
    charset: 'utf8',
    legalComments: 'none',
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2020',
    minify: 'esbuild',
    cssMinify: true,
    modulePreload: false,
    assetsInlineLimit: 100000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
