import type { Language } from "@/config/portfolio";
import { PROFILE } from "@/config/profile";
import VisitCounter from "./VisitCounter";

export default function Footer({ language }: { language: Language }) {
  return (
    <footer className="footer">
      <span>{PROFILE.name}</span>
      <VisitCounter language={language} />
    </footer>
  );
}
