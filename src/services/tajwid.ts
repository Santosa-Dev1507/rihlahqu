export interface TajwidSegment {
  code?: string;
  text: string;
}

export interface TajwidLegendItem {
  cls: string;
  color: string;
  label: string;
}

export const TAJWID_LEGEND_ITEMS: TajwidLegendItem[] = [
  { cls: 'tq-n', color: '#7ea6ff', label: 'Mad 2 harakat' },
  { cls: 'tq-p', color: '#9ba8ff', label: 'Mad jaiz' },
  { cls: 'tq-o', color: '#6b9bff', label: 'Mad wajib' },
  { cls: 'tq-m', color: '#5c8dff', label: 'Mad lazim' },
  { cls: 'tq-q', color: '#ff7a6b', label: 'Qalqalah' },
  { cls: 'tq-g', color: '#ffab5e', label: 'Ghunnah' },
  { cls: 'tq-f', color: '#e08cff', label: 'Ikhfa' },
  { cls: 'tq-c', color: '#f486d9', label: 'Ikhfa syafawi' },
  { cls: 'tq-a', color: '#4ee6a8', label: 'Idgham bighunnah' },
  { cls: 'tq-u', color: '#7ee66e', label: 'Idgham bilaghunnah' },
  { cls: 'tq-w', color: '#a8e05f', label: 'Idgham mimi' },
  { cls: 'tq-i', color: '#62d4ff', label: 'Iqlab' },
  { cls: 'tq-h', color: '#94a3b8', label: 'Tidak dibaca / lebur' },
];

export function normArabic(s: string): string {
  return s
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/[\u0649\u0626]/g, '\u064A')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0629/g, '\u0647')
    .replace(/[^\u0621-\u064A]/g, '')
    .replace(/\u0621/g, '');
}

/**
 * Mengurai markup resmi quran-tajweed dari api.alquran.cloud
 * format: [kode[:nomor][teks] menjadi array kata berisi segmen berwarna.
 */
export function parseTajweedWords(rawText: string): TajwidSegment[][] {
  const out: TajwidSegment[][] = [[]];
  const re = /\[([a-z])(?::\d+)?\[([^\]]*)\]|([^\[]+)/g;
  let m: RegExpExecArray | null;

  while ((m = re.exec(rawText)) !== null) {
    const code = m[1];
    const chunk = m[3] || m[2] || '';
    chunk.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) {
        out.push([]);
      } else {
        out[out.length - 1].push({ code, text: part });
      }
    });
  }

  return out.filter((wordSegs) => normArabic(wordSegs.map((s) => s.text).join('')).length > 0);
}
