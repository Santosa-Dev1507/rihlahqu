import { useEffect, useRef, useState } from 'react';
import { Volume2, Palette, Loader2 } from 'lucide-react';
import type { QariId } from '../types/quran';
import { QARI_OPTIONS, getEveryAyahUrl } from '../services/audio';

interface SurahMeta {
  number: number;
  englishName: string;
  name: string;
  numberOfAyahs: number;
}

interface AyahItem {
  numberInSurah: number;
  arab: string;
  indo: string;
}

interface MushafPageProps {
  showArti: boolean;
}

function getAutoTajwidClass(word: string): string {
  const syamsiyah = 'تثدذرزسشصضطظلن';
  const qamariyah = 'ابجحخعغفقكموهيءأإآ';
  const clean = word.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
  if (/[\u06D6-\u06DC]/.test(word)) return 'tw-waqaf';
  if (/الله/.test(clean)) return 'tw-jalalah';
  const m = clean.match(/(?:^|[وبفكل])(?:ا|ٱ)ل(.)/);
  if (m) {
    if (syamsiyah.includes(m[1])) return 'tw-syamsiyah';
    if (qamariyah.includes(m[1])) return 'tw-qamariyah';
  }
  return '';
}

const TAJWID_LEGEND = [
  { cls: 'tw-qamariyah', label: 'Al Qamariyah' },
  { cls: 'tw-syamsiyah', label: 'Al Syamsiyah' },
  { cls: 'tw-jalalah', label: 'Lafdzul Jalalah' },
  { cls: 'tw-waqaf', label: 'Tanda Waqaf' },
];

export function MushafPage({ showArti }: MushafPageProps) {
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [surah, setSurah] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(7);
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [qari, setQari] = useState<QariId>('Husary_Muallim_128kbps');
  const [tajwidOn, setTajwidOn] = useState(true);
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch('https://api.alquran.cloud/v1/surah')
      .then((r) => r.json())
      .then((j) => {
        if (j?.data) setSurahs(j.data);
      })
      .catch(() => {});
    return () => {
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  const loadRange = async () => {
    if (toAyah < fromAyah) {
      setErrorMsg('Nomor Sampai Ayat harus sama atau lebih besar dari Dari Ayat.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const limit = Math.max(1, Math.min(15, toAyah - fromAyah + 1));
      const offset = Math.max(0, fromAyah - 1);
      const res = await fetch(
        `https://api.alquran.cloud/v1/surah/${surah}/editions/quran-uthmani,id.indonesian?offset=${offset}&limit=${limit}`
      );
      const json = await res.json();
      if (json?.code === 200 && Array.isArray(json.data)) {
        const uList = json.data[0].ayahs || [];
        const iList = json.data[1].ayahs || [];
        const merged: AyahItem[] = uList.map(
          (u: { numberInSurah: number; text: string }, idx: number) => {
            let arab = u.text.trim();
            if (surah !== 1 && u.numberInSurah === 1) {
              arab = arab.replace(/^بِسْمِ\s+ٱ?للَّهِ\s+ٱ?لرَّحْمَٰنِ\s+ٱ?لرَّحِيمِ\s*/u, '');
            }
            return {
              numberInSurah: u.numberInSurah,
              arab,
              indo: iList[idx]?.text || '',
            };
          }
        );
        setAyahs(merged);
      } else {
        setErrorMsg('Ayat tidak ditemukan. Periksa kembali pilihan surah dan nomor ayat.');
      }
    } catch {
      setErrorMsg('Gagal memuat ayat. Pastikan koneksi internet aktif lalu coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRange();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playAyahAudio = (ayahNum: number) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(getEveryAyahUrl(qari, surah, ayahNum));
    audioRef.current = audio;
    setPlayingAyah(ayahNum);
    audio.onended = () => setPlayingAyah(null);
    audio.onerror = () => setPlayingAyah(null);
    audio.play().catch(() => setPlayingAyah(null));
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5">
        <h2 className="text-xl font-extrabold text-amber-200">Mushaf &amp; Warna Tajwid</h2>
        <p className="mt-1 text-sm text-slate-300">
          Pilih surah dan rentang ayat (maksimal 15 ayat sekali tampil) untuk dibaca dan didengarkan.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="mushaf-surah" className="mb-1 block text-xs font-semibold text-slate-300">
              Surah
            </label>
            <select
              id="mushaf-surah"
              value={surah}
              onChange={(e) => setSurah(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-white"
            >
              {surahs.length === 0 ? (
                <option value={1}>1. Al-Fatihah</option>
              ) : (
                surahs.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.englishName} ({s.numberOfAyahs} ayat)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="mushaf-from" className="mb-1 block text-xs font-semibold text-slate-300">
                Dari Ayat
              </label>
              <input
                id="mushaf-from"
                type="number"
                min={1}
                value={fromAyah}
                onChange={(e) => setFromAyah(Number(e.target.value) || 1)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="mushaf-to" className="mb-1 block text-xs font-semibold text-slate-300">
                Sampai
              </label>
              <input
                id="mushaf-to"
                type="number"
                min={1}
                value={toAyah}
                onChange={(e) => setToAyah(Number(e.target.value) || 1)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={loadRange}
              disabled={loading}
              className="interactive-card flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Tampilkan'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="mt-3 text-sm font-medium text-rose-400">
            {errorMsg}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-end gap-2.5">
          <div>
            <label htmlFor="mushaf-qari" className="mb-1 block text-xs font-semibold text-slate-300">
              Qari Audio
            </label>
            <select
              id="mushaf-qari"
              value={qari}
              onChange={(e) => setQari(e.target.value as QariId)}
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-amber-200"
            >
              {QARI_OPTIONS.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setTajwidOn((v) => !v)}
            aria-pressed={tajwidOn}
            className={`interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold ${
              tajwidOn
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-[#0a1628] text-slate-300'
            }`}
          >
            <Palette className="h-4 w-4" aria-hidden="true" />
            <span>Warna Tajwid: {tajwidOn ? 'Aktif' : 'Mati'}</span>
          </button>
        </div>

        {tajwidOn && (
          <div
            className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3"
            aria-label="Keterangan warna tajwid"
          >
            {TAJWID_LEGEND.map((item) => (
              <span
                key={item.cls}
                className={`${item.cls} rounded-md bg-[#0a1628] px-2.5 py-1 text-xs font-semibold`}
              >
                {item.label}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        {ayahs.map((item) => (
          <article
            key={item.numberInSurah}
            className="rounded-2xl border border-white/10 bg-[#101e36] p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-full bg-amber-500/20 px-3 py-1 text-sm font-bold text-amber-300">
                Ayat {item.numberInSurah}
              </span>
              <button
                type="button"
                onClick={() => playAyahAudio(item.numberInSurah)}
                aria-label={`Putar tilawah ayat ${item.numberInSurah}`}
                className={`interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold ${
                  playingAyah === item.numberInSurah
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-amber-200 hover:bg-white/20'
                }`}
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>{playingAyah === item.numberInSurah ? 'Memutar...' : 'Putar Tilawah'}</span>
              </button>
            </div>

            <div className="font-arabic text-right text-2xl leading-[2.4] text-white sm:text-3xl">
              {item.arab.split(/\s+/).map((w, idx) => (
                <span key={idx} className={tajwidOn ? getAutoTajwidClass(w) : ''}>
                  {w}{' '}
                </span>
              ))}
            </div>

            {showArti && item.indo && (
              <p className="mt-3 border-t border-white/10 pt-3 text-sm leading-relaxed text-slate-200">
                {item.indo}
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
