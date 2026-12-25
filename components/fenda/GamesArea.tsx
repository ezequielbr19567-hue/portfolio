"use client";

import { useLayoutEffect } from "react";
import { enterGames } from "@/lib/realityClient";

/** Marca a página como área de jogos, também para quem chega sem recarregar. */
export default function GamesArea() {
  useLayoutEffect(enterGames, []);
  return null;
}
