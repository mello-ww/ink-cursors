// Serves preview/ locally to look at the preview sheet: node scripts/serve-preview.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = fileURLToPath(new URL('../preview/', import.meta.url));
const port = Number(process.argv[2] || 4173);
createServer(async (req, res) => {
  try {
    const html = await readFile(join(dir, 'preview.html'));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  } catch {
    res.writeHead(404).end('Run npm run build first');
  }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://127.0.0.1:${port}/`));
