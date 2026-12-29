export const REQUEST_LIMITS = { globalJson: '1mb', pdfJson: '12mb', pdfBytes: 8 * 1024 * 1024 } as const;

export function getSessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  const value = env.SESSION_SECRET?.trim();
  if (value) return value;
  if (env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is required when NODE_ENV=production');
  return 'clientdocs-local-development-only';
}

export function allowedBrowserOrigins(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const values = [env.FRONTEND_URL, env.NODE_ENV !== 'production' ? 'http://localhost:8847' : undefined];
  return new Set(values.filter((value): value is string => Boolean(value)).map((value) => new URL(value).origin));
}

export function isLegacySigningEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== 'production' && env.ENABLE_LEGACY_SIGNATURES === 'true';
}

export function getRequestTokenEncryptionKey(env: NodeJS.ProcessEnv = process.env): string {
  const value = env.REQUEST_TOKEN_ENCRYPTION_KEY?.trim();
  if (value && value.length >= 32) return value;
  if (env.NODE_ENV === "production") throw new Error("REQUEST_TOKEN_ENCRYPTION_KEY of at least 32 characters is required when NODE_ENV=production");
  return "clientdocs-request-links-local-only";
}

export function getCookieDomain(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.NODE_ENV !== "production") return undefined;
  const value = env.COOKIE_DOMAIN?.trim();
  if (!value || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(value)) throw new Error("COOKIE_DOMAIN must be a bare domain when NODE_ENV=production");
  return value;
}