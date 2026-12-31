import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    build: {
      assetsInlineLimit: 1000000,
      cssCodeSplit: false,
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Inline built CSS and JS into dist/index.html so the game runs cleanly
      // as a single HTML file or inside subpath/sandboxed iframes (e.g. tumlen.com).
      {
        name: 'inline-singlefile-html',
        apply: 'build',
        enforce: 'post',
        generateBundle(_options, bundle): void {
          const htmlAsset = bundle['index.html'];
          if (!htmlAsset || htmlAsset.type !== 'asset') return;

          let html =
            typeof htmlAsset.source === 'string'
              ? htmlAsset.source
              : Buffer.from(htmlAsset.source).toString('utf-8');

          const inlinedFiles = new Set<string>();

          // Inline stylesheets referenced in index.html
          html = html.replace(
            /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'](?:\.\/|\/)?([^"']+)["'][^>]*\/?>/gi,
            (match, fileName: string) => {
              const asset = bundle[fileName];
              if (!asset || asset.type !== 'asset') return match;
              const css =
                typeof asset.source === 'string'
                  ? asset.source
                  : Buffer.from(asset.source).toString('utf-8');
              inlinedFiles.add(fileName);
              return `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`;
            }
          );

          // Inline module scripts referenced in index.html
          html = html.replace(
            /<script\b[^>]*type=["']module["'][^>]*src=["'](?:\.\/|\/)?([^"']+)["'][^>]*><\/script>/gi,
            (match, fileName: string) => {
              const chunk = bundle[fileName];
              if (!chunk || chunk.type !== 'chunk') return match;
              const safeJs = chunk.code.replace(/<\/script/gi, '<\\/script');
              inlinedFiles.add(fileName);
              return `<script type="module">${safeJs}</script>`;
            }
          );

          // Remove modulepreload links pointing at already-inlined files
          html = html.replace(
            /<link\b[^>]*rel=["']modulepreload["'][^>]*href=["'](?:\.\/|\/)?([^"']+)["'][^>]*\/?>/gi,
            (match, fileName: string) => (inlinedFiles.has(fileName) ? '' : match)
          );

          for (const fileName of inlinedFiles) {
            delete bundle[fileName];
          }

          htmlAsset.source = html;
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
