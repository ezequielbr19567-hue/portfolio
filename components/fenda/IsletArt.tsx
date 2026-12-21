/** Ilhota para itens sem imagem nem vídeo. */
export default function IsletArt() {
  return (
    <svg className="art islet-art" viewBox="0 0 160 100" aria-hidden="true" focusable="false">
      <path className="f-rock" d="M34 52h92l-34 34H62z" />
      <path className="f-rock-d" d="M68 70h30L84 92z" />
      <path className="f-grass" d="M26 46q54-18 108 0l-6 10q-48 10-96 0z" />
      <path className="f-tree" d="M50 46l10-28 10 28z" />
      <path className="f-wall" d="M84 26h28v22H84z" />
      <path className="f-roof" d="M80 28l18-14 18 14z" />
      <path className="f-window" d="M92 34h12v14H92z" />
    </svg>
  );
}
