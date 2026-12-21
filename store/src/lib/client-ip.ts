/**
 * The visitor's IP from the request headers. The hosting proxy appends the
 * address it saw to X-Forwarded-For, so the right-most public entry is the one
 * a visitor cannot write themselves (anything they send lands to its left).
 */
export function visitorIp(headers: Headers): string | undefined {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  for (let i = chain.length - 1; i >= 0; i--) {
    if (!isPrivate(chain[i])) return chain[i];
  }
  return headers.get("x-real-ip")?.trim() || chain[0];
}

function isPrivate(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/, "");
  return (
    /^(10|127)\./.test(v4) ||
    /^192\.168\./.test(v4) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(v4) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(v4) ||
    /^(::1$|f[cd][0-9a-f]{2}:|fe80:)/i.test(ip)
  );
}

/** Paths only vulnerability scanners ask for (WordPress, PHP tools, leaked .env or .git). */
export const SCANNER_PATH =
  /\.(php\d?|aspx?|jsp|cgi|env|ini|sql|bak|old|swp|git)(\/|$)|\/(wp-|wordpress|xmlrpc|phpmyadmin|cgi-bin|vendor\/|\.git|\.env|\.aws|\.ssh)/i;
