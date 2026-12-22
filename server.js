'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const DEFAULT_DIST_DIR = path.resolve(ROOT_DIR, 'dist-public');

/**
 * Explicit allowlist of public website files and subdirectories.
 * Matches scripts/build-public.js so backend/, admin/, prisma/, scripts/,
 * docs/, server.js, package*.json, render.yaml, and dotfiles can never be served.
 */
const ALLOWED_ROOT_FILES = new Set([
  'index.html',
  'store.html',
  'trips.html',
  'app.js',
  'style.css'
]);

const ALLOWED_SUBDIRECTORIES = new Set(['assets']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff'
};

function isProductionServeMode(env = process.env, argv = process.argv) {
  return (
    env.NODE_ENV === 'production' ||
    env.RENDER === 'true' ||
    env.PUBLIC_SERVE_DIST === 'true' ||
    argv.includes('--dist')
  );
}

function getSecurityHeaders(cacheControl) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cache-Control': cacheControl
  };
}

function sendPlainResponse(res, statusCode, message, extraHeaders = {}, isHead = false) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=utf-8',
    ...getSecurityHeaders('no-store'),
    ...extraHeaders
  });
  res.end(isHead ? undefined : message);
}

/**
 * Validates and resolves an HTTP request URL pathname against the explicit
 * public allowlist and canonical directory containment.
 */
function resolveSafePublicFile(rawUrl, serveRootReal) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) {
    return { ok: false, status: 400, reason: 'Bad Request' };
  }

  // Reject raw null bytes or backslashes before parsing
  if (rawUrl.includes('\0') || /%00/i.test(rawUrl) || rawUrl.includes('\\') || /%5c/i.test(rawUrl)) {
    return { ok: false, status: 400, reason: 'Bad Request' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl, 'http://localhost');
  } catch {
    return { ok: false, status: 400, reason: 'Bad Request' };
  }

  let decodedPathname;
  try {
    decodedPathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    return { ok: false, status: 400, reason: 'Bad Request' };
  }

  if (decodedPathname.includes('\0') || decodedPathname.includes('\\')) {
    return { ok: false, status: 400, reason: 'Bad Request' };
  }

  if (decodedPathname === '/healthz') {
    return { ok: true, isHealthz: true };
  }

  const normalizedPathname = decodedPathname === '/' ? '/index.html' : decodedPathname;

  // Reject trailing slash directory probes and split into clean path segments
  if (normalizedPathname.endsWith('/')) {
    return { ok: false, status: 404, reason: 'Not Found' };
  }

  const segments = normalizedPathname.slice(1).split('/');
  if (segments.length === 0 || segments.some((seg) => seg.length === 0)) {
    return { ok: false, status: 404, reason: 'Not Found' };
  }

  // Block dotfiles, hidden directories, and traversal segments ('.', '..', '.env', '.git', etc.)
  for (const seg of segments) {
    if (seg.startsWith('.') || seg === '..') {
      return { ok: false, status: 404, reason: 'Not Found' };
    }
  }

  // Enforce explicit allowlist: top-level approved files OR files inside approved subdirectories
  if (segments.length === 1) {
    if (!ALLOWED_ROOT_FILES.has(segments[0])) {
      return { ok: false, status: 404, reason: 'Not Found' };
    }
  } else if (!ALLOWED_SUBDIRECTORIES.has(segments[0])) {
    return { ok: false, status: 404, reason: 'Not Found' };
  }

  const relativePath = segments.join(path.sep);
  const candidatePath = path.resolve(serveRootReal, relativePath);

  // Canonical containment check against serveRootReal
  if (!candidatePath.startsWith(serveRootReal + path.sep)) {
    return { ok: false, status: 404, reason: 'Not Found' };
  }

  return { ok: true, isHealthz: false, filePath: candidatePath };
}

function createPublicServer(options = {}) {
  const productionMode =
    typeof options.productionMode === 'boolean' ? options.productionMode : isProductionServeMode();
  const serveRoot = path.resolve(
    options.serveRoot ?? (productionMode ? DEFAULT_DIST_DIR : ROOT_DIR)
  );

  // Fail fast in production mode if dist-public/index.html is missing — never fall back to repo root
  if (productionMode) {
    const requiredIndex = path.join(serveRoot, 'index.html');
    if (!fs.existsSync(requiredIndex) || !fs.statSync(requiredIndex).isFile()) {
      throw new Error(
        `[public-server] Refusing to start in production mode: missing "${requiredIndex}". Run "npm run build:public" first.`
      );
    }
  }

  const serveRootReal = fs.realpathSync(serveRoot);
  const staticCacheControl = productionMode ? 'public, max-age=300' : 'no-cache';

  const server = http.createServer((req, res) => {
    const method = (req.method || '').toUpperCase();
    const isHead = method === 'HEAD';

    if (method !== 'GET' && method !== 'HEAD') {
      sendPlainResponse(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' }, false);
      return;
    }

    const resolution = resolveSafePublicFile(req.url || '/', serveRootReal);
    if (!resolution.ok) {
      sendPlainResponse(res, resolution.status, resolution.reason, {}, isHead);
      return;
    }

    if (resolution.isHealthz) {
      const payload = JSON.stringify({
        status: 'ok',
        service: 'divine-bharat-public',
        mode: productionMode ? 'production' : 'development'
      });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        ...getSecurityHeaders('no-store')
      });
      res.end(isHead ? undefined : payload);
      return;
    }

    fs.realpath(resolution.filePath, (realErr, realFilePath) => {
      if (realErr || !realFilePath.startsWith(serveRootReal + path.sep)) {
        sendPlainResponse(res, 404, 'Not Found', {}, isHead);
        return;
      }

      fs.stat(realFilePath, (statErr, stats) => {
        if (statErr || !stats.isFile()) {
          sendPlainResponse(res, 404, 'Not Found', {}, isHead);
          return;
        }

        const ext = path.extname(realFilePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, {
          'Content-Type': contentType,
          'Content-Length': stats.size,
          ...getSecurityHeaders(staticCacheControl)
        });

        if (isHead) {
          res.end();
          return;
        }

        const stream = fs.createReadStream(realFilePath);
        stream.on('error', () => {
          if (!res.headersSent) {
            sendPlainResponse(res, 500, 'Internal Server Error', {}, false);
          } else {
            res.destroy();
          }
        });
        stream.pipe(res);
      });
    });
  });

  return { server, productionMode, serveRoot: serveRootReal };
}

function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const { server, productionMode, serveRoot } = createPublicServer();

  server.listen(PORT, '0.0.0.0', () => {
    console.log('=======================================================');
    console.log('DIVINE BHARAT — Public Website Server');
    console.log(`Mode:      ${productionMode ? 'production (dist-public)' : 'development (allowlisted root)'}`);
    console.log(`Serve Dir: ${serveRoot}`);
    console.log(`Listening: http://0.0.0.0:${PORT}`);
    console.log('=======================================================');
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[public-server] Received ${signal}; closing HTTP server...`);
    server.close(() => {
      process.exit(0);
    });
    const timer = setTimeout(() => process.exit(1), 5000);
    timer.unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (require.main === module) {
  try {
    startServer();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

module.exports = {
  ALLOWED_ROOT_FILES,
  ALLOWED_SUBDIRECTORIES,
  createPublicServer,
  isProductionServeMode,
  resolveSafePublicFile
};
