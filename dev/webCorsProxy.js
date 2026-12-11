/**
 * Dev-only CORS proxy for Expo web.
 *
 * Browsers block the app's cross-origin calls to pornhwadb.com and
 * pornhwareader.com (the reader HTML and the gallery endpoint send no CORS
 * headers). Native builds are not affected. When running `expo start --web`,
 * the app sends those requests to the Metro dev server under `/__proxy/<name>`
 * instead, and this middleware forwards them server-side, where CORS does not
 * apply. See `src/shared/constants/config.ts` for the client side.
 */
const http = require('node:http');
const https = require('node:https');

const PREFIX = '/__proxy/';

const DEFAULT_TARGETS = {
  api: 'https://pornhwadb.com/api/v1',
  site: 'https://pornhwadb.com',
  reader: 'https://pornhwareader.com',
};

function resolveTargets() {
  return {
    api: process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_TARGETS.api,
    site: process.env.EXPO_PUBLIC_SITE_BASE_URL || DEFAULT_TARGETS.site,
    reader: process.env.EXPO_PUBLIC_READER_BASE_URL || DEFAULT_TARGETS.reader,
  };
}

// Headers that describe the hop to the dev server, not the upstream request.
const DROP_REQUEST_HEADERS = new Set([
  'host',
  'origin',
  'referer',
  'connection',
  'cookie',
  'accept-encoding',
  'sec-fetch-site',
  'sec-fetch-mode',
  'sec-fetch-dest',
]);

const DROP_RESPONSE_HEADERS = new Set(['set-cookie', 'connection', 'transfer-encoding']);

function createWebCorsProxy() {
  const targets = resolveTargets();

  return function webCorsProxy(req, res, next) {
    if (!req.url || !req.url.startsWith(PREFIX)) return next();

    const rest = req.url.slice(PREFIX.length);
    const slash = rest.search(/[/?]/);
    const name = slash === -1 ? rest : rest.slice(0, slash);
    const tail = slash === -1 ? '' : rest.slice(slash);
    const base = targets[name];
    if (!base) {
      res.statusCode = 404;
      res.end(`Unknown proxy target "${name}"`);
      return;
    }

    let upstream;
    try {
      upstream = new URL(base.replace(/\/$/, '') + tail);
    } catch {
      res.statusCode = 400;
      res.end('Bad proxy URL');
      return;
    }

    const headers = {};
    for (const [key, value] of Object.entries(req.headers)) {
      if (!DROP_REQUEST_HEADERS.has(key.toLowerCase())) headers[key] = value;
    }
    headers.host = upstream.host;

    const transport = upstream.protocol === 'http:' ? http : https;
    const proxyReq = transport.request(
      upstream,
      { method: req.method, headers },
      (proxyRes) => {
        const status = proxyRes.statusCode ?? 502;
        // Follow redirects server-side so the browser never leaves the dev origin.
        const location = proxyRes.headers.location;
        if (status >= 300 && status < 400 && location && req.method === 'GET') {
          proxyRes.resume();
          const redirectUrl = new URL(location, upstream);
          if (redirectUrl.origin === upstream.origin) {
            const baseUrl = new URL(base);
            const basePath = baseUrl.pathname.replace(/\/$/, '');
            if (redirectUrl.pathname.startsWith(basePath)) {
              res.statusCode = status;
              res.setHeader(
                'location',
                `${PREFIX}${name}${redirectUrl.pathname.slice(basePath.length)}${redirectUrl.search}`,
              );
              res.end();
              return;
            }
          }
        }

        res.statusCode = status;
        for (const [key, value] of Object.entries(proxyRes.headers)) {
          if (value !== undefined && !DROP_RESPONSE_HEADERS.has(key.toLowerCase())) {
            res.setHeader(key, value);
          }
        }
        proxyRes.pipe(res);
      },
    );

    proxyReq.setTimeout(30_000, () => proxyReq.destroy(new Error('Upstream timed out')));
    proxyReq.on('error', (error) => {
      if (res.headersSent) {
        res.destroy(error);
        return;
      }
      res.statusCode = 502;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: `Dev proxy could not reach ${upstream.origin}: ${error.message}` }));
    });

    req.pipe(proxyReq);
  };
}

module.exports = { createWebCorsProxy, PROXY_PREFIX: PREFIX };
