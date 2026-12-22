import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';

// Load hardened root CommonJS public server directly
// eslint-disable-next-line @typescript-eslint/no-require-imports
const publicServerModule = require('../../server.js') as {
  createPublicServer: (options?: { productionMode?: boolean; serveRoot?: string }) => {
    server: http.Server;
    productionMode: boolean;
    serveRoot: string;
  };
};

const REPO_ROOT = path.resolve(__dirname, '../..');

function sendRawHttpRequest(
  port: number,
  method: string,
  rawPath: string
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path: rawPath
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8')
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function copyPublicFixtureToTemp(destDir: string, injectedApiBase?: string): void {
  const files = ['index.html', 'store.html', 'trips.html', 'app.js', 'style.css'];
  for (const name of files) {
    fs.copyFileSync(path.join(REPO_ROOT, name), path.join(destDir, name));
  }
  if (injectedApiBase) {
    const indexPath = path.join(destDir, 'index.html');
    const html = fs.readFileSync(indexPath, 'utf8');
    const metaTag = `  <meta name="divine-bharat-api-base" content="${injectedApiBase}">`;
    fs.writeFileSync(indexPath, html.replace(/<\/head>/i, `${metaTag}\n</head>`), 'utf8');
  }
  const srcAssets = path.join(REPO_ROOT, 'assets');
  const destAssets = path.join(destDir, 'assets');
  fs.mkdirSync(destAssets, { recursive: true });
  for (const entry of fs.readdirSync(srcAssets, { withFileTypes: true })) {
    if (entry.isFile() && !entry.name.startsWith('.')) {
      fs.copyFileSync(path.join(srcAssets, entry.name), path.join(destAssets, entry.name));
    }
  }
}

describe('Divine Bharat Option A — Hardened Public Website Server (server.js)', () => {
  let tempWorkspace: string;
  let tempProdRoot: string;
  let prodServer: http.Server;
  let prodPort: number;
  let devServer: http.Server;
  let devPort: number;

  beforeAll(async () => {
    // Build isolated production serving fixture in os.tmpdir() — never mutates repo dist-public/
    tempWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), 'db-public-server-test-'));
    tempProdRoot = path.join(tempWorkspace, 'dist-public');
    fs.mkdirSync(tempProdRoot, { recursive: true });
    copyPublicFixtureToTemp(tempProdRoot, 'https://divine-bharat-api.onrender.com/api/v1');

    const prod = publicServerModule.createPublicServer({
      productionMode: true,
      serveRoot: tempProdRoot
    });
    prodServer = prod.server;
    await new Promise<void>((resolve) => prodServer.listen(0, '127.0.0.1', resolve));
    prodPort = (prodServer.address() as AddressInfo).port;

    const dev = publicServerModule.createPublicServer({
      productionMode: false,
      serveRoot: REPO_ROOT
    });
    devServer = dev.server;
    await new Promise<void>((resolve) => devServer.listen(0, '127.0.0.1', resolve));
    devPort = (devServer.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await Promise.all([
      new Promise<void>((resolve) => prodServer.close(() => resolve())),
      new Promise<void>((resolve) => devServer.close(() => resolve()))
    ]);

    if (tempWorkspace) {
      fs.rmSync(tempWorkspace, { recursive: true, force: true });
    }
  });

  it('fails fast in production mode when dist-public/index.html is missing (never falls back to repo root)', () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'db-public-empty-'));
    try {
      expect(() =>
        publicServerModule.createPublicServer({
          productionMode: true,
          serveRoot: emptyDir
        })
      ).toThrow(/Refusing to start in production mode/i);
    } finally {
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  it('serves allowlisted public files and /healthz in production mode with security headers and no wildcard CORS', async () => {
    const health = await sendRawHttpRequest(prodPort, 'GET', '/healthz');
    expect(health.status).toBe(200);
    expect(health.headers['cache-control']).toBe('no-store');
    expect(health.headers['access-control-allow-origin']).toBeUndefined();
    expect(JSON.parse(health.body)).toEqual({
      status: 'ok',
      service: 'divine-bharat-public',
      mode: 'production'
    });

    const home = await sendRawHttpRequest(prodPort, 'GET', '/');
    expect(home.status).toBe(200);
    expect(home.headers['content-type']).toContain('text/html');
    expect(home.headers['x-content-type-options']).toBe('nosniff');
    expect(home.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(home.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(home.headers['cache-control']).toBe('public, max-age=300');
    expect(home.headers['access-control-allow-origin']).toBeUndefined();
    expect(home.body).toContain(
      '<meta name="divine-bharat-api-base" content="https://divine-bharat-api.onrender.com/api/v1">'
    );

    const headHome = await sendRawHttpRequest(prodPort, 'HEAD', '/index.html');
    expect(headHome.status).toBe(200);
    expect(headHome.body).toBe('');

    for (const allowedPath of [
      '/store.html',
      '/trips.html',
      '/app.js',
      '/style.css',
      '/assets/sri-yantra-gold.svg'
    ]) {
      const res = await sendRawHttpRequest(prodPort, 'GET', allowedPath);
      expect(res.status, `Expected 200 for ${allowedPath}`).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    }
  });

  it('enforces GET/HEAD only and rejects malformed URL encoding, null bytes, and backslashes', async () => {
    const postRes = await sendRawHttpRequest(prodPort, 'POST', '/index.html');
    expect(postRes.status).toBe(405);
    expect(postRes.headers.allow).toBe('GET, HEAD');

    const putRes = await sendRawHttpRequest(prodPort, 'PUT', '/app.js');
    expect(putRes.status).toBe(405);

    for (const badPath of [
      '/%E0%A4%A',
      '/index.html%00.png',
      '/%00',
      '/assets\\sri-yantra.svg',
      '/assets%5csri-yantra.svg'
    ]) {
      const res = await sendRawHttpRequest(prodPort, 'GET', badPath);
      expect(res.status, `Expected 400 for ${badPath}`).toBe(400);
    }
  });

  it('blocks backend, admin, prisma, scripts, docs, package/render files, dotfiles, and traversal in BOTH production and development modes', async () => {
    const forbiddenPaths = [
      '/backend/src/config/env.ts',
      '/backend/prisma/schema.prisma',
      '/backend/.env',
      '/admin/src/main.tsx',
      '/admin/package.json',
      '/server.js',
      '/package.json',
      '/package-lock.json',
      '/render.yaml',
      '/scripts/build-public.js',
      '/docs/RENDER_DEPLOYMENT.md',
      '/.env',
      '/.gitignore',
      '/.git/config',
      '/assets/.hidden',
      '/../package.json',
      '/%2e%2e/package.json',
      '/assets/../../package.json',
      '/assets/%2e%2e/%2e%2e/server.js',
      '/dist-public/index.html'
    ];

    for (const port of [prodPort, devPort]) {
      for (const blockedPath of forbiddenPaths) {
        const res = await sendRawHttpRequest(port, 'GET', blockedPath);
        expect(res.status, `Expected 404 for ${blockedPath} on port ${port}`).toBe(404);
      }
    }
  });

  it('blocks symlink escape from assets/ to an external file outside serving root with 404', async () => {
    const symlinkTestRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'db-symlink-test-'));
    const serveRoot = path.join(symlinkTestRoot, 'serve-root');
    const outsideDir = path.join(symlinkTestRoot, 'outside-secret');
    let symlinkServer: http.Server | null = null;

    try {
      fs.mkdirSync(path.join(serveRoot, 'assets'), { recursive: true });
      fs.mkdirSync(outsideDir, { recursive: true });

      fs.writeFileSync(path.join(serveRoot, 'index.html'), '<html><body>ok</body></html>', 'utf8');
      const outsideSecretFile = path.join(outsideDir, 'secret-credentials.txt');
      fs.writeFileSync(outsideSecretFile, 'TOP_SECRET_EXTERNAL_DATA_DO_NOT_DISCLOSE', 'utf8');

      // Create symlink inside allowed assets/ directory pointing outside serving root
      fs.symlinkSync(outsideSecretFile, path.join(serveRoot, 'assets', 'escaped-secret.txt'));

      const created = publicServerModule.createPublicServer({
        productionMode: true,
        serveRoot
      });
      symlinkServer = created.server;
      await new Promise<void>((resolve) => symlinkServer!.listen(0, '127.0.0.1', resolve));
      const symlinkPort = (symlinkServer.address() as AddressInfo).port;

      const escapeRes = await sendRawHttpRequest(symlinkPort, 'GET', '/assets/escaped-secret.txt');
      expect(escapeRes.status).toBe(404);
      expect(escapeRes.body).not.toContain('TOP_SECRET_EXTERNAL_DATA_DO_NOT_DISCLOSE');
    } finally {
      if (symlinkServer) {
        await new Promise<void>((resolve) => symlinkServer!.close(() => resolve()));
      }
      fs.rmSync(symlinkTestRoot, { recursive: true, force: true });
    }
  });

  it('serves allowlisted root files in local development mode without injected prod meta tag', async () => {
    const devHome = await sendRawHttpRequest(devPort, 'GET', '/');
    expect(devHome.status).toBe(200);
    expect(devHome.headers['cache-control']).toBe('no-cache');
    expect(devHome.headers['access-control-allow-origin']).toBeUndefined();
    expect(devHome.body).not.toContain('divine-bharat-api-base');

    const devAsset = await sendRawHttpRequest(devPort, 'GET', '/assets/sri-yantra.svg');
    expect(devAsset.status).toBe(200);
  });
});
