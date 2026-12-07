import { request } from 'node:https';

const root = '/skumic-ranked/stage-fighters';
const upstream = 'https://skumic-meppn-production.up.railway.app';
const rootFiles = new Set(['index.html', 'app.js', 'style.css', 'build.json', 'runtime-errors.js', 'volume.js', 'poster.png']);

export function isRankedFightersPath(pathname) {
  return pathname === root || pathname.startsWith(root + '/');
}

export function serveRankedFighters(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return;
  }
  if (pathname === root) {
    res.writeHead(308, { Location: root + '/' }).end(); return;
  }
  const file = pathname.slice(root.length + 1) || 'index.html';
  if (!rootFiles.has(file) && !/^(?:Build|branding|fonts)\/[a-z0-9_.-]+$/i.test(file)) {
    res.writeHead(404).end(); return;
  }
  const transform = ['index.html', 'app.js', 'style.css'].includes(file);
  const headers = req.headers.range && !transform ? { Range: req.headers.range } : {};
  const forward = request(upstream + '/' + file, { method: transform ? 'GET' : req.method, headers, timeout: 45_000 }, async reply => {
    if (reply.statusCode !== 200 && reply.statusCode !== 206) {
      reply.resume();
      res.writeHead(reply.statusCode === 404 ? 404 : 502).end(); return;
    }
    const responseHeaders = {};
    for (const key of ['content-type', 'content-length', 'content-range', 'content-encoding', 'accept-ranges',
      'cache-control', 'cross-origin-embedder-policy', 'cross-origin-opener-policy', 'x-content-type-options']) {
      if (reply.headers[key]) responseHeaders[key] = reply.headers[key];
    }
    if (!transform) {
      res.writeHead(reply.statusCode || 200, responseHeaders);
      reply.on('error', () => res.destroy());
      reply.pipe(res);
      return;
    }
    try {
      reply.setEncoding('utf8');
      let source = '';
      for await (const chunk of reply) {
        source += chunk;
        if (source.length > 250_000) throw new Error('Stage Fighters launcher response exceeds limit');
      }
      if (file === 'index.html') {
        if (!source.includes('</head>') || !source.includes('src="/app.js"')) throw new Error('Stage Fighters launcher changed');
        source = source.replace(/((?:src|href|poster)=["'])\/(?!\/)/g, '$1./');
        const scores = '<link rel="stylesheet" href="/skumic/games/mobile-controls.css?v=mobile-portrait-1">' +
          '<link rel="stylesheet" href="/skumic/scores/client.css?v=hall-of-fame-1">' +
          '<script src="/skumic/scores/client.js?v=hall-of-champs-1"></script>' +
          '<script defer src="/skumic/scores/fighters.js?v=arcade1"></script>' +
          '<link rel="stylesheet" href="/skumic/games/fighter-landscape.css?v=fighter-pixel-controls-1">' +
          '<script type="module" src="/skumic/games/fighter-touch.js?v=fighter-pixel-controls-1"></script>';
        source = source
          .replace('</head>', scores + '</head>')
          .replace('<html lang="nl">', '<html lang="nl" class="fighters-page">')
          .replace('width=device-width, initial-scale=1', 'width=device-width, initial-scale=1, viewport-fit=cover')
          .replace('<main>', '<main class="stage-fighters">');
      } else if (file === 'app.js') {
        const guard = 'if(loading) return;';
        if (!source.includes(guard) || !source.includes("fetch('/build.json'")) throw new Error('Stage Fighters entry point changed');
        source = source.replace(guard, 'if(loading) return; loading=true;' +
          'if(!await window.SkumicScores.identify()){loading=false;return;}')
          .replace("fetch('/build.json'", "fetch('./build.json'");
      } else {
        source = source.replace(/(url\(\s*["']?)\/(?!\/)/g, '$1./');
      }
      delete responseHeaders['content-encoding'];
      responseHeaders['content-length'] = Buffer.byteLength(source);
      responseHeaders['cache-control'] = 'no-cache';
      res.writeHead(200, responseHeaders).end(req.method === 'HEAD' ? undefined : source);
    } catch {
      if (!res.headersSent) res.writeHead(502);
      res.end('Stage Fighters is tijdelijk onbereikbaar.');
    }
  });
  forward.on('timeout', () => forward.destroy(new Error('Stage Fighters timeout')));
  forward.on('error', () => {
    if (!res.headersSent) res.writeHead(502);
    res.end('Stage Fighters is tijdelijk onbereikbaar.');
  });
  res.once('close', () => {
    if (!res.writableEnded) forward.destroy();
  });
  forward.end();
}
