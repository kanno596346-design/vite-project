import { defineConfig } from 'vite';
import { cp, mkdir, readdir, rename, copyFile } from 'node:fs/promises';
import path from 'node:path';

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
      await copyFile('deploy/pages/_redirects',path.join(output,'_redirects'));
      for (const icon of ['favicon.svg', 'icons.svg']) {
        await copyFile(path.join('public', icon), path.join(poker, icon));
      }
      await copyFile('deploy/pages/404.html',path.join(poker,'404.html'));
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
