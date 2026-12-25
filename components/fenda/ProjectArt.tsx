import type { FeaturedProject } from "@/config/profile";

/** Desenhos próprios dos projetos, sem dados reais de empresa. */
export default function ProjectArt({ id }: { id: FeaturedProject["id"] }) {
  return (
    <svg className="art project-art" viewBox="0 0 320 200" aria-hidden="true" focusable="false">
      {id === "automacao" && (
        <>
          <rect className="f-wall" x="24" y="52" width="86" height="100" rx="6" />
          <path className="f-window" d="M36 68h62v10H36zM36 88h62v10H36zM36 108h40v10H36z" />
          <path className="s-ribbon" d="M112 102c34 0 34-54 74-54M112 102h74M112 102c34 0 34 54 74 54" />
          {[30, 84, 138].map((y) => (
            <g key={y}>
              <rect className="f-paper" x="190" y={y} width="62" height="40" rx="4" />
              <path className="s-line" d={`M200 ${y + 14}h42M200 ${y + 26}h26`} />
            </g>
          ))}
          <path className="s-ribbon" d="M268 104l10 10 22-26" />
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
      {id === "dados" && (
        <>
          {/* o jogo com a moeda do jogador */}
          <rect className="f-wall" x="18" y="44" width="108" height="112" rx="8" />
          <path className="f-wall-d" d="M18 52a8 8 0 0 1 8-8h92a8 8 0 0 1 8 8v14H18z" />
          <circle className="f-glow" cx="52" cy="112" r="20" />
          <path className="f-roof" d="M52 100l12 12-12 12-12-12z" />
          <path className="s-line" d="M84 100h30M84 114h22M84 128h26" />
          {/* três tentativas até gravar */}
          <path className="s-ribbon" d="M130 108h62" />
          <path className="f-paper-d" d="M146 97l11 11-11 11-11-11z" />
          <path className="f-paper-d" d="M172 97l11 11-11 11-11-11z" />
          <path className="f-ribbon" d="M196 93l15 15-15 15-15-15z" />
          {/* onde fica guardado, mesmo com o jogo fechado */}
          <path className="f-rock" d="M216 58v98c0 11 19 20 43 20s43-9 43-20V58z" />
          <path className="f-rock-d" d="M259 78c24 0 43-9 43-20v98c0 11-19 20-43 20z" />
          <ellipse className="f-grass" cx="259" cy="58" rx="43" ry="17" />
          <path className="s-line" d="M216 92c0 11 19 20 43 20s43-9 43-20M216 125c0 11 19 20 43 20s43-9 43-20" />
          <path className="s-ribbon" d="M242 57l12 9 22-17" />
        </>
      )}
    </svg>
  );
}
