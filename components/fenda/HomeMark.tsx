"use client";

import { useEffect } from "react";
import { rememberHome } from "@/lib/passagem";

/** Anota nesta aba que a pessoa já viu a página pessoal. */
export default function HomeMark() {
  useEffect(rememberHome, []);
  return null;
}
