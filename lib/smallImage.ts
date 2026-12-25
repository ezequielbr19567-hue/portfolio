/*
 * As fotos dos mapas pesam de 1 a 2,5 MB. O site pede versões menores ao otimizador do Next,
 * mas só das que estão no armazenamento público deste projeto; as outras vão como estão.
 */
export type Width = 256 | 384 | 640 | 828 | 1200;

function isStored(url: string) {
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!project) return false;
  try {
    return url.startsWith(`${new URL(project).origin}/storage/v1/object/public/`) && url.startsWith("https://");
  } catch {
    return false;
  }
}

export function smallImage(url: string, width: Width): string {
  return isStored(url) ? `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75` : url;
}

/** Valor de `srcset`; nada quando a imagem não passa pelo otimizador. */
export function imageSet(url: string, widths: Width[]): string | undefined {
  return isStored(url) ? widths.map((width) => `${smallImage(url, width)} ${width}w`).join(", ") : undefined;
}
