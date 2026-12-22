const YEAR = 31536000;

/** Grava uma preferência no navegador; ignora navegadores que bloqueiam cookies. */
export function writeCookie(name: string, value: string) {
  try {
    document.cookie = `${name}=${value}; path=/; max-age=${YEAR}; samesite=lax`;
  } catch {}
}
