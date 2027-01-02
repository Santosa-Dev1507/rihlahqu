import { createTilawa, prepareMicrophone } from '@tilawa/core/web';
import type {
  LoadProgress,
  Microphone,
  PreparedMicrophone,
  Tilawa,
} from '@tilawa/core/web';
import type { CheckerEvent, ErrorClass, TilawaSession } from '@tilawa/core';
import type { TilawaEvalStatus } from '../types/quran';

export type { LoadProgress, Microphone, PreparedMicrophone, Tilawa, TilawaSession };
export type TilawaCheckerEvent = CheckerEvent;

let cachedTilawa: Tilawa | null = null;
let loadingPromise: Promise<Tilawa> | null = null;

export async function getTilawaInstance(
  onProgress?: (p: LoadProgress) => void
): Promise<Tilawa> {
  if (cachedTilawa) return cachedTilawa;
  if (loadingPromise) return loadingPromise;

  loadingPromise = createTilawa({
    telemetry: false,
    wasmPaths: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',
    onProgress,
  })
    .then((instance) => {
      cachedTilawa = instance;
      loadingPromise = null;
      return instance;
    })
    .catch((err) => {
      loadingPromise = null;
      throw err;
    });

  return loadingPromise;
}

export function prepareTilawaMic(): PreparedMicrophone {
  return prepareMicrophone();
}

const ERROR_LABELS: Record<ErrorClass, string> = {
  wrong_word: 'Kata berbeda dari ayat',
  omitted_word: 'Kata terlewat',
  added_word: 'Ada tambahan kata',
  skipped_passage: 'Bagian ayat terlewati',
  short_vowel: 'Harakat pendek kurang tepat',
  long_vowel: 'Bacaan panjang kurang tepat',
  vowel_length: 'Panjang harakat perlu diperiksa',
  consonant_h_ha: 'Makhraj Ha (هـ / ح)',
  consonant_ain_hamza: "Makhraj 'Ain / Hamzah (ع / ء)",
  consonant_sad_sin: 'Makhraj Shad / Sin (ص / س)',
  consonant_dad_dal: 'Makhraj Dhad / Dal (ض / د)',
  consonant_ta_ta: 'Makhraj Tha / Ta (ط / ت)',
  consonant_qaf_kaf: 'Makhraj Qaf / Kaf (ق / ك)',
  consonant_dhal_zay: 'Makhraj Dzal / Zay (ذ / ز)',
  consonant_tha_sin: 'Makhraj Tsa / Sin (ث / س)',
  consonant_zha_dhal: 'Makhraj Zha / Dzal (ظ / ذ)',
  consonant_kha_ha: 'Makhraj Kha / Ha (خ / ح)',
  consonant_shin_sin: 'Makhraj Syin / Sin (ش / س)',
  consonant_other: 'Makhraj huruf perlu diperiksa',
  missing_shadda: 'Tasydid / penekanan huruf terlewat',
  madd_natural: 'Panjang Mad perlu disesuaikan',
  tafkheem: 'Tebal/tipis huruf (Tafkhim)',
  ghunna: 'Dengung (Ghunnah) kurang jelas',
  qalqalah: 'Pantulan (Qalqalah) kurang jelas',
};

export function formatTilawaMistake(ev: CheckerEvent): string {
  const base = ERROR_LABELS[ev.errorClass] || 'Perlu diperiksa';
  if (ev.errorClass === 'madd_natural' && ev.madd) {
    return `${base} (${ev.madd.direction === 'short' ? 'kurang panjang' : 'terlalu panjang'})`;
  }
  return base;
}

export function deriveTilawaStatus(mistakes: CheckerEvent[]): TilawaEvalStatus {
  if (mistakes.length === 0) return 'Sesuai';
  const hasPronunciationOrSevere = mistakes.some(
    (m) =>
      m.errorClass !== 'wrong_word' &&
      m.errorClass !== 'omitted_word' &&
      m.errorClass !== 'added_word'
  );
  if (mistakes.length >= 4 || hasPronunciationOrSevere) {
    return 'Perlu bimbingan guru';
  }
  return 'Perlu diperiksa';
}
