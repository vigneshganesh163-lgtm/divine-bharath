'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'dist-public');

/**
 * Explicit allowlist of public website files and directories.
 * Never copy the repository root wholesale — backend, admin, prisma,
 * scripts, docs, server.js, package manifests, and env files must
 * never be published to the public static site.
 */
const ALLOWED_FILES = [
  'index.html',
  'store.html',
  'trips.html',
  'app.js',
  'style.css'
];

const ALLOWED_DIRECTORIES = [
  'assets'
];

const FORBIDDEN_NAMES = new Set([
  'backend',
  'admin',
  'prisma',
  'scripts',
  'docs',
  'node_modules',
  'server.js',
  'package.json',
  'package-lock.json',
  'render.yaml',
  'README.md',
  '.git',
  '.gitignore'
]);

function copyDirectorySafe(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith('.')) {
      continue;
    }
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copyDirectorySafe(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function collectRelativePaths(dir, baseDir = dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath);
    if (entry.isDirectory()) {
      results.push(...collectRelativePaths(fullPath, baseDir));
    } else {
      results.push(relPath);
    }
  }
  return results.sort();
}

function verifyOutputSafety(outDir) {
  const publishedFiles = collectRelativePaths(outDir);

  for (const relPath of publishedFiles) {
    const segments = relPath.split(path.sep);
    for (const seg of segments) {
      if (FORBIDDEN_NAMES.has(seg) || seg.startsWith('.env') || seg.endsWith('.ts') || seg.endsWith('.prisma')) {
        throw new Error(`Security check failed: forbidden path detected in dist-public/: ${relPath}`);
      }
    }
  }

  return publishedFiles;
}

function escapeHtmlAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveValidatedPublicApiBaseUrl() {
  const raw = (process.env.PUBLIC_API_BASE_URL || '').trim();
  const isProductionBuild = process.env.RENDER === 'true' || process.env.NODE_ENV === 'production';

  if (!raw) {
    if (process.env.RENDER === 'true') {
      console.warn(
        '[build-public] WARNING: PUBLIC_API_BASE_URL is not set. Built dist-public/index.html will fall back to relative "/api/v1" until PUBLIC_API_BASE_URL is configured on the Render Static Site.'
      );
    }
    return null;
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid PUBLIC_API_BASE_URL ("${raw}"): must be a valid URL.`);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Invalid PUBLIC_API_BASE_URL ("${raw}"): protocol must be http or https.`);
  }

  const normalized = raw.replace(/\/+$/, '');
  const host = parsed.hostname.toLowerCase();
  const isLocalHost =
    host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1';

  if (isProductionBuild) {
    if (parsed.protocol !== 'https:') {
      throw new Error(
        `Invalid PUBLIC_API_BASE_URL ("${raw}"): production/Render builds require an https:// URL.`
      );
    }
    if (isLocalHost) {
      throw new Error(
        `Invalid PUBLIC_API_BASE_URL ("${raw}"): localhost URLs are forbidden in production/Render builds.`
      );
    }
  }

  if (!parsed.pathname.replace(/\/+$/, '').endsWith('/api/v1')) {
    throw new Error(
      `Invalid PUBLIC_API_BASE_URL ("${raw}"): path must end with "/api/v1" (e.g. https://api.divinebharat.in/api/v1).`
    );
  }

  return normalized;
}

function injectPublicApiMeta(indexHtmlPath, apiBaseUrl) {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const metaTag = `  <meta name="divine-bharat-api-base" content="${escapeHtmlAttr(apiBaseUrl)}">`;
  const existingMetaPattern = /<meta\s+name=["']divine-bharat-api-base["'][^>]*>/i;

  let updated;
  if (existingMetaPattern.test(html)) {
    updated = html.replace(existingMetaPattern, metaTag.trim());
  } else if (/<\/head>/i.test(html)) {
    updated = html.replace(/<\/head>/i, `${metaTag}\n</head>`);
  } else {
    throw new Error('Could not locate </head> in dist-public/index.html for API meta injection.');
  }

  fs.writeFileSync(indexHtmlPath, updated, 'utf8');
}

function main() {
  const publicApiBaseUrl = resolveValidatedPublicApiBaseUrl();

  // Clean output directory completely
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Copy allowlisted files
  for (const fileName of ALLOWED_FILES) {
    const src = path.join(ROOT_DIR, fileName);
    if (!fs.existsSync(src) || !fs.statSync(src).isFile()) {
      throw new Error(`Required public file not found: ${fileName}`);
    }
    fs.copyFileSync(src, path.join(OUT_DIR, fileName));
  }

  // Inject production public API base URL into built dist-public/index.html only when configured
  // (keeps repository source index.html and local dev http://localhost:4000/api/v1 completely untouched)
  if (publicApiBaseUrl) {
    injectPublicApiMeta(path.join(OUT_DIR, 'index.html'), publicApiBaseUrl);
    console.log(`[build-public] Injected <meta name="divine-bharat-api-base"> -> ${publicApiBaseUrl}`);
  }

  // Copy allowlisted directories
  for (const dirName of ALLOWED_DIRECTORIES) {
    const src = path.join(ROOT_DIR, dirName);
    if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) {
      throw new Error(`Required public directory not found: ${dirName}`);
    }
    copyDirectorySafe(src, path.join(OUT_DIR, dirName));
  }

  // Post-build security audit
  const publishedFiles = verifyOutputSafety(OUT_DIR);

  console.log(`Public website build complete -> dist-public/ (${publishedFiles.length} files):`);
  for (const f of publishedFiles) {
    console.log(`  - ${f}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`[build-public] Build failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
