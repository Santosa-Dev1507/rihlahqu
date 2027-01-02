import { normArabic } from './tajwid';

/**
 * Menghitung kemiripan dua kata Arab (0..1) berbasis jarak Levenshtein.
 * Diadaptasi dari logika pencocokan suara di tartel.html.
 */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (Math.min(a.length, b.length) < 3) return 0;
  const p: number[] = [];
  for (let j = 0; j <= b.length; j++) p[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let d = p[0];
    p[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = p[j];
      p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1));
      d = t;
    }
  }
  return 1 - p[b.length] / Math.max(a.length, b.length);
}

/**
 * Memecah teks Arab ayat menjadi token kata yang sudah dinormalisasi
 * untuk pencocokan dengan hasil pengenalan suara browser.
 */
export function tokenizeForMatching(rawText: string): string[] {
  return rawText
    .trim()
    .split(/\s+/)
    .map(normArabic)
    .filter(Boolean);
}

/**
 * Mencocokkan deretan kata yang terdengar (said) mulai dari posisi (startPos)
 * terhadap array kata target (targetWords), termasuk kasus 2 kata tergabung/terpisah.
 */
export function alignSpokenWords(
  said: string[],
  targetWords: string[],
  startPos: number,
  threshold: number,
  onMismatch?: (targetIndex: number, heardWord: string) => void
): number {
  let i = startPos;
  for (let k = 0; k < said.length && i < targetWords.length; k++) {
    while (i < targetWords.length && !targetWords[i]) i++;
    if (i >= targetWords.length) break;
    const w = said[k];
    if (similarity(w, targetWords[i]) >= threshold) {
      i++;
    } else if (k + 1 < said.length && similarity(w + said[k + 1], targetWords[i]) >= threshold) {
      i++;
      k++;
    } else if (i + 1 < targetWords.length && targetWords[i + 1] && similarity(w, targetWords[i] + targetWords[i + 1]) >= threshold) {
      i += 2;
    } else if (onMismatch) {
      onMismatch(i, w);
    }
  }
  while (i < targetWords.length && !targetWords[i]) i++;
  return i;
}

export interface BrowserSpeechResultItem {
  transcript: string;
}

export interface BrowserSpeechResult {
  length: number;
  [index: number]: BrowserSpeechResultItem;
}

export interface BrowserSpeechEvent {
  results: ArrayLike<BrowserSpeechResult>;
}

export interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: BrowserSpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}
