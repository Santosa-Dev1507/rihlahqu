import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Volume2,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  UserCheck,
  Share2,
  Play,
  Headphones,
  Trash2,
} from 'lucide-react';
import type { QariId, TilawaEvalStatus, VerseData } from '../types/quran';
import { QARI_OPTIONS, getEveryAyahUrl, getWordAudioUrl } from '../services/audio';
import {
  alignSpokenWords,
  getSpeechRecognitionCtor,
  tokenizeForMatching,
  type BrowserSpeechRecognition,
} from '../services/speechMatcher';
import { useWakeLock } from '../hooks/useWakeLock';

interface SetorHafalanPageProps {
  verses: Record<string, VerseData>;
  initialMode?: SetorMode;
}

type SetorMode = 'tirukan' | 'hafalan' | 'rekam';

const STATUS_BADGE: Record<TilawaEvalStatus, string> = {
  Sesuai: 'border-[#4EE6A8]/50 bg-[#4EE6A8]/12 text-[#4EE6A8]',
  'Perlu diperiksa': 'border-[#FFC928]/50 bg-[#FFC928]/12 text-[#FFC928]',
  'Perlu bimbingan guru': 'border-[#FF7A6B]/50 bg-[#FF7A6B]/12 text-[#FF7A6B]',
};

const SENSITIVITY_OPTIONS = [
  { value: 0.6, label: 'Longgar' },
  { value: 0.66, label: 'Sedang' },
  { value: 0.9, label: 'Ketat' },
];

export function SetorHafalanPage({ verses, initialMode = 'tirukan' }: SetorHafalanPageProps) {
  const firstVerse = Object.values(verses)[0];
  const [mode, setMode] = useState<SetorMode>(initialMode);
  const [selectedKey, setSelectedKey] = useState(firstVerse?.id || '');
  const [qari, setQari] = useState<QariId>('Husary_Muallim_128kbps');
  const [maxRepeat, setMaxRepeat] = useState(3);
  const [threshold, setThreshold] = useState(0.6);

  // State pelacak posisi kata (SpeechRecognition)
  const [pos, setPos] = useState(0);
  const [hideWords, setHideWords] = useState(false);
  const [listening, setListening] = useState(false);
  const [playingQari, setPlayingQari] = useState(false);
  const [playingWordIdx, setPlayingWordIdx] = useState<number | null>(null);
  const [repeatCount, setRepeatCount] = useState(0);
  const [helpedCount, setHelpedCount] = useState(0);
  const [mismatchIndices, setMismatchIndices] = useState<number[]>([]);
  const [liveMsg, setLiveMsg] = useState('Pilih ayat dan mode latihan, lalu mulai membaca.');
  const [evalStatus, setEvalStatus] = useState<TilawaEvalStatus | null>(null);

  // State Rekam Mandiri (MediaRecorder)
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const posRef = useRef(0);

  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);
  const verse = verses[selectedKey];

  const rawWords = useMemo(() => {
    if (!verse) return [];
    return verse.makro
      .map((m) => m.arab)
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }, [verse]);

  const targetWords = useMemo(
    () => rawWords.flatMap((w) => tokenizeForMatching(w)),
    [rawWords]
  );

  // Layar tetap menyala saat mendengarkan, memutar qari, atau merekam
  const wakeActive = listening || playingQari || recording;
  useWakeLock(wakeActive);

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  const stopAll = () => {
    runIdRef.current++;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
    }
    if (recRef.current) {
      const r = recRef.current;
      recRef.current = null;
      try {
        r.abort();
      } catch {
        // ignore
      }
    }
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setPlayingQari(false);
    setPlayingWordIdx(null);
    setListening(false);
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      stopAll();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetProgress = (nextMode?: SetorMode) => {
    stopAll();
    setPos(0);
    posRef.current = 0;
    setRepeatCount(0);
    setHelpedCount(0);
    setMismatchIndices([]);
    setEvalStatus(null);
    const activeMode = nextMode || mode;
    setHideWords(activeMode === 'hafalan');
    setLiveMsg(
      activeMode === 'tirukan'
        ? 'Tekan Mulai Tirukan Qari. Dengarkan bacaan qari, lalu tirukan.'
        : activeMode === 'hafalan'
          ? 'Teks disembunyikan. Tekan Mulai Baca atau gunakan Bantu 1 kata.'
          : 'Rekam suaramu, dengarkan ulang (playback), lalu kirim catatan ke guru.'
    );
  };

  const handleModeChange = (nextMode: SetorMode) => {
    setMode(nextMode);
    resetProgress(nextMode);
  };

  const playWord = (idx: number) => {
    if (!verse) return;
    stopAll();
    const audio = new Audio(getWordAudioUrl(verse.surah, verse.ayah, idx + 1));
    audioRef.current = audio;
    setPlayingWordIdx(idx);
    audio.onended = () => setPlayingWordIdx(null);
    audio.onerror = () => {
      setPlayingWordIdx(null);
      setLiveMsg('Audio kata ini gagal diputar. Coba putar tilawah ayat penuh.');
    };
    audio.play().catch(() => setPlayingWordIdx(null));
  };

  const startSpeechTracking = (onComplete?: (finalPos: number, mismatches: number) => void) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setLiveMsg(
        'Browser ini belum mendukung pelacak posisi suara (disarankan Google Chrome/Edge). Kamu tetap bisa memakai mode Rekam Mandiri.'
      );
      return;
    }

    const myRun = ++runIdRef.current;
    const basePos = posRef.current;
    let foundMismatchCount = 0;

    const r = new Ctor();
    recRef.current = r;
    r.lang = 'ar-SA';
    r.interimResults = true;
    r.maxAlternatives = 5;
    r.continuous = !/Android/i.test(navigator.userAgent);

    setListening(true);
    setLiveMsg('Giliranmu: baca ayat dengan jelas...');

    r.onresult = (e) => {
      if (myRun !== runIdRef.current) return;
      let bestPos = posRef.current;
      let bestTranscript = '';

      for (let alt = 0; alt < 5; alt++) {
        let transcript = '';
        for (let i = 0; i < e.results.length; i++) {
          const item = e.results[i][alt] || e.results[i][0];
          if (item?.transcript) transcript += ' ' + item.transcript;
        }
        const said = tokenizeForMatching(transcript);
        const nextPos = alignSpokenWords(said, targetWords, basePos, threshold);
        if (nextPos >= bestPos) {
          bestPos = nextPos;
          bestTranscript = transcript.trim();
        }
      }

      if (bestPos > posRef.current) {
        setPos(bestPos);
        posRef.current = bestPos;
      }
      if (bestTranscript) setLiveMsg(`Terdengar: ${bestTranscript}`);
      if (bestPos >= targetWords.length) {
        r.stop();
      }
    };

    r.onerror = (e) => {
      if (myRun !== runIdRef.current) return;
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      setListening(false);
      setLiveMsg(
        e.error === 'not-allowed'
          ? 'Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser.'
          : `Pelacak suara berhenti (${e.error}). Periksa koneksi internet lalu coba lagi.`
      );
    };

    r.onend = () => {
      if (myRun !== runIdRef.current) return;
      setListening(false);
      if (posRef.current >= targetWords.length) {
        const status: TilawaEvalStatus =
          foundMismatchCount > 0 || helpedCount > 0 ? 'Perlu diperiksa' : 'Sesuai';
        setEvalStatus(status);
        setLiveMsg('Alhamdulillah, seluruh kata dalam ayat sudah terbaca.');
      } else {
        setMismatchIndices((prev) =>
          prev.includes(posRef.current) ? prev : [...prev, posRef.current]
        );
        foundMismatchCount++;
        setEvalStatus('Perlu diperiksa');
      }
      onComplete?.(posRef.current, foundMismatchCount);
    };

    try {
      r.start();
    } catch {
      setListening(false);
      setLiveMsg('Tidak dapat mengaktifkan mikrofon. Coba klik tombol lagi.');
    }
  };

  const runTirukanRound = (roundNum: number) => {
    if (!verse) return;
    stopAll();
    const myRun = ++runIdRef.current;
    setRepeatCount(roundNum);
    setPlayingQari(true);
    setLiveMsg(
      `Dengarkan bacaan qari (putaran ke-${roundNum}${maxRepeat > 0 ? ` dari ${maxRepeat}` : ''})...`
    );

    const audio = new Audio(getEveryAyahUrl(qari, verse.surah, verse.ayah));
    audioRef.current = audio;

    audio.onended = () => {
      if (myRun !== runIdRef.current) return;
      setPlayingQari(false);
      if (!speechSupported) {
        setLiveMsg('Sekarang giliranmu membaca mengikuti contoh qari (atau pindah ke tab Rekam).');
        return;
      }
      setPos(0);
      posRef.current = 0;
      startSpeechTracking((finalPos) => {
        if (myRun !== runIdRef.current) return;
        if (finalPos < targetWords.length && (maxRepeat === 0 || roundNum < maxRepeat)) {
          window.setTimeout(() => {
            if (myRun === runIdRef.current) runTirukanRound(roundNum + 1);
          }, 900);
        }
      });
    };

    audio.onerror = () => {
      if (myRun !== runIdRef.current) return;
      setPlayingQari(false);
      setLiveMsg('Audio qari gagal diputar. Periksa koneksi internet.');
    };

    audio.play().catch(() => {
      setPlayingQari(false);
      setLiveMsg('Browser menahan putar audio otomatis. Ketuk tombol sekali lagi.');
    });
  };

  const playQariOnce = () => {
    if (!verse) return;
    stopAll();
    setPlayingQari(true);
    setLiveMsg('Memutar contoh tilawah qari...');
    const audio = new Audio(getEveryAyahUrl(qari, verse.surah, verse.ayah));
    audioRef.current = audio;
    audio.onended = () => {
      setPlayingQari(false);
      setLiveMsg('Selesai memutar contoh qari.');
    };
    audio.onerror = () => {
      setPlayingQari(false);
      setLiveMsg('Audio qari gagal diputar.');
    };
    audio.play().catch(() => setPlayingQari(false));
  };

  const handleHintOneWord = () => {
    if (pos < rawWords.length) {
      setPos((p) => p + 1);
      posRef.current = pos + 1;
      setHelpedCount((c) => c + 1);
      setLiveMsg('1 kata dibuka sebagai bantuan.');
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      stopAll();
      return;
    }
    stopAll();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setLiveMsg('Browser ini belum mendukung perekaman audio (MediaRecorder).');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecRef.current = mr;

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(URL.createObjectURL(blob));
        setRecording(false);
        setEvalStatus('Perlu bimbingan guru');
        setLiveMsg('Rekaman tersimpan sementara. Putar ulang untuk evaluasi mandiri.');
      };

      mr.start();
      setRecording(true);
      setRecordSeconds(0);
      setEvalStatus(null);
      setLiveMsg('Merekam bacaan... tekan Hentikan jika sudah selesai.');
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setLiveMsg('Izin mikrofon ditolak atau perangkat audio tidak tersedia.');
    }
  };

  const clearRecording = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
    setRecordSeconds(0);
  };

  const shareToTeacher = () => {
    if (!verse) return;
    const statusText = evalStatus || 'Sedang berlatih';
    const text =
      `*Laporan Latihan Setoran RihlahQu*%0A` +
      `• Ayat: ${encodeURIComponent(verse.nama)}%0A` +
      `• Mode: ${mode === 'tirukan' ? 'Tirukan Qari' : mode === 'hafalan' ? 'Latihan Hafalan' : 'Rekam Mandiri'}%0A` +
      `• Progres kata: ${Math.min(pos, rawWords.length)}/${rawWords.length}%0A` +
      `• Kata dibantu: ${helpedCount}%0A` +
      `• Status awal: ${encodeURIComponent(statusText)}%0A` +
      `_Mohon bimbingan dan penilaian makhraj/tajwid dari Guru._`;
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4 pb-28">
      <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4EE6A8]/15 px-3 py-1 text-xs font-bold text-[#4EE6A8]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Latihan Setoran Mandiri
        </span>
        <h2 className="mt-2.5 text-xl font-extrabold text-white">Setoran &amp; Tirukan Qari</h2>
        <p className="mt-1 text-sm leading-relaxed text-[#B8C2D6]">
          Berlatih membaca dan menghafal sebelum menyetor langsung kepada guru. Ketuk kata Arab untuk mendengar pelafalan per kata.
        </p>

        {/* Pilih Ayat */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="setor-verse-select"
              className="mb-1.5 block text-xs font-semibold text-[#B8C2D6]"
            >
              Pilih Ayat Setoran
            </label>
            <select
              id="setor-verse-select"
              value={selectedKey}
              onChange={(e) => {
                setSelectedKey(e.target.value);
                resetProgress();
              }}
              className="min-h-[48px] w-full rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-3.5 py-2 text-sm text-white"
            >
              {Object.values(verses).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nama} (Kls {v.kelas.join('/')} · {v.semester || 'Gasal'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="setor-qari-select"
              className="mb-1.5 block text-xs font-semibold text-[#B8C2D6]"
            >
              Qari Contoh
            </label>
            <select
              id="setor-qari-select"
              value={qari}
              onChange={(e) => setQari(e.target.value as QariId)}
              className="min-h-[48px] w-full rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-3.5 py-2 text-sm text-[#FFC928]"
            >
              {QARI_OPTIONS.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Pilih 3 Mode */}
        <div className="mt-4 grid grid-cols-3 gap-2" role="tablist" aria-label="Mode setoran">
          {(
            [
              { id: 'tirukan', label: 'Tirukan Qari', icon: Headphones },
              { id: 'hafalan', label: 'Uji Hafalan', icon: EyeOff },
              { id: 'rekam', label: 'Rekam Mandiri', icon: Mic },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleModeChange(item.id)}
                className={`interactive-card flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[14px] border px-2 py-2 text-xs font-bold sm:flex-row sm:text-sm ${
                  active
                    ? 'border-[#FFC928] bg-[#FFC928]/15 text-[#FFC928]'
                    : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Pengaturan tambahan mode Tirukan / Hafalan */}
        {mode !== 'rekam' && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#2A3550] pt-3 text-xs text-[#B8C2D6]">
            {mode === 'tirukan' && (
              <label className="flex items-center gap-2">
                <span>Ulangi:</span>
                <select
                  value={maxRepeat}
                  onChange={(e) => setMaxRepeat(Number(e.target.value))}
                  className="min-h-[36px] rounded-lg border border-[#2A3550] bg-[#0B1528] px-2 text-white"
                >
                  <option value={1}>1x</option>
                  <option value={3}>3x</option>
                  <option value={5}>5x</option>
                  <option value={0}>Sampai sesuai</option>
                </select>
              </label>
            )}
            <label className="flex items-center gap-2">
              <span>Ketelitian suara:</span>
              <select
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="min-h-[36px] rounded-lg border border-[#2A3550] bg-[#0B1528] px-2 text-white"
              >
                {SENSITIVITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            {repeatCount > 0 && (
              <span className="rounded-full bg-[#FFC928]/15 px-2.5 py-1 font-bold text-[#FFC928]">
                Putaran {repeatCount}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Area Ayat & Kontrol Utama */}
      {verse && (
        <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B8C2D6]">
            <span>
              Progres:{' '}
              <strong className="text-[#4EE6A8]">
                {Math.min(pos, rawWords.length)}/{rawWords.length} kata
              </strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={playQariOnce}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#2A3550] bg-[#0B1528] px-2.5 text-xs font-semibold text-[#FFC928] hover:border-[#FFC928]/60"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{playingQari ? 'Memutar...' : 'Dengar Ayat'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHideWords((v) => !v)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#2A3550] bg-[#0B1528] px-2.5 text-xs font-semibold text-white hover:border-[#4EE6A8]/60"
              >
                {hideWords ? (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Lihat Teks
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Sembunyikan
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Teks Arab per kata */}
          <div className="font-arabic rounded-[14px] border border-[#2A3550] bg-[#0B1528] p-5 text-right text-3xl leading-[2.5] text-white">
            {rawWords.map((w, idx) => {
              const revealed = !hideWords || idx < pos;
              const isCurrent = idx === pos && mode !== 'rekam';
              const isDone = idx < pos && mode !== 'rekam';
              const isError = mismatchIndices.includes(idx);
              const isAudioActive = playingWordIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => playWord(idx)}
                  title="Ketuk untuk mendengar pelafalan kata ini"
                  className={`mx-1 my-0.5 inline-block rounded-lg px-1.5 transition ${
                    isAudioActive
                      ? 'bg-[#4EE6A8]/25 text-[#4EE6A8] ring-1 ring-[#4EE6A8]'
                      : isDone
                        ? 'text-[#4EE6A8]'
                        : isCurrent
                          ? 'border-b-[3px] border-[#FFC928] text-white'
                          : isError
                            ? 'border-b-[3px] border-[#FF7A6B]'
                            : ''
                  } ${
                    revealed
                      ? 'hover:bg-white/10'
                      : 'select-none bg-[#2A3550]/60 text-transparent hover:bg-[#2A3550]'
                  }`}
                >
                  {w}
                </button>
              );
            })}
          </div>

          {/* Tombol Aksi Utama per Mode */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {mode === 'tirukan' && (
              <button
                type="button"
                onClick={() => (listening || playingQari ? stopAll() : runTirukanRound(1))}
                className={`interactive-card flex min-h-[48px] items-center gap-2 rounded-[14px] px-6 py-3 text-base font-extrabold ${
                  listening || playingQari
                    ? 'bg-[#FF7A6B] text-[#0B1528]'
                    : 'bg-[#FFC928] text-[#0B1528]'
                }`}
              >
                {listening || playingQari ? (
                  <>
                    <Square className="h-4 w-4" aria-hidden="true" /> Hentikan
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" /> Mulai Tirukan Qari
                  </>
                )}
              </button>
            )}

            {mode === 'hafalan' && (
              <>
                <button
                  type="button"
                  onClick={() => (listening ? stopAll() : startSpeechTracking())}
                  className={`interactive-card flex min-h-[48px] items-center gap-2 rounded-[14px] px-6 py-3 text-base font-extrabold ${
                    listening
                      ? 'animate-pulse bg-[#FF7A6B] text-[#0B1528]'
                      : 'bg-[#FFC928] text-[#0B1528]'
                  }`}
                >
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  <span>{listening ? 'Hentikan Mikrofon' : 'Mulai Baca Hafalan'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleHintOneWord}
                  disabled={pos >= rawWords.length}
                  className="interactive-card flex min-h-[48px] items-center gap-1.5 rounded-[14px] border border-[#4EE6A8] bg-[#4EE6A8]/12 px-4 py-3 text-sm font-bold text-[#4EE6A8] disabled:opacity-40"
                >
                  <Lightbulb className="h-4 w-4" aria-hidden="true" /> Bantu 1 Kata
                </button>
              </>
            )}

            {mode === 'rekam' && (
              <button
                type="button"
                onClick={toggleRecording}
                className={`interactive-card flex min-h-[48px] items-center gap-2 rounded-[14px] px-6 py-3 text-base font-extrabold ${
                  recording
                    ? 'animate-pulse bg-[#FF7A6B] text-[#0B1528]'
                    : 'bg-[#FFC928] text-[#0B1528]'
                }`}
              >
                {recording ? (
                  <>
                    <Square className="h-4 w-4" aria-hidden="true" /> Hentikan ({recordSeconds} dtk)
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" aria-hidden="true" /> Rekam Setoran
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => resetProgress()}
              aria-label="Ulangi dari awal"
              className="interactive-card flex min-h-[48px] items-center gap-1.5 rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-4 py-3 text-sm font-semibold text-[#B8C2D6] hover:text-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Ulangi
            </button>
          </div>

          {/* Playback Rekaman Mandiri */}
          {recordedUrl && mode === 'rekam' && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[14px] border border-[#4EE6A8]/40 bg-[#0B1528] p-3.5">
              <audio controls src={recordedUrl} className="h-10 flex-1" />
              <button
                type="button"
                onClick={clearRecording}
                aria-label="Hapus rekaman"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#FF7A6B] hover:bg-[#FF7A6B]/15"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Pesan Status Live */}
          <p
            role="status"
            aria-live="polite"
            className="mt-4 rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-4 py-3 text-sm text-[#B8C2D6]"
          >
            {liveMsg}
          </p>

          {evalStatus && (
            <div className={`mt-3 rounded-[14px] border p-4 text-sm ${STATUS_BADGE[evalStatus]}`}>
              <div className="font-bold">Status Sementara: {evalStatus}</div>
              <p className="mt-1 opacity-95">
                Pelacak suara browser hanya mencocokkan urutan kata, belum menilai makhraj, harakat, atau hukum tajwid. Setorkan tetap ke guru untuk penilaian akhir.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={shareToTeacher}
            className="interactive-card mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] border border-[#4EE6A8] bg-[#4EE6A8]/12 py-3 text-sm font-bold text-[#4EE6A8] hover:bg-[#4EE6A8]/20"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Kirim Ringkasan ke Guru (WhatsApp)</span>
          </button>
        </div>
      )}

      {/* Disclaimer 3 Status */}
      <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 text-sm text-[#B8C2D6]">
        <div className="flex items-center gap-2 font-bold text-[#FFC928]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Catatan Penting &amp; Tiga Status
        </div>
        <ul className="mt-2.5 space-y-2 text-sm">
          <li>
            <strong className="text-[#4EE6A8]">Sesuai:</strong> Urutan kata terbaca lengkap oleh pelacak suara browser.
          </li>
          <li>
            <strong className="text-[#FFC928]">Perlu diperiksa:</strong> Ada kata yang terlewat, dibantu, atau belum terdengar jelas.
          </li>
          <li className="flex items-start gap-1.5">
            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7A6B]" aria-hidden="true" />
            <span>
              <strong className="text-[#FF7A6B]">Perlu bimbingan guru:</strong> Penilaian makhraj, harakat, dan penerapan tajwid akhir tetap dilakukan langsung oleh guru.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
