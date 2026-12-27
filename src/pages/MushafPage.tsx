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

export function MushafPage({ showArti }: MushafPageProps) {
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [surah, setSurah] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(7);
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loading, setLoading] = useState(false);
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
  }, []);

  const loadRange = async () => {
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
        const merged: AyahItem[] = uList.map((u: { numberInSurah: number; text: string }, idx: number) => {
          let arab = u.text.trim();
          if (surah !== 1 && u.numberInSurah === 1) {
            arab = arab.replace(/^بِسْمِ\s+ٱ?للَّهِ\s+ٱ?لرَّحْمَٰنِ\s+ٱ?لرَّحِيمِ\s*/u, '');
          }
          return {
            numberInSurah: u.numberInSurah,
            arab,
            indo: iList[idx]?.text || '',
          };
        });
        setAyahs(merged);
      }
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
        <h2 className="text-xl font-extrabold text-amber-200">Mushaf Digital &amp; Warna Tajwid</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <select
            value={surah}
            onChange={(e) => setSurah(Number(e.target.value))}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-white sm:col-span-2"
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
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              value={fromAyah}
              onChange={(e) => setFromAyah(Number(e.target.value) || 1)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-white"
              placeholder="Dari"
            />
            <input
              type="number"
              min={1}
              value={toAyah}
              onChange={(e) => setToAyah(Number(e.target.value) || 1)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-white"
              placeholder="Sampai"
            />
          </div>
          <button
            type="button"
            onClick={loadRange}
            disabled={loading}
            className="interactive-card flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Tampilkan'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <select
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
          <button
            type="button"
            onClick={() => setTajwidOn((v) => !v)}
            className={`interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold ${
              tajwidOn
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-[#0a1628] text-slate-400'
            }`}
          >
            <Palette className="h-4 w-4" /> Warna Tajwid: {tajwidOn ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {ayahs.map((item) => (
          <div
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
                className={`interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold ${
                  playingAyah === item.numberInSurah
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-amber-200 hover:bg-white/20'
                }`}
              >
                <Volume2 className="h-4 w-4" />
                {playingAyah === item.numberInSurah ? 'Memutar...' : 'Dengar'}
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
          </div>
        ))}
      </div>
    </div>
  );
}
