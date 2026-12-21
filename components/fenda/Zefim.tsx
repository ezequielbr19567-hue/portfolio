import type { Language } from "@/config/portfolio";
import { ZEFIM_SVG } from "./art";
import ZefimButton from "./ZefimButton";

export default function Zefim({ language, pose = "flutua" }: { language: Language; pose?: "flutua" | "pousado" }) {
  return (
    <ZefimButton language={language} pose={pose}>
      <span className="zefim-art" dangerouslySetInnerHTML={{ __html: ZEFIM_SVG }} />
    </ZefimButton>
  );
}
