import type { Language } from "@/config/portfolio";
import { ZEFIM_SVG } from "./art";
import ZefimButton from "./ZefimButton";

export default function Zefim({ language, pose = "flutua", decorative = false }: { language: Language; pose?: "flutua" | "pousado"; decorative?: boolean }) {
  const art = <span className="zefim-art" dangerouslySetInnerHTML={{ __html: ZEFIM_SVG }} />;
  if (decorative) return art;
  return (
    <ZefimButton language={language} pose={pose}>
      {art}
    </ZefimButton>
  );
}
