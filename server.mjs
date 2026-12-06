import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const page = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const samplePage = readFileSync(new URL('sample.html', import.meta.url), 'utf8');
const clip = readFileSync(new URL('sample.webm', import.meta.url));
const liveReload = process.argv.includes('--live-reload');
const hostname = '127.0.0.1';
const port = Number(process.env.PLAYBACK_DEMO_PORT ?? (liveReload ? 4174 : 4173));
const revision = randomUUID();
const cacheHeaders = liveReload ? { 'cache-control': 'no-store' } : {};
const htmlHeaders = { ...cacheHeaders, 'content-type': 'text/html; charset=utf-8' };
const mainHeaders = liveReload ? { ...htmlHeaders } : htmlHeaders;
const reloadScript = `<script>
  (() => {
    const updates = new EventSource('/__reload');
    updates.onmessage = ({ data }) => {
      if (data === ${JSON.stringify(revision)}) return;
      updates.close();
      location.reload();
    };
  })();
</script>`;

function withLiveReload(html) {
  if (!liveReload) return html;
  const bodyEnd = /<\/body\s*>/i;
  return bodyEnd.test(html)
    ? html.replace(bodyEnd, closingTag => `${reloadScript}\n${closingTag}`)
    : `${html}\n${reloadScript}`;
}

const mainPage = withLiveReload(page);
const localPage = withLiveReload(samplePage);

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://${hostname}`);
  if (req.method === 'GET' && pathname === '/') {
    res.writeHead(200, mainHeaders).end(mainPage);
  } else if (req.method === 'GET' && (pathname === '/sample' || pathname === '/autoplay')) {
    res.writeHead(200, {
      ...htmlHeaders,
      'content-security-policy': "frame-src 'none'; media-src 'self'; connect-src 'self'",
    }).end(localPage);
  } else if (liveReload && req.method === 'GET' && pathname === '/__reload') {
    res.writeHead(200, { ...cacheHeaders, 'content-type': 'text/event-stream' });
    res.write(`retry: 500\ndata: ${revision}\n\n`);
  } else if (req.method === 'GET' && pathname === '/sample.webm') {
    res.writeHead(200, { ...cacheHeaders, 'content-type': 'video/webm', 'content-length': clip.length }).end(clip);
  } else if (req.method === 'POST' && pathname === '/api/playback-events') {
    let input = '';
    for await (const part of req.setEncoding('utf8')) {
      input += part;
      if (input.length > 1024) {
        res.writeHead(413).end();
        return;
      }
    }
    let event;
    try {
      event = JSON.parse(input);
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (event?.event !== 'playback_finished' || event.clipId !== 'sample') {
      res.writeHead(400).end();
      return;
    }
    res.writeHead(204).end();
  } else {
    res.writeHead(404).end();
  }
}).listen(port, hostname, () => console.log(`Playback demo at http://${hostname}:${port}/`));
