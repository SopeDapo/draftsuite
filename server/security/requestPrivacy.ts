/** Log only route classes, never URLs containing bearer/reset/view tokens or query strings. */
export function privateLogPath(path: string) {
  return path.split('?')[0]
    .replace(/(\/(?:api\/)?(?:request|request-link|signature-link|sign|track)\/)[^/]+/g, '$1[redacted]');
}
