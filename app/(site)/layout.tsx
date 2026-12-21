import localFont from "next/font/local";
import "./fenda.css";

const display = localFont({ src: "./fonts/bricolage-grotesque-latin.woff2", variable: "--font-display", weight: "200 800", display: "swap" });
const body = localFont({ src: "./fonts/atkinson-hyperlegible-next-latin.woff2", variable: "--font-body", weight: "200 800", display: "swap" });

export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`site ${display.variable} ${body.variable}`}>{children}</div>;
}
