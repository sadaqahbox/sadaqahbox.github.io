/**
 * Types and helpers for Quranic verses and Hadith on Sadaqah
 *
 * @module data/quotes
 */

import quotesData from "./quotes.json";

export interface Translation {
  en: string;
  [key: string]: string;
}

export interface Ayah {
  id: string;
  surah: string;
  verse: string;
  arabic: string;
  translation: Translation;
}

export interface Hadith {
  id: string;
  number: number;
  arabic: string;
  translation: Translation;
  source: string;
  note?: string;
}

export interface Quotes {
  ayahs: Ayah[];
  hadiths: Hadith[];
}

export type QuoteType = "ayah" | "hadith" | "any";

export interface QuoteResult {
  type: "ayah" | "hadith";
  data: Ayah | Hadith;
}

const quotes = quotesData as Quotes;

export function getTranslation(translation: Translation, lang: string = "en"): string {
  return translation[lang] || translation.en || "";
}

export function getRandomQuote(type: QuoteType = "any"): QuoteResult {
  const chooseAyah =
    type === "ayah" || (type === "any" && Math.random() < 0.5 && quotes.ayahs.length > 0);

  if (chooseAyah && quotes.ayahs.length > 0) {
    const idx = Math.floor(Math.random() * quotes.ayahs.length);
    return { type: "ayah", data: quotes.ayahs[idx]! };
  }

  const idx = Math.floor(Math.random() * quotes.hadiths.length);
  return { type: "hadith", data: quotes.hadiths[idx]! };
}
