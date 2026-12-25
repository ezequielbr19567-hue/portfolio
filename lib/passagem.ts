/** Vale só para a aba aberta: quem recebeu o link dos jogos nunca tem esta marca. */
const KEY = "veio-do-inicio";

export function rememberHome() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Sem armazenamento, só não aparece o atalho de volta.
  }
}

export function cameFromHome() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
