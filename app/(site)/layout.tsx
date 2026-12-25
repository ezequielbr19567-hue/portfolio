import localFont from "next/font/local";
import Ambience from "@/components/fenda/Ambience";
import Flight3D from "@/components/fenda3d/Flight3D";
import Trip3D from "@/components/fenda3d/Trip3D";
import { REALITY_SCRIPT } from "@/lib/realityScript";
import "./fenda.css";
import "./orbita.css";

const display = localFont({ src: "./fonts/bricolage-grotesque-latin.woff2", variable: "--font-display", weight: "200 800", display: "swap" });
const body = localFont({ src: "./fonts/atkinson-hyperlegible-next-latin.woff2", variable: "--font-body", weight: "200 800", display: "swap" });

export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className={`site ${display.variable} ${body.variable}`}>
      <script dangerouslySetInnerHTML={{ __html: REALITY_SCRIPT }} />
      {children}
      <Flight3D />
      <Trip3D />
      <Ambience />
    </div>
  );
}
