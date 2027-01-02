import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Map,
} from 'lucide-react';
import type { AssessmentSession, StudentProfile, TajwidData } from '../types/quran';
import { recordStudyDay, saveStopStars } from '../services/storage';
import { syncTajwidResult } from '../services/sheetSync';

interface DetektifTajwidGameProps {
  profile: StudentProfile;
  session: AssessmentSession;
  tajwidMap: Record<string, TajwidData>;
  initialTopicKey: string | null;
  onAddPoints: (pts: number) => void;
  onBackToMap: () => void;
  onStarsUpdated: () => void;
}

export function DetektifTajwidGame({
  profile,
  session,
  tajwidMap,
  initialTopicKey,
  onAddPoints,
  onBackToMap,
  onStarsUpdated,
}: DetektifTajwidGameProps) {
  const topicEntries = useMemo(() => Object.entries(tajwidMap), [tajwidMap]);
  const [selectedKey, setSelectedKey] = useState<string>(
    initialTopicKey && tajwidMap[initialTopicKey] ? initialTopicKey : ''
  );
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const topic = selectedKey ? tajwidMap[selectedKey] : null;
  const currentQ = topic ? topic.soal[qIndex] : null;

  const startTopic = (key: string) => {
    setSelectedKey(key);
    setQIndex(0);
    setPicked(null);
    setCorrectCount(0);
    setFinished(false);
  };

  const handlePick = (choice: string) => {
    if (!currentQ || picked !== null) return;
    setPicked(choice);
    if (choice === currentQ.jawaban) {
      setCorrectCount((c) => c + 1);
      onAddPoints(15);
    }
  };

  const handleNext = () => {
    if (!topic) return;
    if (qIndex + 1 < topic.soal.length) {
      setQIndex((i) => i + 1);
      setPicked(null);
    } else {
      const ratio = topic.soal.length > 0 ? correctCount / topic.soal.length : 0;
      const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
      saveStopStars(profile.name, 'tajwid', selectedKey, stars);
      recordStudyDay(profile.name);
      void syncTajwidResult(profile, session, {
        topik: topic.topik,
        semester: topic.semester || 'Gasal',
        benar: correctCount,
        totalSoal: topic.soal.length,
        skor: correctCount * 15,
        bintang: stars,
      });
      onStarsUpdated();
      setFinished(true);
    }
  };

  if (!topic) {
    return (
      <div className="space-y-4">
        <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
          <div className="flex items-center gap-2 text-[#4EE6A8]">
            <Search className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-xl font-extrabold text-white">Detektif Tajwid</h2>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#B8C2D6]">
            Pilih kasus tajwid di bawah ini, amati potongan ayat Arabnya, lalu temukan hukum bacaan yang tepat.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {topicEntries.map(([key, data]) => (
            <button
              key={key}
              type="button"
              onClick={() => startTopic(key)}
              className="interactive-card flex flex-col items-start rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 text-left hover:border-[#4EE6A8]/70"
            >
              <span className="rounded-full bg-[#4EE6A8]/15 px-2.5 py-0.5 text-xs font-bold text-[#4EE6A8]">
                {data.kelas.startsWith('Kelas') ? data.kelas : `Kelas ${data.kelas} ${data.semester || 'Gasal'}`} · {data.soal.length} soal
              </span>
              <div className="mt-2.5 text-base font-extrabold text-white">{data.topik}</div>
              <p className="mt-1 text-sm text-[#B8C2D6]">{data.deskripsi_singkat}</p>
              <span className="mt-3 text-sm font-bold text-[#FFC928]">Mulai Selidiki →</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (finished) {
    const ratio = topic.soal.length > 0 ? correctCount / topic.soal.length : 0;
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
    const xpEarned = correctCount * 15;
    return (
      <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-6 text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-[#4EE6A8]">
          Kasus Selesai
        </div>
        <h2 className="mt-1 text-2xl font-extrabold text-white">{topic.topik}</h2>

        <div className="mt-4 flex items-center justify-center gap-2" aria-label={`Meraih ${stars} dari 3 bintang`}>
          {[1, 2, 3].map((s) => (
            <Star
              key={s}
              className={`h-10 w-10 ${
                s <= stars ? 'fill-[#FFC928] text-[#FFC928]' : 'text-[#2A3550]'
              }`}
              aria-hidden="true"
            />
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-[14px] border border-[#2A3550] bg-[#0B1528] p-4">
            <div className="text-2xl font-extrabold text-[#4EE6A8]">
              {correctCount}/{topic.soal.length}
            </div>
            <div className="mt-0.5 text-xs text-[#B8C2D6]">Jawaban Benar</div>
          </div>
          <div className="rounded-[14px] border border-[#2A3550] bg-[#0B1528] p-4">
            <div className="text-2xl font-extrabold text-[#FFC928]">+{xpEarned}</div>
            <div className="mt-0.5 text-xs text-[#B8C2D6]">Poin Diperoleh</div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => startTopic(selectedKey)}
            className="interactive-card flex min-h-[48px] items-center gap-2 rounded-[14px] border border-[#4EE6A8] bg-[#4EE6A8]/12 px-5 py-2.5 text-sm font-bold text-[#4EE6A8]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Ulangi
          </button>
          <button
            type="button"
            onClick={onBackToMap}
            className="interactive-card flex min-h-[48px] items-center gap-2 rounded-[14px] bg-[#FFC928] px-5 py-2.5 text-sm font-extrabold text-[#0B1528]"
          >
            <Map className="h-4 w-4" aria-hidden="true" /> Kembali ke Peta
          </button>
        </div>
      </div>
    );
  }

  const isCorrect = picked === currentQ?.jawaban;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-[#2A3550] bg-[#111E36] px-5 py-3.5">
        <div>
          <div className="text-xs font-bold text-[#4EE6A8]">{topic.topik}</div>
          <div className="text-sm font-semibold text-white">
            Soal {qIndex + 1} dari {topic.soal.length}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSelectedKey('')}
          className="min-h-[40px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 text-xs font-semibold text-[#B8C2D6] hover:text-white"
        >
          Ganti Topik
        </button>
      </div>

      {currentQ && (
        <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
          <p className="text-center text-sm font-medium text-[#B8C2D6]">
            Hukum tajwid apa yang berlaku pada potongan kata berikut?
          </p>

          <div className="font-arabic my-4 rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-4 py-6 text-center text-4xl leading-[2.2] text-white sm:text-5xl">
            {currentQ.kata}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {currentQ.pilihan.map((choice) => {
              const selected = picked === choice;
              const correctChoice = choice === currentQ.jawaban;
              let style =
                'border-[#2A3550] bg-[#0B1528] text-white hover:border-[#FFC928]/70';
              if (picked !== null) {
                if (correctChoice) {
                  style = 'border-[#4EE6A8] bg-[#4EE6A8]/15 text-[#4EE6A8]';
                } else if (selected) {
                  style = 'border-[#FF7A6B] bg-[#FF7A6B]/15 text-[#FF7A6B]';
                } else {
                  style = 'border-[#2A3550] bg-[#0B1528]/60 text-[#B8C2D6] opacity-70';
                }
              }

              return (
                <button
                  key={choice}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => handlePick(choice)}
                  className={`interactive-card flex min-h-[52px] items-center justify-between gap-2 rounded-[14px] border px-4 py-3 text-left text-sm font-bold ${style}`}
                >
                  <span>{choice}</span>
                  {picked !== null && correctChoice && (
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  {picked !== null && selected && !correctChoice && (
                    <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-4 rounded-[14px] border p-4 text-sm ${
                isCorrect
                  ? 'border-[#4EE6A8]/50 bg-[#4EE6A8]/12 text-[#4EE6A8]'
                  : 'border-[#FF7A6B]/50 bg-[#FF7A6B]/12 text-[#FF7A6B]'
              }`}
            >
              <div className="font-extrabold">
                {isCorrect ? 'Benar! +15 Poin' : `Belum tepat. Jawaban: ${currentQ.jawaban}`}
              </div>
              <p className="mt-1 leading-relaxed text-white/90">{currentQ.penjelasan}</p>

              <button
                type="button"
                onClick={handleNext}
                className="interactive-card mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#FFC928] py-2.5 text-sm font-extrabold text-[#0B1528]"
              >
                <span>{qIndex + 1 < topic.soal.length ? 'Soal Berikutnya' : 'Lihat Hasil'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
