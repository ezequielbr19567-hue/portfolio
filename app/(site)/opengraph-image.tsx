import { ImageResponse } from "next/og";

/* Prévia de compartilhamento. Só o primeiro nome: a mesma imagem vale para a página de serviços. */
export const alt = "Ezequiel: mapas, sistemas e automações";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#1d1336", color: "#f4efff", padding: 80 }}>
        <div style={{ display: "flex", fontSize: 132, letterSpacing: -4 }}>Ezequiel</div>
        <svg width="1040" height="200" viewBox="0 0 1040 200">
          <path d="M0 40l110 88 70-20 120 100 90-44 140 34 100-70 130 12 110-96 80 6 90-42" fill="none" stroke="#ff5fae" strokeWidth="12" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <div style={{ display: "flex", fontSize: 48, color: "#c9a8ff" }}>Mapas, sistemas e automações</div>
      </div>
    ),
    size,
  );
}
