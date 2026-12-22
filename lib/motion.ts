/** Movimento ligado para todos. Só os scripts de teste e de foto param as cenas, com `<html data-still="1">`. */
export function isStill() {
  return document.documentElement.dataset.still === "1";
}
