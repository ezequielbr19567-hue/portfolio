/** Armazenamento público das fotos. O endereço só dos mapas não tem banco configurado e mostra as mesmas fotos. */
export function storageOrigin(): string {
  return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "https://okkupbokhknfbyvpdoqy.supabase.co").origin;
}
