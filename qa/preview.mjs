import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

export async function preview(port = 0) {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    let path = url.pathname.replace(/^\/lending(?=\/|$)/, '');
    if (path === '') {
      response.writeHead(308, { Location: '/lending/' }).end();
      return;
    }
    if (/^\/(construction|coffee|fitness|it|interior)$/.test(path)) {
      response.writeHead(308, { Location: url.pathname + '/' }).end();
      return;
    }
    if (path.endsWith('/')) path += 'index.html';
    const contentType = types[extname(path)];
    if (!contentType || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9.-]+$/.test(path)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(new URL('..' + path, import.meta.url));
      response.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': body.length,
      }).end(body);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/lending/' };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { url } = await preview(Number(process.env.PREVIEW_PORT || 4173));
  console.log(url);
}
