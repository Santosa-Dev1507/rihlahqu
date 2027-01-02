import { useEffect, useRef, useState } from 'react';
import { Volume2, CheckCircle2, RotateCcw, ArrowRight, Sparkles } from 'lucide-react';
import type { AssessmentSession, StudentProfile, VerseData } from '../types/quran';
import { getEveryAyahUrl } from '../services/audio';
import { recordMistake, recordStudyDay, saveLastPlayed, saveStopStars } from '../services/storage';
import { syncRihlahResult } from '../services/sheetSync';

interface RihlahGamePageProps {
  profile: StudentProfile;
  session: AssessmentSession;
  verses: Record<string, VerseData>;
  initialVerseKey: string | null;
  showLatin: boolean;
  showArti: boolean;
  onAddPoints: (pts: number) => void;
}

type Stage = 'select' | 'read' | 'level1' | 'level2' | 'level3' | 'level4' | 'level5' | 'recap';

const LEVEL_STEPS: Array<{ id: Stage; num: number; label: string }> = [
  { id: 'level1', num: 1, label: 'Potongan' },
  { id: 'level2', num: 2, label: 'Kata' },
  { id: 'level3', num: 3, label: 'Makna' },
  { id: 'level4', num: 4, label: 'Kosakata' },
  { id: 'level5', num: 5, label: 'Lengkapi' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface MikroItem {
  id: number;
  arab: string;
  translit: string;
}

interface MatchPair {
  id: number;
  arab: string;
  arti: string;
}

export function RihlahGamePage({
  profile,
  session,
  verses,
  initialVerseKey,
  showLatin: initialLatin,
  showArti: initialArti,
  onAddPoints,
}: RihlahGamePageProps) {
  const isPenilaian = session.mode === 'penilaian';
  const [showLatin, setShowLatin] = useState(isPenilaian ? false : initialLatin);
  const [showArti, setShowArti] = useState(isPenilaian ? false : initialArti);
  const [selectedKey, setSelectedKey] = useState<string>(
    initialVerseKey && verses[initialVerseKey] ? initialVerseKey : ''
  );
  const [stage, setStage] = useState<Stage>(
    initialVerseKey && verses[initialVerseKey] ? 'read' : 'select'
  );
  const [wrongCount, setWrongCount] = useState(0);
  const [sessionPoints, setSessionPoints] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // Level 1: Susun Potongan (Makro)
  const [l1Pool, setL1Pool] = useState<number[]>([]);
  const [l1Chosen, setL1Chosen] = useState<number[]>([]);

  // Level 2: Susun Kata (Mikro)
  const [l2All, setL2All] = useState<MikroItem[]>([]);
  const [l2Pool, setL2Pool] = useState<number[]>([]);
  const [l2Chosen, setL2Chosen] = useState<number[]>([]);

  // Level 3: Jodohkan Makna Ayat
  const [l3Pairs, setL3Pairs] = useState<MatchPair[]>([]);
  const [l3LeftOrder, setL3LeftOrder] = useState<number[]>([]);
  const [l3RightOrder, setL3RightOrder] = useState<number[]>([]);
  const [l3Matched, setL3Matched] = useState<number[]>([]);
  const [l3SelLeft, setL3SelLeft] = useState<number | null>(null);
  const [l3SelRight, setL3SelRight] = useState<number | null>(null);

  // Level 4: Jodohkan Kosakata (Mufrodat)
  const [l4Pairs, setL4Pairs] = useState<MatchPair[]>([]);
  const [l4LeftOrder, setL4LeftOrder] = useState<number[]>([]);
  const [l4RightOrder, setL4RightOrder] = useState<number[]>([]);
  const [l4Matched, setL4Matched] = useState<number[]>([]);
  const [l4SelLeft, setL4SelLeft] = useState<number | null>(null);
  const [l4SelRight, setL4SelRight] = useState<number | null>(null);

  // Level 5: Lengkapi Ayat
  const [l5BlankIdx, setL5BlankIdx] = useState(0);
  const [l5Filled, setL5Filled] = useState<Record<string, string>>({});
  const [l5Choices, setL5Choices] = useState<string[]>([]);

  const verse = selectedKey ? verses[selectedKey] : null;

  const awardPoints = (pts: number) => {
    setSessionPoints((prev) => prev + pts);
    onAddPoints(pts);
  };

  const [activeReadWordIdx, setActiveReadWordIdx] = useState<number | null>(null);
  const [isPlayingReadAudio, setIsPlayingReadAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
    }
    setActiveReadWordIdx(null);
    setIsPlayingReadAudio(false);
  };

  useEffect(() => {
    return () => stopAudio();
  }, []);

  const playAudio = (v: VerseData | null = verse, withHighlight = false) => {
    if (!v) return;
    if (isPlayingReadAudio) {
      stopAudio();
      return;
    }
    stopAudio();
    const words = v.makro.map((m) => m.arab).join(' ').trim().split(/\s+/).filter(Boolean);
    const audio = new Audio(getEveryAyahUrl('Husary_Muallim_128kbps', v.surah, v.ayah));
    audioRef.current = audio;
    setIsPlayingReadAudio(true);

    if (withHighlight && words.length > 0) {
      audio.ontimeupdate = () => {
        if (!audio.duration) return;
        const progress = audio.currentTime / audio.duration;
        const idx = Math.min(words.length - 1, Math.floor(progress * words.length));
        setActiveReadWordIdx(idx);
      };
    }

    audio.onended = () => stopAudio();
    audio.onerror = () => stopAudio();
    audio.play().catch(() => stopAudio());
  };

  const startVerse = (key: string) => {
    const v = verses[key];
    if (!v) return;
    setSelectedKey(key);
    setStage('read');
    setWrongCount(0);
    setSessionPoints(0);
    setFeedback(null);
    recordStudyDay(profile.name);
    saveLastPlayed(profile.name, key, v.nama);
  };

  const startLevel1 = (v: VerseData | null = verse) => {
    if (!v) return;
    setL1Pool(shuffle(v.makro.map((_, i) => i)));
    setL1Chosen([]);
    setFeedback(null);
    setStage('level1');
  };

  const startLevel2 = (v: VerseData | null = verse) => {
    if (!v) return;
    const items: MikroItem[] = [];
    let counter = 0;
    v.makro.forEach((m) => {
      m.mikro.forEach((word, idx) => {
        items.push({
          id: counter++,
          arab: word,
          translit: m.mikro_translit?.[idx] || '',
        });
      });
    });
    setL2All(items);
    setL2Pool(shuffle(items.map((x) => x.id)));
    setL2Chosen([]);
    setFeedback(null);
    setStage('level2');
  };

  const startLevel3 = (v: VerseData | null = verse) => {
    if (!v) return;
    const pairs = v.makro.map((m, idx) => ({ id: idx, arab: m.arab, arti: m.terjemahan }));
    setL3Pairs(pairs);
    setL3LeftOrder(shuffle(pairs.map((p) => p.id)));
    setL3RightOrder(shuffle(pairs.map((p) => p.id)));
    setL3Matched([]);
    setL3SelLeft(null);
    setL3SelRight(null);
    setFeedback(null);
    setStage('level3');
  };

  const startLevel4 = (v: VerseData | null = verse) => {
    if (!v) return;
    const sample = shuffle(v.mufrodat).slice(0, Math.min(6, v.mufrodat.length));
    const pairs = sample.map((m, idx) => ({ id: idx, arab: m.arab, arti: m.terjemahan }));
    setL4Pairs(pairs);
    setL4LeftOrder(shuffle(pairs.map((p) => p.id)));
    setL4RightOrder(shuffle(pairs.map((p) => p.id)));
    setL4Matched([]);
    setL4SelLeft(null);
    setL4SelRight(null);
    setFeedback(null);
    setStage('level4');
  };

  const prepareL5Choices = (v: VerseData, idx: number) => {
    const target = v.level3.kosongkan[idx];
    if (!target) return [];
    const distractors = v.level3.pengecoh[target] || ['عَلِيمٌ', 'حَكِيمٌ', 'بَصِيرٌ'];
    return shuffle([target, ...distractors]);
  };

  const startLevel5 = (v: VerseData | null = verse) => {
    if (!v) return;
    if (!v.level3 || v.level3.kosongkan.length === 0) {
      const stars = wrongCount === 0 ? 3 : wrongCount <= 3 ? 2 : 1;
      saveStopStars(profile.name, 'rihlah', selectedKey, stars);
      void syncRihlahResult(profile, session, {
        ayat: v.nama,
        semester: v.semester || 'Gasal',
        skor: sessionPoints,
        bintang: stars,
        salah: wrongCount,
      });
      setStage('recap');
      return;
    }
    setL5BlankIdx(0);
    setL5Filled({});
    setL5Choices(prepareL5Choices(v, 0));
    setFeedback(null);
    setStage('level5');
  };

  const handleL1Pick = (idx: number) => {
    if (!verse) return;
    const next = [...l1Chosen, idx];
    setL1Chosen(next);
    setL1Pool(l1Pool.filter((i) => i !== idx));
    setFeedback(null);

    if (next.length === verse.makro.length) {
      const ok = next.every((val, pos) => val === pos);
      if (ok) {
        awardPoints(100);
        setFeedback({ text: 'Alhamdulillah, urutan potongan tepat. Lanjut ke Level 2.', type: 'ok' });
        setTimeout(() => startLevel2(verse), 900);
      } else {
        setWrongCount((w) => w + 1);
        recordMistake(profile.name, verse.id);
        setFeedback({ text: 'Hampir tepat. Periksa lagi urutannya dari kanan ke kiri.', type: 'err' });
      }
    }
  };

  const handleL1Remove = (idx: number) => {
    setL1Chosen(l1Chosen.filter((i) => i !== idx));
    setL1Pool([...l1Pool, idx]);
    setFeedback(null);
  };

  const handleL2Pick = (id: number) => {
    if (!verse) return;
    const next = [...l2Chosen, id];
    setL2Chosen(next);
    setL2Pool(l2Pool.filter((i) => i !== id));
    setFeedback(null);

    if (next.length === l2All.length) {
      const ok = next.every((val, pos) => val === pos);
      if (ok) {
        awardPoints(120);
        setFeedback({ text: 'Bagus sekali. Susunan kata tepat, lanjut ke Level 3.', type: 'ok' });
        setTimeout(() => startLevel3(verse), 900);
      } else {
        setWrongCount((w) => w + 1);
        recordMistake(profile.name, verse.id);
        setFeedback({ text: 'Masih ada kata yang tertukar. Ketuk kata di atas untuk memperbaiki.', type: 'err' });
      }
    }
  };

  const handleL2Remove = (id: number) => {
    setL2Chosen(l2Chosen.filter((i) => i !== id));
    setL2Pool([...l2Pool, id]);
    setFeedback(null);
  };

  const checkMatch = (
    leftId: number,
    rightId: number,
    matched: number[],
    total: number,
    setMatched: (v: number[]) => void,
    setLeft: (v: number | null) => void,
    setRight: (v: number | null) => void,
    onComplete: () => void,
    rewardPts: number
  ) => {
    if (!verse) return;
    if (leftId === rightId) {
      const nextMatched = [...matched, leftId];
      setMatched(nextMatched);
      setLeft(null);
      setRight(null);
      setFeedback({ text: 'Pasangan cocok. Lanjutkan pasangan berikutnya.', type: 'ok' });
      if (nextMatched.length === total) {
        awardPoints(rewardPts);
        setTimeout(onComplete, 800);
      }
    } else {
      setWrongCount((w) => w + 1);
      recordMistake(profile.name, verse.id);
      setLeft(null);
      setRight(null);
      setFeedback({ text: 'Belum cocok. Coba bandingkan lagi kata Arab dan artinya.', type: 'err' });
    }
  };

  const handleL5Choice = (choice: string) => {
    if (!verse) return;
    const target = verse.level3.kosongkan[l5BlankIdx];
    if (choice === target) {
      const nextFilled = { ...l5Filled, [target]: choice };
      setL5Filled(nextFilled);
      const nextIdx = l5BlankIdx + 1;
      if (nextIdx >= verse.level3.kosongkan.length) {
        awardPoints(100);
        const stars = wrongCount === 0 ? 3 : wrongCount <= 3 ? 2 : 1;
        saveStopStars(profile.name, 'rihlah', selectedKey, stars);
        void syncRihlahResult(profile, session, {
          ayat: verse.nama,
          semester: verse.semester || 'Gasal',
          skor: sessionPoints + 100,
          bintang: stars,
          salah: wrongCount,
        });
        setFeedback({ text: 'Alhamdulillah, semua bagian ayat sudah lengkap.', type: 'ok' });
        setTimeout(() => setStage('recap'), 900);
      } else {
        setL5BlankIdx(nextIdx);
        setL5Choices(prepareL5Choices(verse, nextIdx));
        setFeedback({ text: 'Bagus. Lanjut isi bagian kosong berikutnya.', type: 'ok' });
      }
    } else {
      setWrongCount((w) => w + 1);
      recordMistake(profile.name, verse.id);
      setFeedback({ text: 'Kurang tepat. Perhatikan kalimat sebelum dan sesudahnya.', type: 'err' });
    }
  };

  const renderFeedback = () =>
    feedback ? (
      <p
        role="status"
        aria-live="polite"
        className={`mt-3 rounded-xl border px-3.5 py-2.5 text-sm font-semibold ${
          feedback.type === 'ok'
            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
            : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
        }`}
      >
        {feedback.text}
      </p>
    ) : null;

  const renderLevelStepper = () => {
    const activeIdx = LEVEL_STEPS.findIndex((s) => s.id === stage);
    if (activeIdx === -1) return null;
    return (
      <ol className="mb-4 grid grid-cols-5 gap-1.5" aria-label="Progres level">
        {LEVEL_STEPS.map((s, idx) => {
          const done = idx < activeIdx;
          const active = idx === activeIdx;
          return (
            <li
              key={s.id}
              aria-current={active ? 'step' : undefined}
              className={`rounded-lg border px-2 py-1.5 text-center text-xs font-bold transition ${
                active
                  ? 'border-amber-400 bg-amber-400 text-slate-950'
                  : done
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/10 bg-[#0a1628] text-slate-300'
              }`}
            >
              <div>L{s.num}</div>
              <div className="hidden text-xs font-semibold sm:block">{s.label}</div>
            </li>
          );
        })}
      </ol>
    );
  };

  if (stage === 'select' || !verse) {
    return (
      <div className="space-y-4 pb-28">
        <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5">
          <h2 className="text-xl font-extrabold text-amber-200">Susun Ayat · Kurikulum PAI SMP</h2>
          <p className="mt-1 text-sm text-slate-300">
            Pilih ayat untuk memulai sesi Baca Utuh dilanjutkan 5 level latihan interaktif.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {Object.values(verses).map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => startVerse(v.id)}
              className="interactive-card flex flex-col items-start rounded-2xl border border-white/10 bg-[#101e36] p-5 text-left hover:border-amber-400/60"
            >
              <span className="rounded-full bg-amber-500/20 px-3 py-0.5 text-sm font-bold text-amber-300">
                Kelas {v.kelas.join(', ')} · {v.semester || 'Gasal'}
              </span>
              <div className="mt-2.5 text-lg font-bold text-white">{v.nama}</div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-300">{v.kandungan}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (stage === 'read') {
    return (
      <div className="space-y-4 pb-28">
        <div className="rounded-2xl border border-amber-500/30 bg-[#101e36] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold uppercase tracking-wider text-amber-300">
              Baca Utuh · {verse.nama}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {!isPenilaian && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowLatin((v) => !v)}
                    aria-pressed={showLatin}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold ${
                      showLatin
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-[#0a1628] text-slate-300'
                    }`}
                  >
                    Latin
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowArti((v) => !v)}
                    aria-pressed={showArti}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold ${
                      showArti
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-[#0a1628] text-slate-300'
                    }`}
                  >
                    Arti
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => playAudio(verse, true)}
                className="interactive-card flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-500/20 px-4 py-2 text-sm font-bold text-amber-200 hover:bg-amber-500/30"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>{isPlayingReadAudio ? 'Hentikan' : 'Putar Tilawah'}</span>
              </button>
            </div>
          </div>

          <div className="font-arabic mt-4 rounded-xl bg-[#0a1628] p-5 text-right text-2xl leading-[2.4] text-white sm:text-3xl">
            {verse.makro
              .map((m) => m.arab)
              .join(' ')
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .map((w, idx) => (
                <span
                  key={idx}
                  className={`mx-1 inline-block rounded-lg px-1 transition-all duration-150 ${
                    activeReadWordIdx === idx
                      ? 'bg-gradient-to-t from-amber-500/35 to-amber-300/20 text-amber-200 ring-1 ring-amber-400/60'
                      : ''
                  }`}
                >
                  {w}
                </span>
              ))}
          </div>

          {showLatin && (
            <p className="mt-3 text-sm italic text-slate-300">
              {verse.makro.map((m) => m.transliterasi).join(' ')}
            </p>
          )}
          {showArti && (
            <p className="mt-3 rounded-xl bg-[#0a1628]/80 p-4 text-sm leading-relaxed text-slate-200">
              <strong>Artinya:</strong> {verse.makro.map((m) => m.terjemahan).join('. ')}
            </p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setStage('select')}
            className="interactive-card min-h-[48px] rounded-xl border border-white/15 px-5 py-3 text-sm font-bold text-slate-200 hover:bg-white/10"
          >
            ← Ganti Ayat
          </button>
          <button
            type="button"
            onClick={() => startLevel1(verse)}
            className="interactive-card flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-base font-extrabold text-slate-950 hover:bg-amber-300"
          >
            <span>Mulai Level 1</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'level1') {
    return (
      <div className="space-y-4 pb-28">
        <div className="rounded-2xl border border-amber-500/30 bg-[#101e36] p-5">
          {renderLevelStepper()}
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-amber-300">
              Level 1 · Susun Potongan ({verse.nama})
            </span>
            <button
              type="button"
              onClick={() => startLevel1(verse)}
              className="interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Acak Ulang</span>
            </button>
          </div>
          <p className="mt-1 text-sm text-slate-300">
            Ketuk potongan ayat di bawah untuk menyusunnya dari kanan ke kiri.
          </p>

          <div
            className="mt-4 flex min-h-[96px] flex-wrap justify-end gap-2.5 rounded-xl border border-dashed border-amber-500/40 bg-[#0a1628] p-4"
            dir="rtl"
          >
            {l1Chosen.length === 0 ? (
              <span className="m-auto text-sm text-slate-300" dir="ltr">
                Area susunan potongan ayat
              </span>
            ) : (
              l1Chosen.map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleL1Remove(idx)}
                  className="font-arabic interactive-card min-h-[48px] rounded-xl border border-amber-400/60 bg-amber-500/20 px-4 py-2 text-xl text-amber-100"
                >
                  {verse.makro[idx].arab}
                </button>
              ))
            )}
          </div>

          {renderFeedback()}

          <div className="mt-5 flex flex-wrap justify-center gap-2.5" dir="rtl">
            {l1Pool.map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleL1Pick(idx)}
                className="font-arabic interactive-card min-h-[48px] rounded-xl border border-white/15 bg-[#0a1628] px-4 py-2.5 text-xl text-white hover:border-amber-400/60"
              >
                {verse.makro[idx].arab}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'level2') {
    return (
      <div className="space-y-4 pb-28">
        <div className="rounded-2xl border border-amber-500/30 bg-[#101e36] p-5">
          {renderLevelStepper()}
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-amber-300">
              Level 2 · Susun Kata ({verse.nama})
            </span>
            <button
              type="button"
              onClick={() => startLevel2(verse)}
              className="interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Acak Ulang</span>
            </button>
          </div>
          <p className="mt-1 text-sm text-slate-300">
            Susun setiap kata di bawah menjadi bacaan ayat yang utuh.
          </p>

          <div
            className="mt-4 flex min-h-[96px] flex-wrap justify-end gap-2 rounded-xl border border-dashed border-amber-500/40 bg-[#0a1628] p-4"
            dir="rtl"
          >
            {l2Chosen.length === 0 ? (
              <span className="m-auto text-sm text-slate-300" dir="ltr">
                Ketuk kata di bawah untuk memulai
              </span>
            ) : (
              l2Chosen.map((id) => {
                const item = l2All[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleL2Remove(id)}
                    className="interactive-card min-h-[48px] rounded-xl border border-amber-400/60 bg-amber-500/20 px-3 py-1.5 text-center"
                  >
                    <div className="font-arabic text-xl text-amber-100">{item.arab}</div>
                    {showLatin && item.translit && (
                      <div className="text-xs italic text-amber-200/90" dir="ltr">
                        {item.translit}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {renderFeedback()}

          <div className="mt-5 flex flex-wrap justify-center gap-2" dir="rtl">
            {l2Pool.map((id) => {
              const item = l2All[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleL2Pick(id)}
                  className="interactive-card min-h-[48px] rounded-xl border border-white/15 bg-[#0a1628] px-3.5 py-2 text-center hover:border-amber-400/60"
                >
                  <div className="font-arabic text-xl text-white">{item.arab}</div>
                  {showLatin && item.translit && (
                    <div className="text-xs italic text-slate-300" dir="ltr">
                      {item.translit}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'level3') {
    return (
      <div className="space-y-4 pb-28">
        <div className="rounded-2xl border border-amber-500/30 bg-[#101e36] p-5">
          {renderLevelStepper()}
          <span className="text-sm font-bold text-amber-300">
            Level 3 · Jodohkan Makna Ayat ({verse.nama})
          </span>
          <p className="mt-1 text-sm text-slate-300">
            Pilih potongan Arab di kiri, lalu ketuk terjemahannya di kanan.
          </p>

          {renderFeedback()}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="space-y-2.5">
              {l3LeftOrder.map((id) => {
                const pair = l3Pairs[id];
                const isMatched = l3Matched.includes(id);
                const isSelected = l3SelLeft === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      setL3SelLeft(id);
                      if (l3SelRight !== null) {
                        checkMatch(
                          id,
                          l3SelRight,
                          l3Matched,
                          l3Pairs.length,
                          setL3Matched,
                          setL3SelLeft,
                          setL3SelRight,
                          () => startLevel4(verse),
                          120
                        );
                      }
                    }}
                    className={`font-arabic interactive-card min-h-[56px] w-full rounded-xl border p-3 text-right text-xl ${
                      isMatched
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 opacity-75'
                        : isSelected
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                        : 'border-white/15 bg-[#0a1628] text-white hover:border-amber-400/50'
                    }`}
                  >
                    {pair.arab}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {l3RightOrder.map((id) => {
                const pair = l3Pairs[id];
                const isMatched = l3Matched.includes(id);
                const isSelected = l3SelRight === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      setL3SelRight(id);
                      if (l3SelLeft !== null) {
                        checkMatch(
                          l3SelLeft,
                          id,
                          l3Matched,
                          l3Pairs.length,
                          setL3Matched,
                          setL3SelLeft,
                          setL3SelRight,
                          () => startLevel4(verse),
                          120
                        );
                      }
                    }}
                    className={`interactive-card min-h-[56px] w-full rounded-xl border p-3 text-left text-sm leading-relaxed ${
                      isMatched
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 opacity-75'
                        : isSelected
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                        : 'border-white/15 bg-[#0a1628] text-slate-200 hover:border-amber-400/50'
                    }`}
                  >
                    {pair.arti}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'level4') {
    return (
      <div className="space-y-4 pb-28">
        <div className="rounded-2xl border border-amber-500/30 bg-[#101e36] p-5">
          {renderLevelStepper()}
          <span className="text-sm font-bold text-amber-300">
            Level 4 · Jodohkan Kosakata ({verse.nama})
          </span>
          <p className="mt-1 text-sm text-slate-300">
            Pasangkan setiap kosakata Arab dengan artinya yang tepat.
          </p>

          {renderFeedback()}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="space-y-2.5">
              {l4LeftOrder.map((id) => {
                const pair = l4Pairs[id];
                const isMatched = l4Matched.includes(id);
                const isSelected = l4SelLeft === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      setL4SelLeft(id);
                      if (l4SelRight !== null) {
                        checkMatch(
                          id,
                          l4SelRight,
                          l4Matched,
                          l4Pairs.length,
                          setL4Matched,
                          setL4SelLeft,
                          setL4SelRight,
                          () => startLevel5(verse),
                          150
                        );
                      }
                    }}
                    className={`font-arabic interactive-card min-h-[52px] w-full rounded-xl border p-3 text-center text-xl ${
                      isMatched
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 opacity-75'
                        : isSelected
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                        : 'border-white/15 bg-[#0a1628] text-white hover:border-amber-400/50'
                    }`}
                  >
                    {pair.arab}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {l4RightOrder.map((id) => {
                const pair = l4Pairs[id];
                const isMatched = l4Matched.includes(id);
                const isSelected = l4SelRight === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      setL4SelRight(id);
                      if (l4SelLeft !== null) {
                        checkMatch(
                          l4SelLeft,
                          id,
                          l4Matched,
                          l4Pairs.length,
                          setL4Matched,
                          setL4SelLeft,
                          setL4SelRight,
                          () => startLevel5(verse),
                          150
                        );
                      }
                    }}
                    className={`interactive-card min-h-[52px] w-full rounded-xl border p-3 text-left text-sm ${
                      isMatched
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 opacity-75'
                        : isSelected
                        ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                        : 'border-white/15 bg-[#0a1628] text-slate-200 hover:border-amber-400/50'
                    }`}
                  >
                    {pair.arti}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'level5') {
    const activeTarget = verse.level3.kosongkan[l5BlankIdx];
    return (
      <div className="space-y-4 pb-28">
        <div className="rounded-2xl border border-amber-500/30 bg-[#101e36] p-5">
          {renderLevelStepper()}
          <span className="text-sm font-bold text-amber-300">
            Level 5 · Lengkapi Ayat ({verse.nama})
          </span>
          <p className="mt-1 text-sm text-slate-300">
            Pilih kata yang tepat untuk mengisi bagian kosong di dalam ayat.
          </p>

          <div
            className="font-arabic mt-4 rounded-xl bg-[#0a1628] p-5 text-right text-2xl leading-[2.4] text-white sm:text-3xl"
            dir="rtl"
          >
            {verse.makro.flatMap((m) => m.mikro).map((w, i) => {
              const isBlank = verse.level3.kosongkan.includes(w);
              if (!isBlank) return <span key={i}>{w} </span>;
              if (l5Filled[w]) {
                return (
                  <span
                    key={i}
                    className="mx-1 rounded-lg border-b-2 border-emerald-400 bg-emerald-500/15 px-2 text-emerald-300"
                  >
                    {l5Filled[w]}
                  </span>
                );
              }
              const isCurrent = w === activeTarget;
              return (
                <span
                  key={i}
                  className={`mx-1 inline-block rounded-lg border-b-2 px-3 text-lg ${
                    isCurrent
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-white/30 bg-white/5 text-slate-300'
                  }`}
                >
                  ...
                </span>
              );
            })}
          </div>

          {renderFeedback()}

          <div className="mt-5 grid gap-3 sm:grid-cols-2" dir="rtl">
            {l5Choices.map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => handleL5Choice(choice)}
                className="font-arabic interactive-card min-h-[56px] rounded-xl border border-amber-500/30 bg-[#0a1628] px-4 py-3 text-2xl text-white hover:border-amber-400 hover:bg-amber-500/15"
              >
                {choice}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-28">
      <div className="rounded-2xl border border-emerald-400/40 bg-[#101e36] p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" aria-hidden="true" />
        <h3 className="mt-3 text-2xl font-extrabold text-white">Alhamdulillah, 5 Level Selesai</h3>
        <p className="mt-1 text-sm text-slate-200">
          {verse.nama} · +{sessionPoints} poin · {wrongCount} kali mencoba ulang.
        </p>

        {verse.kandungan && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-[#0a1628] p-4 text-left">
            <div className="flex items-center gap-1.5 text-sm font-bold text-amber-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Kandungan Ayat
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">{verse.kandungan}</p>
          </div>
        )}

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => startVerse(verse.id)}
            className="interactive-card min-h-[48px] flex-1 rounded-xl border border-white/20 py-3 text-sm font-bold text-white hover:bg-white/10"
          >
            Ulangi Ayat Ini
          </button>
          <button
            type="button"
            onClick={() => setStage('select')}
            className="interactive-card min-h-[48px] flex-1 rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Pilih Ayat Lain
          </button>
        </div>
      </div>
    </div>
  );
}
