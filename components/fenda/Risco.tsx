import type { Language } from "@/config/portfolio";
import { RISCO_SVG } from "./art";
import RiscoButton from "./RiscoButton";

export default function Risco({ language }: { language: Language }) {
  return (
    <RiscoButton language={language}>
      <span className="risco-art" dangerouslySetInnerHTML={{ __html: RISCO_SVG }} />
      <span className="risco-dim" aria-hidden="true">12 m</span>
    </RiscoButton>
  );
}
