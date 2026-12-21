import type { FeaturedProject } from "@/config/profile";

/** Desenhos próprios dos projetos, sem dados reais de empresa. */
export default function ProjectArt({ id }: { id: FeaturedProject["id"] }) {
  return (
    <svg className="art project-art" viewBox="0 0 320 200" aria-hidden="true" focusable="false">
      {id === "bunker" && (
        <>
          <path className="f-rock" d="M40 130h240l-60 40H100z" />
          <path className="f-rock-d" d="M100 170h120l-60 22z" />
          <path className="f-grass" d="M30 120q130-28 260 0l-10 14q-120 16-240 0z" />
          <path className="f-wall" d="M92 122a68 54 0 0 1 136 0z" />
          <path className="f-wall-d" d="M160 68a68 54 0 0 1 68 54h-68z" />
          <circle className="f-roof" cx="160" cy="100" r="22" />
          <circle className="f-window" cx="160" cy="100" r="13" />
          <path className="s-line" d="M160 87v26M147 100h26" />
          <path className="f-tree" d="M52 118l16-46 16 46zM244 118l14-38 14 38z" />
        </>
      )}
      {id === "automacao" && (
        <>
          <rect className="f-wall" x="24" y="52" width="86" height="100" rx="6" />
          <path className="f-window" d="M36 68h62v10H36zM36 88h62v10H36zM36 108h40v10H36z" />
          <path className="s-ribbon" d="M112 102c34 0 34-54 74-54M112 102h74M112 102c34 0 34 54 74 54" />
          {[30, 84, 138].map((y) => (
            <g key={y}>
              <rect className="f-paper" x="190" y={y} width="62" height="40" rx="4" />
              <path className="s-line" d={`M192 ${y + 4}l29 20 29-20`} />
            </g>
          ))}
          <path className="f-ribbon" d="M262 96l44-16-18 40-8-16z" />
          <path className="f-glow" d="M280 104l26-24-26 8z" />
        </>
      )}
      {id === "planilha" && (
        <>
          <rect className="f-wall" x="40" y="28" width="240" height="148" rx="8" />
          <path className="f-wall-d" d="M40 36a8 8 0 0 1 8-8h224a8 8 0 0 1 8 8v20H40z" />
          <path className="s-line" d="M40 86h240M40 116h240M40 146h240M110 56v120M180 56v120" opacity="0.35" />
          <rect className="f-tree" x="56" y="128" width="28" height="40" />
          <rect className="f-window" x="126" y="106" width="28" height="62" />
          <rect className="f-grass" x="196" y="82" width="28" height="86" />
          <rect className="f-roof" x="240" y="64" width="24" height="104" />
          <path className="s-ribbon" d="M54 112l86-24 70-26 46-16" />
          <path className="f-glow" d="M262 36l6 12 13 2-10 9 3 13-12-7-12 7 3-13-10-9 13-2z" />
        </>
      )}
    </svg>
  );
}
