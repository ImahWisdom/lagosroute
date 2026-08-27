import neo4j, { Driver, Session } from "neo4j-driver";

let driver: Driver | null = null;
let lastConnectionError: string | null = null;

/**
 * Lazily creates (and caches) the CognoDB driver instance.
 * CognoDB speaks openCypher over Bolt and works with the standard Neo4j driver —
 * no custom SDK required, just point it at the bolt+s:// URI.
 */
export function getDriver(): Driver {
  if (driver) return driver;

  const uri = process.env.COGNODB_URI;
  const user = process.env.COGNODB_USER;
  const password = process.env.COGNODB_PASSWORD;

  if (!uri || !user || !password) {
    throw new Error(
      "Missing CognoDB connection details. Set COGNODB_URI, COGNODB_USER and COGNODB_PASSWORD in your .env file."
    );
  }

  driver = neo4j.driver(uri, neo4j.auth.basic(user, password), {
    maxConnectionPoolSize: 20,
    connectionAcquisitionTimeout: 10_000,
  });

  return driver;
}

/** Verifies connectivity once at startup so failures surface immediately, not on the first request. */
export async function verifyConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    const d = getDriver();
    await d.verifyConnectivity();
    lastConnectionError = null;
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown connection error";
    lastConnectionError = message;
    return { ok: false, error: message };
  }
}

export function getLastConnectionError(): string | null {
  return lastConnectionError;
}

/** Opens a session scoped to a single request/handler. Always paired with a `finally { session.close() }`. */
export function getSession(): Session {
  return getDriver().session();
}

export async function closeDriver(): Promise<void> {
  if (driver) {
    await driver.close();
    driver = null;
  }
}
