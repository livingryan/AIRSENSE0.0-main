/**
 * Checks whether a client env var holds a usable key rather than empty or placeholder text.
 */
export function getConfiguredApiKey(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (/^(paste_your_|your[-_]|replace[-_]|placeholder|example|demo$)/i.test(value)) {
    return null;
  }
  return value;
}
