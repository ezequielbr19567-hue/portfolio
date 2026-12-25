"use client";
import { useEffect, useRef, useState } from "react";
import type { Language } from "@/config/portfolio";
import { imageSet, smallImage } from "@/lib/smallImage";
import { safeMediaUrl, videoSource } from "@/lib/urls";

export { safeMediaUrl, videoSource } from "@/lib/urls";

/** O vídeo aparece por causa de um clique: começar já nele vale até onde o navegador proíbe tocar sozinho. */
const playNow = (video: HTMLVideoElement | null) => { video?.play().catch(() => { /* fica parado, com os controles */ }); };

export function VideoPlayer({url, title, language, poster, start = false}: {url: string; title: string; language: Language; /** Foto que fica na tela enquanto o vídeo carrega. */ poster?: string; /** Já aberto, para quem acabou de pedir o vídeo. */ start?: boolean}) {
  const [active, setActive] = useState(start);
  const [failed, setFailed] = useState(false);
  const source = videoSource(url);
  const pt = language === "pt";
  useEffect(() => { setActive(start); setFailed(false); }, [url, start]);
  if (!source.url) return <p>{pt ? "Vídeo indisponível" : "Video unavailable"}</p>;
  if (source.kind === "link") return <a className="mediaLink" href={source.url} target="_blank" rel="noopener noreferrer">{pt ? "Abrir vídeo ↗" : "Open video ↗"}</a>;
  const frame = source.kind === "embed" ? source.url : failed ? source.backup : undefined;
  return <div className="videoPlayer">
    {!active ? <button type="button" className="videoFacade" aria-label={`${pt ? "Ver o vídeo" : "Watch the video"}: ${title}`} onClick={() => setActive(true)}><span aria-hidden="true">▶</span><strong>{title}</strong></button>
      : !frame && failed ? <p role="status">{pt ? "Não foi possível carregar este vídeo." : "This video could not load."} <a href={source.url} target="_blank" rel="noopener noreferrer">{pt ? "Abrir original ↗" : "Open original ↗"}</a></p>
      : !frame ? <video ref={playNow} src={source.url} poster={poster ? smallImage(poster, 828) : undefined} controls playsInline aria-label={title} onError={() => setFailed(true)} />
      : <iframe src={frame} title={title} allow="fullscreen; encrypted-media; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
  </div>;
}
export function ImageViewer({src, alt, className, language, eager = false, sizes = "(max-width: 700px) 94vw, 420px"}: {src: string; alt: string; className: string; language: Language; eager?: boolean; sizes?: string}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [whole, setWhole] = useState(false);
  useEffect(() => {
    dialog.current?.close();
    setOpen(false);
    setFailed(false);
    setWhole(false);
  }, [src]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  const url = safeMediaUrl(src), pt = language === "pt";
  if (!url || failed) return <div className="mediaEmpty">{pt ? "Imagem indisponível" : "Image unavailable"}</div>;
  return <>
    <button type="button" className="imageTrigger" aria-label={`${pt ? "Ampliar" : "Enlarge"}: ${alt}`} onClick={() => { dialog.current?.showModal(); setOpen(true); }}>
      <img src={whole ? url : smallImage(url, 828)} srcSet={whole ? undefined : imageSet(url, [384, 640, 828, 1200])} sizes={sizes} alt={alt} className={className} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} decoding="async" onError={() => {
        // A versão menor falhou: tenta a original antes de desistir.
        if (!whole && smallImage(url, 828) !== url) return setWhole(true);
        dialog.current?.close(); setOpen(false); setFailed(true);
      }} />
      <span className="zoomHint" aria-hidden="true">↗</span>
    </button>
    <dialog ref={dialog} className="imageDialog" aria-label={alt} onClose={() => setOpen(false)} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <button autoFocus type="button" className="dialogClose" onClick={() => dialog.current?.close()}>{pt ? "Fechar" : "Close"} ×</button>
      {open && <img src={url} alt={alt} />}
      <p>{alt}</p>
    </dialog>
  </>;
}
