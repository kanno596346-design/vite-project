import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};
const isMissing = error => ['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code);

async function nearestNotFound(directory, root) {
  // Match Pages' directory search and stop at the build root.
  while (true) {
    try {
      return await readFile(path.join(directory, '404.html'));
    } catch (error) {
      if (!isMissing(error)) throw error;
    }
    if (directory === root) return Buffer.from('Not found');
    directory = path.dirname(directory);
  }
}

export async function createPagesPreview({ port = 0, host = '127.0.0.1' } = {}) {
  const root = path.resolve('dist');
  const httpServer = createServer(async (req, res) => {
    function send(status, type, body) {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
    }
    let directory = root;
    try {
      const url = new URL(req.url, 'http://localhost');
      if (['/poker', '/ja'].includes(url.pathname)) {
        res.writeHead(308, { Location: url.pathname + '/' + url.search });
        res.end();
        return;
      }
      const pathname = decodeURIComponent(url.pathname);
      let filename = path.resolve(root, '.' + pathname);
      const safe = filename === root || filename.startsWith(root + path.sep);
      if (safe && !pathname.split('/').some(part => part.startsWith('_'))) {
        directory = filename === root ? root : path.dirname(filename);
        try {
          if ((await stat(filename)).isDirectory()) {
            directory = filename;
            filename = path.join(filename, 'index.html');
          }
          const data = await readFile(filename);
          send(200, mime[path.extname(filename)] ?? 'application/octet-stream', data);
          return;
        } catch (error) {
          if (!isMissing(error)) throw error;
        }
      }
      send(404, mime['.html'], await nearestNotFound(directory, root));
    } catch (error) {
      if (error instanceof URIError) {
        send(404, mime['.html'], await nearestNotFound(root, root));
      } else {
        send(500, mime['.txt'], 'Unable to read the preview build');
      }
    }
  });
  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, resolve);
  });
  return { httpServer };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await createPagesPreview({ port: Number(process.env.PORT ?? 4173) });
  console.log('MIXTABLE production preview: http://127.0.0.1:' + server.httpServer.address().port + '/poker');
}
