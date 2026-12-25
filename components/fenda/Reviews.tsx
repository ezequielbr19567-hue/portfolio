"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Language } from "@/config/portfolio";
import { emit, EVENTS } from "@/lib/events";
import { RiscoShard } from "./RiscoEdge";
import type { PortfolioReview, ReviewIdentityType } from "@/lib/reviews";
import { safeMediaUrl } from "@/lib/urls";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const EMPTY = { displayName: "", identityType: "roblox" as ReviewIdentityType, rating: 0, title: "", description: "", website: "" };

const LABELS = {
  pt: {
    heading: "Avaliações", average: "média de avaliações", count: "avaliações aprovadas", policy: "Média das avaliações publicadas após moderação. Nomes informados pelos autores, sem verificação de identidade.",
    leave: "Deixar uma avaliação", worked: "Já trabalhamos juntos?", invite: "Conte sua experiência.", rules: "Conte o que foi entregue, como foi a comunicação e o que poderia melhorar. Nome e texto ficam públicos após moderação; não inclua dados privados.",
    identity: "Como seu nome deve aparecer?", roblox: "Nick do Roblox", discord: "Nick do Discord", custom: "Nome personalizado", name: "Nick / nome", stars: "Estrelas",
    title: "Título do projeto", titleHint: "Título do projeto ou comissão", description: "Descrição", descriptionHint: "Como foi sua experiência e em que eu trabalhei?",
    image: "Imagem do projeto (opcional)", imageHint: "Escolha um arquivo JPG, PNG, WEBP ou GIF de até 3 MB.", send: "Enviar para aprovação", sending: "Enviando...",
    success: "Obrigado! Sua avaliação foi enviada e está aguardando aprovação.", error: "Não foi possível enviar. Escolha uma nota e confira os campos obrigatórios e a imagem.",
    unavailable: "Avaliações indisponíveis no momento. Tente novamente mais tarde.", loading: "Carregando avaliações…",
  },
  en: {
    heading: "Reviews", average: "average rating", count: "approved reviews", policy: "Average of reviews published after moderation. Names are provided by the authors and are not identity-verified.",
    leave: "Leave a review", worked: "Have we worked together?", invite: "Share your experience.", rules: "Describe the delivery, communication and what could improve. Your name and text become public after moderation; do not include private details.",
    identity: "How should your name appear?", roblox: "Roblox username", discord: "Discord username", custom: "Custom name", name: "Username / name", stars: "Rating",
    title: "Project title", titleHint: "Project or commission title", description: "Description", descriptionHint: "What was your experience and what did I work on?",
    image: "Project image (optional)", imageHint: "Choose a JPG, PNG, WEBP or GIF file up to 3 MB.", send: "Send for approval", sending: "Sending...",
    success: "Thanks! Your review was sent and is waiting for approval.", error: "Could not send the review. Choose a rating and check the required fields and image file.",
    unavailable: "Reviews are currently unavailable. Please try again later.", loading: "Loading reviews…",
  },
};

function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" role="img" aria-label={`${rating.toFixed(1)} / 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} aria-hidden="true" className={star <= Math.round(rating) ? "filled" : ""}>★</span>
      ))}
    </span>
  );
}

export default function Reviews({ language }: { language: Language }) {
  const labels = LABELS[language];
  const [available, setAvailable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [reviews, setReviews] = useState<PortfolioReview[]>([]);
  const [average, setAverage] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [image, setImage] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<"success" | "error" | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const set = (values: Partial<typeof EMPTY>) => setForm((current) => ({ ...current, ...values }));

  useEffect(() => {
    fetch("/api/reviews", { signal: AbortSignal.timeout(8000) })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("reviews"))))
      .then((body) => {
        setAvailable(body?.configured === true);
        setReviews(Array.isArray(body?.reviews) ? body.reviews : []);
        setAverage(typeof body?.average === "number" ? body.average : null);
        setCount(typeof body?.count === "number" ? body.count : 0);
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    if (form.rating < 1) {
      setMessage("error");
      return;
    }
    setSending(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.set("displayName", form.displayName);
      body.set("identityType", form.identityType);
      body.set("rating", String(form.rating));
      body.set("title", form.title);
      body.set("description", form.description);
      body.set("website", form.website);
      if (image) body.set("image", image);
      const response = await fetch("/api/reviews", { method: "POST", body, signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error("submit failed");
      setForm(EMPTY);
      setImage(null);
      if (fileInput.current) fileInput.current.value = "";
      setMessage("success");
      emit(EVENTS.risada);
    } catch {
      setMessage("error");
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="avaliacoes" className="section section-wide">
      {/* Sem nenhuma publicada, a seção convida em vez de anunciar uma lista vazia. */}
      <h2>{reviews.length > 0 ? labels.heading : labels.worked}</h2>
      {count > 0 && average !== null && (
        <div className="reviewScore">
          <span>{labels.average}</span>
          <strong>{average.toFixed(1)}</strong>
          <Stars rating={average} />
          <span>{count} {labels.count}</span>
          <p>{labels.policy}</p>
        </div>
      )}

      {reviews.length > 0 && (
        <ul className="reviews">
          {reviews.map((review) => (
            <li className="review" key={review.id}>
              {review.image_url && <img src={safeMediaUrl(review.image_url) || undefined} alt={review.title} loading="lazy" decoding="async" />}
              <Stars rating={review.rating} />
              <h3>{review.title}</h3>
              <p>{review.description}</p>
              <p className="review-author">
                {review.display_name} ({review.identity_type === "roblox" ? "Roblox" : review.identity_type === "discord" ? "Discord" : labels.custom}),{" "}
                <time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString(language === "pt" ? "pt-BR" : "en-US", { month: "short", year: "numeric" })}</time>
              </p>
            </li>
          ))}
        </ul>
      )}

      <details className="reviewDisclosure">
        <summary>
          <span>
            {labels.leave}
            <small>{labels.invite}</small>
          </span>
          <span aria-hidden="true">+</span>
        </summary>
        <form className="reviewForm" aria-busy={sending} onSubmit={submit}>
          <p>{labels.rules}</p>
          <fieldset className="reviewFields" disabled={!available || sending}>
            <div className="reviewRow">
              <label>
                {labels.identity}
                <select value={form.identityType} onChange={(e) => set({ identityType: e.target.value as ReviewIdentityType })}>
                  <option value="roblox">{labels.roblox}</option>
                  <option value="discord">{labels.discord}</option>
                  <option value="name">{labels.custom}</option>
                </select>
              </label>
              <label>
                {labels.name}
                <input required maxLength={50} value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} />
              </label>
            </div>
            <fieldset className="starPicker">
              <legend>{labels.stars}</legend>
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} type="button" className={star <= form.rating ? "active" : ""} onClick={() => set({ rating: star })} aria-label={`${star}/5`} aria-pressed={star === form.rating}>★</button>
              ))}
            </fieldset>
            <label>
              {labels.title}
              <input required maxLength={90} placeholder={labels.titleHint} value={form.title} onChange={(e) => set({ title: e.target.value })} />
            </label>
            <label>
              {labels.description}
              <textarea required maxLength={900} rows={4} placeholder={labels.descriptionHint} value={form.description} onChange={(e) => set({ description: e.target.value })} />
            </label>
            <label>
              {labels.image}
              <input
                ref={fileInput}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file && (file.size > 3 * 1024 * 1024 || !IMAGE_TYPES.includes(file.type))) {
                    e.target.value = "";
                    setImage(null);
                    setMessage("error");
                    return;
                  }
                  setMessage(null);
                  setImage(file);
                }}
              />
              <small>{image ? image.name : labels.imageHint}</small>
            </label>
            <label className="honeypot" aria-hidden="true">
              Website
              <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set({ website: e.target.value })} />
            </label>
            <button className="btn btn-primary reviewSubmit" type="submit" disabled={sending}>
              {sending ? labels.sending : labels.send}
            </button>
          </fieldset>
          {!available && <p role="status">{loaded ? labels.unavailable : labels.loading}</p>}
          {message === "success" && <div role="status" className="reviewNotice success"><RiscoShard />{labels.success}</div>}
          {message === "error" && <div role="alert" className="reviewNotice error">{labels.error}</div>}
        </form>
      </details>
    </section>
  );
}
