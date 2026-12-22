const YEAR = 31536000;

/** Grava uma preferência no navegador; ignora navegadores que bloqueiam cookies. */
export function writeCookie(name: string, value: string, maxAge = YEAR) {
  try {
    document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; samesite=lax`;
  } catch {}
}

export function readCookie(name: string): string | undefined {
  try {
    return document.cookie.split("; ").find((item) => item.startsWith(`${name}=`))?.slice(name.length + 1);
  } catch {
    return undefined;
  }
}
