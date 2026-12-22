const ALLOWED_LOCAL_TEST_HOSTS = new Set(['localhost', '127.0.0.1']);

/**
 * Strictly validates that DATABASE_URL points ONLY to a local PostgreSQL
 * test database whose name ends with "_test".
 *
 * Prevents destructive test cleanup (TRUNCATE / deleteMany) from ever executing
 * against a development database, production database, or remote host (e.g. Render).
 */
export function assertSafeTestDatabaseUrl(rawUrl: string | undefined): {
  host: string;
  databaseName: string;
} {
  const value = (rawUrl ?? '').trim();
  if (!value) {
    throw new Error(
      'Refusing to run database integration tests: DATABASE_URL is not set. Point DATABASE_URL to a local *_test database (e.g. postgresql://user@127.0.0.1:5432/divine_bharat_test).'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('Refusing to run database integration tests: DATABASE_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(
      `Refusing to run database integration tests: unsupported protocol "${parsed.protocol}".`
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_LOCAL_TEST_HOSTS.has(host)) {
    throw new Error(
      `Refusing to run database integration tests against non-local host "${host}". Only localhost and 127.0.0.1 are allowed.`
    );
  }

  const databaseName = decodeURIComponent(parsed.pathname).replace(/^\/+/, '').trim();
  if (!databaseName || !databaseName.endsWith('_test') || databaseName.length <= '_test'.length) {
    throw new Error(
      `Refusing to run database integration tests against database "${databaseName || '(empty)'}". Database name must end with "_test".`
    );
  }

  return { host, databaseName };
}
