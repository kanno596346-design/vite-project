import { defineConfig } from 'vite';
import { cp, mkdir, readdir, rename, copyFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { addRulesLinks, writeRulePages } from './scripts/build-rule-pages.mjs';

function pagesSubdirectory() {
  let output;
  return {
    name: 'pages-poker-directory',
    apply: 'build',
    configResolved(config) { output=path.resolve(config.root,config.build.outDir); },
    async writeBundle() {
      // Vite cleans its generated output first; move only newly built files.
      const entries=await readdir(output);
      const poker=path.join(output,'poker');
      await mkdir(poker,{recursive:true});
      for(const entry of entries)if(entry!=='poker')await rename(path.join(output,entry),path.join(poker,entry));
      await cp('deploy/pages/landing', output, { recursive: true });
      const pokerHtml = await readFile(path.join(poker, 'index.html'), 'utf8');
      const entry = pokerHtml.match(/<script\s+type="module"[^>]*\bsrc="([^"]+)"/)?.[1];
      if (!entry?.startsWith('/poker/assets/')) throw new Error('Missing browser entry for landing analytics');
      for (const file of ['index.html', 'ja/index.html']) {
        const destination = path.join(output, file);
        const html = await readFile(destination, 'utf8');
        if (!html.includes('__MIXTABLE_BOOT__')) throw new Error('Missing analytics entry in ' + file);
        await writeFile(destination, addRulesLinks(html.replace('__MIXTABLE_BOOT__', entry), file.startsWith('ja/') ? 'ja' : 'en'));
      }
      await copyFile('deploy/pages/_redirects',path.join(output,'_redirects'));
      for (const icon of ['favicon.svg', 'icons.svg']) {
        await copyFile(path.join('public', icon), path.join(poker, icon));
      }
      // A root-level 404 disables Cloudflare Pages' implicit SPA fallback.
      await copyFile('deploy/pages/404.html',path.join(poker,'404.html'));
      await copyFile('deploy/pages/404.html', path.join(output, '404.html'));
      await writeRulePages(output);
    },
  };
}

export default defineConfig({
  base: '/poker/',
  build: { copyPublicDir: false },
  plugins: [pagesSubdirectory()],
  // This app has no runtime npm dependencies. Do not crawl backup HTML or
  // temporary browser profiles while discovering dependency entry points.
  optimizeDeps: { noDiscovery: true },
  server: { watch: { ignored: ['**/backups/**', '**/artifacts/**'] } },
});
