"use client";

import { useEffect } from "react";
import { watchClock } from "@/lib/realityClient";
import { listenForSounds } from "@/lib/soundClient";

/** O que muda sozinho em todas as páginas: a realidade, pela hora, e o som, a partir do primeiro gesto. */
export default function Ambience() {
  useEffect(watchClock, []);
  useEffect(listenForSounds, []);
  return null;
}
