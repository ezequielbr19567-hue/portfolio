import type { Language } from "@/config/portfolio";
import ZefimButton from "./ZefimButton";

export default function Zefim({ language, pose = "flutua", decorative = false }: { language: Language; pose?: "flutua" | "pousado"; decorative?: boolean }) {
  const art = <img className="zefim-art" src="/art/zefim.webp" alt="" width={600} height={372} />;
  if (decorative) return art;
  return (
    <ZefimButton language={language} pose={pose}>
      {art}
    </ZefimButton>
  );
}
