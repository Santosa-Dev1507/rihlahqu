import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Palette,
  Loader2,
  Search,
  Bookmark,
  BookmarkCheck,
  Trash2,
  X,
  BookOpen,
  List,
  ChevronLeft,
  ChevronRight,
  Mic,
  Square,
  Headphones,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Play,
  Share2,
  Sparkles,
} from 'lucide-react';
import type {
  BookmarkGroup,
  MushafBookmark,
  QariId,
  StudentProfile,
  VerseData,
} from '../types/quran';
import { QARI_OPTIONS, getEveryAyahUrl, getWordAudioUrl } from '../services/audio';
import { parseTajweedWords, normArabic, type TajwidSegment } from '../services/tajwid';
import {
  alignSpokenWords,
  getSpeechRecognitionCtor,
  tokenizeForMatching,
  type BrowserSpeechRecognition,
} from '../services/speechMatcher';
import { getBookmarks, removeBookmark, toggleBookmark } from '../services/storage';
import { syncSetoranResult } from '../services/sheetSync';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  deriveTilawaStatus,
  formatTilawaMistake,
  getTilawaInstance,
  prepareTilawaMic,
  type Microphone as TilawaMicrophone,
  type TilawaCheckerEvent,
  type TilawaSession,
} from '../services/tilawaEngine';

interface SurahMeta {
  number: number;
  englishName: string;
  name: string;
  numberOfAyahs: number;
}

interface AyahItem {
  surahNumber: number;
  surahArabicName: string;
  surahEnglishName: string;
  numberInSurah: number;
  page: number;
  arab: string;
  indo: string;
  tajwidWords: TajwidSegment[][] | null;
}

interface FlatWord {
  globalIdx: number;
  surahNumber: number;
  ayahNumber: number;
  wordIdxInAyah: number;
  rawText: string;
  normTokens: string[];
  tajwidSegs: TajwidSegment[] | null;
}

interface MushafPageProps {
  profile: StudentProfile;
  verses: Record<string, VerseData>;
}

type MushafPracticeMode = 'tilawah' | 'hafalan' | 'tirukan' | 'rekam';
type MushafViewMode = 'page' | 'ayah';

const PAPER_LEGEND = [
  { color: '#3b66f5', label: 'Mad 2 harakat' },
  { color: '#3444e6', label: 'Mad jaiz' },
  { color: '#1b3cc4', label: 'Mad wajib' },
  { color: '#000ebc', label: 'Mad lazim' },
  { color: '#cc0008', label: 'Qalqalah' },
  { color: '#d96200', label: 'Ghunnah' },
  { color: '#8a00a0', label: 'Ikhfa' },
  { color: '#c200a5', label: 'Ikhfa syafawi' },
  { color: '#0c8767', label: 'Idgham bighunnah' },
  { color: '#158200', label: 'Idgham bilaghunnah' },
  { color: '#499c00', label: 'Idgham mimi' },
  { color: '#008cc4', label: 'Iqlab' },
  { color: '#8c9691', label: 'Tidak dibaca / lebur' },
];

const BOOKMARK_GROUPS: Array<{ id: BookmarkGroup; label: string; badgeClass: string }> = [
  { id: 'hafalan', label: 'Hafalan', badgeClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200' },
  { id: 'murajaah', label: "Muraja'ah", badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-200' },
  { id: 'terakhir', label: 'Terakhir dibaca', badgeClass: 'border-sky-400/50 bg-sky-500/15 text-sky-200' },
];

const SENSITIVITY_OPTIONS = [
  { value: 0.6, label: 'Longgar' },
  { value: 0.66, label: 'Sedang' },
  { value: 0.9, label: 'Ketat' },
];

function stripBismillah(arab: string, surahNum: number, ayahNum: number): string {
  if (surahNum !== 1 && surahNum !== 9 && ayahNum === 1) {
    const tokens = arab.trim().split(/\s+/);
    if (
      tokens.length > 4 &&
      normArabic(tokens[0]) === 'بسم' &&
      normArabic(tokens[1]) === 'الله' &&
      normArabic(tokens[2]) === 'الرحمن' &&
      normArabic(tokens[3]) === 'الرحيم'
    ) {
      return tokens.slice(4).join(' ');
    }
  }
  return arab;
}

export function MushafPage({ profile, verses }: MushafPageProps) {
  const isSekolah = (profile.mode || 'sekolah') === 'sekolah';
  const studentGrade = profile.classNum.charAt(0);

  const [controlsOpen, setControlsOpen] = useState(false);
  const [practiceMode, setPracticeMode] = useState<MushafPracticeMode>('tilawah');
  const [viewMode, setViewMode] = useState<MushafViewMode>('page');
  const [showArtiLocal, setShowArtiLocal] = useState(true);
  const [pageNum, setPageNum] = useState(1);

  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [surah, setSurah] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(7);

  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [tajwidNotice, setTajwidNotice] = useState('');
  const [qari, setQari] = useState<QariId>('Husary_Muallim_128kbps');
  const [tajwidOn, setTajwidOn] = useState(true);
  const [playingAyahKey, setPlayingAyahKey] = useState<string | null>(null);
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState('');

  // State Hafalan & Tirukan Qari per halaman
  const [hafalanEngine, setHafalanEngine] = useState<'tilawa' | 'browser'>('browser');
  const [tilawaLoading, setTilawaLoading] = useState(false);
  const [tilawaProgressPct, setTilawaProgressPct] = useState(0);
  const [tilawaMistakes, setTilawaMistakes] = useState<TilawaCheckerEvent[]>([]);
  const [pos, setPos] = useState(0);
  const [peekAll, setPeekAll] = useState(false);
  const [listening, setListening] = useState(false);
  const [tirukanActive, setTirukanActive] = useState(false);
  const [tirukanRangeIdx, setTirukanRangeIdx] = useState(0);
  const [tirukanUseMic, setTirukanUseMic] = useState(false);
  const [threshold, setThreshold] = useState(0.6);
  const [maxRepeat, setMaxRepeat] = useState(1);
  const [helpedCount, setHelpedCount] = useState(0);
  const [liveMsg, setLiveMsg] = useState('');

  // State Rekam Mandiri
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [bookmarks, setBookmarks] = useState<MushafBookmark[]>(() => getBookmarks());
  const [bookmarkPanelOpen, setBookmarkPanelOpen] = useState(false);
  const [pickingAyahKey, setPickingAyahKey] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeWordRef = useRef<HTMLButtonElement | null>(null);
  const recRef = useRef<BrowserSpeechRecognition | null>(null);
  const tilawaMicRef = useRef<TilawaMicrophone | null>(null);
  const tilawaSessionRef = useRef<TilawaSession | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const posRef = useRef(0);

  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);

  // Layar tetap menyala saat audio/mikrofon/rekam aktif
  useWakeLock(
    playingAyahKey !== null ||
      playingWord !== null ||
      listening ||
      tirukanActive ||
      recording
  );

  // Pintasan Ayat Bab 6 (khusus mode Siswa PAI Sekolah)
  const bab6Shortcuts = useMemo(() => {
    if (!isSekolah) return [];
    return Object.values(verses).filter(
      (v) => v.semester === 'Genap' && v.kelas.includes(studentGrade)
    );
  }, [isSekolah, studentGrade, verses]);

  // Flatten semua kata di halaman aktif untuk pencocokan Hafalan/Tirukan
  const { flatWords, ayahRanges } = useMemo(() => {
    const words: FlatWord[] = [];
    const ranges: Array<{
      surahNumber: number;
      ayahNumber: number;
      surahEnglishName: string;
      start: number;
      end: number;
    }> = [];

    ayahs.forEach((item) => {
      const start = words.length;
      const rawList = item.arab.split(/\s+/).filter(Boolean);
      const count =
        item.tajwidWords && item.tajwidWords.length === rawList.length
          ? item.tajwidWords.length
          : rawList.length;

      let cleanWordIdx = 0;
      for (let i = 0; i < count; i++) {
        const segs = item.tajwidWords?.[i] || null;
        const rawText = segs ? segs.map((s) => s.text).join('') : rawList[i] || '';
        const normTokens = tokenizeForMatching(rawText);
        const mappedIdx = normTokens.length > 0 ? cleanWordIdx++ : -1;
        words.push({
          globalIdx: words.length,
          surahNumber: item.surahNumber,
          ayahNumber: item.numberInSurah,
          wordIdxInAyah: mappedIdx,
          rawText,
          normTokens,
          tajwidSegs: segs,
        });
      }
      ranges.push({
        surahNumber: item.surahNumber,
        ayahNumber: item.numberInSurah,
        surahEnglishName: item.surahEnglishName,
        start,
        end: words.length,
      });
    });

    return { flatWords: words, ayahRanges: ranges };
  }, [ayahs]);

  const targetNormWords = useMemo(
    () => flatWords.map((w) => w.normTokens[0] || ''),
    [flatWords]
  );

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  useEffect(() => {
    if ((listening || tirukanActive || playingAyahKey !== null) && activeWordRef.current) {
      activeWordRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [pos, playingAyahKey, listening, tirukanActive]);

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
    if (tilawaMicRef.current) {
      const mic = tilawaMicRef.current;
      tilawaMicRef.current = null;
      mic.stop().catch(() => {});
    }
    if (tilawaSessionRef.current) {
      const sess = tilawaSessionRef.current;
      tilawaSessionRef.current = null;
      try {
        sess.dispose();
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
    setPlayingAyahKey(null);
    setPlayingWord(null);
    setListening(false);
    setTirukanActive(false);
    setRecording(false);
  };

  useEffect(() => {
    fetch('https://api.alquran.cloud/v1/surah')
      .then((r) => r.json())
      .then((j) => {
        if (j?.data) setSurahs(j.data);
      })
      .catch(() => {});
    return () => {
      stopAll();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        String(s.number) === q ||
        s.englishName.toLowerCase().replace(/[^a-z0-9]/g, '').includes(q)
    );
  }, [surahs, searchQuery]);

  const resetPracticeState = (nextMode?: MushafPracticeMode) => {
    stopAll();
    setPos(0);
    posRef.current = 0;
    setHelpedCount(0);
    setPeekAll(false);
    setTilawaMistakes([]);
    const m = nextMode || practiceMode;
    setLiveMsg(
      m === 'hafalan'
        ? 'Kata disembunyikan. Tekan Mulai Baca Hafalan atau ketuk Bantu 1 Kata.'
        : m === 'tirukan'
          ? 'Tekan Mulai Tirukan Qari untuk berlatih ayat demi ayat di halaman ini.'
          : m === 'rekam'
            ? 'Rekam bacaan halaman ini, lalu putar ulang atau bagikan catatan.'
            : ''
    );
  };

  const loadMushafPage = async (targetPage: number) => {
    stopAll();
    const clamped = Math.max(1, Math.min(604, targetPage));
    setErrorMsg('');
    setTajwidNotice('');
    setAudioNotice('');
    setLoading(true);
    try {
      const [uRes, iRes, tRes] = await Promise.all([
        fetch(`https://api.alquran.cloud/v1/page/${clamped}/quran-uthmani`).then((r) => r.json()),
        fetch(`https://api.alquran.cloud/v1/page/${clamped}/id.indonesian`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`https://api.alquran.cloud/v1/page/${clamped}/quran-tajweed`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      if (uRes?.code === 200 && Array.isArray(uRes.data?.ayahs)) {
        const uList = uRes.data.ayahs;
        const iList = iRes?.code === 200 ? iRes.data?.ayahs || [] : [];
        const tList = tRes?.code === 200 ? tRes.data?.ayahs || [] : null;

        if (!tList) {
          setTajwidNotice('Data warna tajwid resmi sedang tidak tersedia; teks tetap ditampilkan.');
        }

        const merged: AyahItem[] = uList.map(
          (
            u: {
              numberInSurah: number;
              text: string;
              page: number;
              surah: { number: number; name: string; englishName: string };
            },
            idx: number
          ) => {
            const sNum = u.surah.number;
            const arab = stripBismillah(u.text.trim(), sNum, u.numberInSurah);
            const plainWordsCount = arab.split(/\s+/).filter(Boolean).length;
            let tajwidWords: TajwidSegment[][] | null = null;
            if (tList?.[idx]?.text) {
              let parsed = parseTajweedWords(tList[idx].text);
              if (
                sNum !== 1 &&
                sNum !== 9 &&
                u.numberInSurah === 1 &&
                parsed.length === plainWordsCount + 4
              ) {
                parsed = parsed.slice(4);
              }
              if (parsed.length > 0) tajwidWords = parsed;
            }
            return {
              surahNumber: sNum,
              surahArabicName: u.surah.name,
              surahEnglishName: u.surah.englishName,
              numberInSurah: u.numberInSurah,
              page: u.page || clamped,
              arab,
              indo: iList[idx]?.text || '',
              tajwidWords,
            };
          }
        );

        setPageNum(clamped);
        if (merged.length > 0) setSurah(merged[0].surahNumber);
        setAyahs(merged);
        setPos(0);
        posRef.current = 0;
      } else {
        setErrorMsg('Halaman mushaf gagal dimuat.');
      }
    } catch {
      setErrorMsg('Gagal memuat halaman mushaf. Pastikan koneksi internet aktif.');
    } finally {
      setLoading(false);
    }
  };

  const loadRange = async (targetSurah = surah, targetFrom = fromAyah, targetTo = toAyah) => {
    stopAll();
    if (targetTo < targetFrom) {
      setErrorMsg('Nomor Sampai Ayat harus sama atau lebih besar dari Dari Ayat.');
      return;
    }
    setErrorMsg('');
    setTajwidNotice('');
    setAudioNotice('');
    setLoading(true);
    try {
      const limit = Math.max(1, Math.min(15, targetTo - targetFrom + 1));
      const offset = Math.max(0, targetFrom - 1);
      const baseUrl = `https://api.alquran.cloud/v1/surah/${targetSurah}`;

      const [textRes, tajwidRes] = await Promise.all([
        fetch(`${baseUrl}/editions/quran-uthmani,id.indonesian?offset=${offset}&limit=${limit}`).then(
          (r) => r.json()
        ),
        fetch(`${baseUrl}/quran-tajweed?offset=${offset}&limit=${limit}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      if (textRes?.code === 200 && Array.isArray(textRes.data)) {
        const sMeta = textRes.data[0];
        const uList = sMeta.ayahs || [];
        const iList = textRes.data[1].ayahs || [];
        const tList =
          tajwidRes?.code === 200 && Array.isArray(tajwidRes.data?.ayahs)
            ? tajwidRes.data.ayahs
            : null;

        if (!tList) {
          setTajwidNotice('Data warna tajwid resmi sedang tidak tersedia; teks tetap ditampilkan.');
        }

        const merged: AyahItem[] = uList.map(
          (u: { numberInSurah: number; text: string; page?: number }, idx: number) => {
            const arab = stripBismillah(u.text.trim(), targetSurah, u.numberInSurah);
            const plainWordsCount = arab.split(/\s+/).filter(Boolean).length;
            let tajwidWords: TajwidSegment[][] | null = null;
            if (tList?.[idx]?.text) {
              let parsed = parseTajweedWords(tList[idx].text);
              if (
                targetSurah !== 1 &&
                targetSurah !== 9 &&
                u.numberInSurah === 1 &&
                parsed.length === plainWordsCount + 4
              ) {
                parsed = parsed.slice(4);
              }
              if (parsed.length > 0) tajwidWords = parsed;
            }
            return {
              surahNumber: targetSurah,
              surahArabicName: sMeta.name || '',
              surahEnglishName: sMeta.englishName || `Surah ${targetSurah}`,
              numberInSurah: u.numberInSurah,
              page: u.page || 1,
              arab,
              indo: iList[idx]?.text || '',
              tajwidWords,
            };
          }
        );

        if (merged[0]?.page) setPageNum(merged[0].page);
        setAyahs(merged);
        setPos(0);
        posRef.current = 0;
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
    loadMushafPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleJumpBySurah = async (targetSurah: number, targetAyah = 1) => {
    if (viewMode === 'page') {
      try {
        const res = await fetch(
          `https://api.alquran.cloud/v1/ayah/${targetSurah}:${targetAyah}/quran-uthmani`
        ).then((r) => r.json());
        const targetPage = res?.data?.page || 1;
        await loadMushafPage(targetPage);
      } catch {
        setErrorMsg('Gagal mencari halaman untuk surah tersebut.');
      }
    } else {
      const meta = surahs.find((s) => s.number === targetSurah);
      const maxAyah = meta ? meta.numberOfAyahs : targetAyah;
      const nextTo = Math.min(maxAyah, targetAyah + 6);
      setFromAyah(targetAyah);
      setToAyah(nextTo);
      await loadRange(targetSurah, targetAyah, nextTo);
    }
  };

  const handleViewModeChange = (next: MushafViewMode) => {
    setViewMode(next);
    if (next === 'page') {
      loadMushafPage(pageNum);
    } else {
      loadRange(surah, fromAyah, toAyah);
    }
  };

  const handlePracticeModeChange = (next: MushafPracticeMode) => {
    setPracticeMode(next);
    if (next !== 'tilawah' && viewMode !== 'page') {
      setViewMode('page');
      loadMushafPage(pageNum);
    }
    resetPracticeState(next);
  };

  const playAyahAudio = (sNum: number, ayahNum: number) => {
    const key = `${sNum}:${ayahNum}`;
    if (playingAyahKey === key) {
      stopAll();
      return;
    }
    stopAll();
    setAudioNotice('');
    const audio = new Audio(getEveryAyahUrl(qari, sNum, ayahNum));
    audioRef.current = audio;
    setPlayingAyahKey(key);
    audio.ontimeupdate = () => {
      if (!audio.duration) return;
      const range = ayahRanges.find((r) => r.surahNumber === sNum && r.ayahNumber === ayahNum);
      if (!range) return;
      const len = range.end - range.start;
      if (len <= 0) return;
      const progress = audio.currentTime / audio.duration;
      const wIdx = Math.min(len - 1, Math.floor(progress * len));
      setPlayingWord(`${sNum}:${ayahNum}:${wIdx}`);
    };
    audio.onended = () => {
      setPlayingAyahKey(null);
      setPlayingWord(null);
    };
    audio.onerror = () => {
      setPlayingAyahKey(null);
      setPlayingWord(null);
      setAudioNotice('Audio ayat gagal diputar. Periksa koneksi internet.');
    };
    audio.play().catch(() => setPlayingAyahKey(null));
  };

  const playWordAudio = (sNum: number, ayahNum: number, wordIdx0: number) => {
    const key = `${sNum}:${ayahNum}:${wordIdx0}`;
    if (playingWord === key) {
      stopAll();
      return;
    }
    stopAll();
    setAudioNotice('');
    const audio = new Audio(getWordAudioUrl(sNum, ayahNum, wordIdx0 + 1));
    audioRef.current = audio;
    setPlayingWord(key);
    audio.onended = () => setPlayingWord(null);
    audio.onerror = () => {
      setPlayingWord(null);
      setAudioNotice('Audio kata ini gagal diputar. Coba putar tilawah ayat penuh.');
    };
    audio.play().catch(() => setPlayingWord(null));
  };

  const startTilawaHafalan = async () => {
    if (ayahRanges.length === 0) return;
    stopAll();
    setTilawaMistakes([]);
    setTilawaLoading(true);
    setTilawaProgressPct(0);
    setLiveMsg('Mempersiapkan mesin koreksi bacaan Al-Qur\'an (unduh sekali saja, lalu bisa offline)...');

    const prepared = prepareTilawaMic();
    const myRun = ++runIdRef.current;

    try {
      const tilawa = await getTilawaInstance((p) => {
        if (myRun !== runIdRef.current) return;
        setTilawaProgressPct(Math.round(p.fraction * 100));
      });

      if (myRun !== runIdRef.current) {
        prepared.release();
        return;
      }

      const firstRange = ayahRanges[0];
      const lastRange = ayahRanges[ayahRanges.length - 1];
      const session = tilawa.startMemorization(
        {
          from: { surah: firstRange.surahNumber, ayah: firstRange.ayahNumber },
          to: { surah: lastRange.surahNumber, ayah: lastRange.ayahNumber },
        },
        {
          pronunciation: true,
          confirm: { after: 'next-word' },
        }
      );
      tilawaSessionRef.current = session;

      session.subscribe((ev) => {
        if (myRun !== runIdRef.current) return;
        if (ev.type === 'position') {
          const w = ev.observed[0]?.word || ev.observed[0]?.span?.end;
          if (w) {
            const matchIdx = flatWords.findIndex(
              (fw) =>
                fw.surahNumber === w.surah &&
                fw.ayahNumber === w.ayah &&
                fw.wordIdxInAyah >= 0 &&
                fw.wordIdxInAyah + 1 === w.word
            );
            if (matchIdx >= 0) {
              const nextPos = Math.max(posRef.current, matchIdx + 1);
              setPos(nextPos);
              posRef.current = nextPos;
              setLiveMsg(
                nextPos >= flatWords.length
                  ? 'Alhamdulillah, seluruh halaman sudah terbaca!'
                  : `Membaca ${w.surah}:${w.ayah} kata ke-${w.word}...`
              );
            }
          }
        } else if (ev.type === 'checker' && ev.state === 'confirmed') {
          setTilawaMistakes((prev) =>
            prev.some((m) => m.id === ev.id) ? prev : [...prev, ev]
          );
        }
      });

      const mic = await tilawa.listen(session, {
        prepared,
        onError: (err) => {
          if (myRun !== runIdRef.current) return;
          setListening(false);
          setLiveMsg(
            err instanceof Error
              ? `Mikrofon berhenti: ${err.message}`
              : 'Koreksi suara berhenti.'
          );
        },
      });

      if (myRun !== runIdRef.current) {
        await mic.stop();
        session.dispose();
        return;
      }

      tilawaMicRef.current = mic;
      setTilawaLoading(false);
      setListening(true);
      setLiveMsg('Tilawa aktif: silakan baca ayat dengan tartil. Kesalahan kata & tajwid akan dicatat.');
    } catch (err) {
      prepared.release();
      setTilawaLoading(false);
      setListening(false);
      const msg = err instanceof Error ? err.message : 'Gagal memuat mesin Tilawa.';
      setLiveMsg(`Tidak dapat menjalankan Tilawa (${msg}). Kamu bisa beralih ke mode Pelacak Cepat atau Rekam.`);
    }
  };

  const stopTilawaHafalan = async () => {
    const mic = tilawaMicRef.current;
    const session = tilawaSessionRef.current;
    tilawaMicRef.current = null;
    tilawaSessionRef.current = null;
    setListening(false);
    setTilawaLoading(false);
    if (mic) {
      try {
        await mic.stop();
      } catch {
        // ignore
      }
    }
    if (session) {
      const confirmed = session.mistakes();
      setTilawaMistakes(confirmed);
      const status = deriveTilawaStatus(confirmed);
      setLiveMsg(`Sesi selesai · Status awal: ${status} (${confirmed.length} catatan).`);
      session.dispose();
    }
  };

  const startSpeechTracking = (
    endIdx = targetNormWords.length,
    onDone?: (finalPos: number, speechError?: string) => void,
    continuousMode = true,
    existingRunId?: number
  ) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setLiveMsg(
        'Browser ini belum mendukung pelacak suara (gunakan Google Chrome/Edge). Mode Rekam Mandiri tetap bisa dipakai.'
      );
      onDone?.(posRef.current, 'unsupported');
      return;
    }

    const myRun = existingRunId ?? ++runIdRef.current;
    const basePos = posRef.current;
    let errorHandled = false;
    const r = new Ctor();
    recRef.current = r;
    r.lang = 'ar-SA';
    r.interimResults = true;
    r.maxAlternatives = 5;
    r.continuous = continuousMode ? !/Android/i.test(navigator.userAgent) : false;

    setListening(true);
    if (!existingRunId) {
      setLiveMsg('Mikrofon aktif: silakan baca ayat dengan jelas...');
    }

    r.onresult = (e) => {
      if (myRun !== runIdRef.current) return;
      let bestPos = posRef.current;
      let bestText = '';

      for (let alt = 0; alt < 5; alt++) {
        let transcript = '';
        for (let i = 0; i < e.results.length; i++) {
          const item = e.results[i][alt] || e.results[i][0];
          if (item?.transcript) transcript += ' ' + item.transcript;
        }
        const said = tokenizeForMatching(transcript);
        const aligned = Math.min(endIdx, alignSpokenWords(said, targetNormWords, basePos, threshold));
        if (aligned >= bestPos) {
          bestPos = aligned;
          bestText = transcript.trim();
        }
      }

      if (bestPos > posRef.current) {
        setPos(bestPos);
        posRef.current = bestPos;
      }
      if (bestText) setLiveMsg(`Terdengar: ${bestText}`);
      if (bestPos >= endIdx) {
        r.stop();
      }
    };

    r.onerror = (e) => {
      if (myRun !== runIdRef.current) return;
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      errorHandled = true;
      setListening(false);
      const errMsg =
        e.error === 'not-allowed'
          ? 'Izin mikrofon ditolak. Aktifkan izin mikrofon di browser.'
          : `Pengenalan suara tidak terhubung internet (${e.error}).`;
      setLiveMsg(errMsg);
      onDone?.(posRef.current, errMsg);
    };

    r.onend = () => {
      if (myRun !== runIdRef.current || errorHandled) return;
      if (continuousMode && posRef.current < endIdx) {
        // Di Chrome Android, SpeechRecognition otomatis berhenti tiap selesai 1 frasa;
        // sambung lagi otomatis agar pembacaan ayat berjalan terus.
        window.setTimeout(() => {
          if (myRun === runIdRef.current && posRef.current < endIdx) {
            startSpeechTracking(endIdx, onDone, true, myRun);
          }
        }, 200);
        return;
      }
      setListening(false);
      if (posRef.current >= targetNormWords.length) {
        setLiveMsg('Alhamdulillah, seluruh halaman sudah terbaca!');
      }
      onDone?.(posRef.current);
    };

    try {
      r.start();
    } catch {
      setListening(false);
      setLiveMsg('Tidak dapat mengaktifkan mikrofon. Coba ketuk tombol lagi.');
      onDone?.(posRef.current, 'start-failed');
    }
  };

  const runTirukanStep = (rangeIdx: number, roundNum: number, skipSpeech = false) => {
    if (rangeIdx >= ayahRanges.length) {
      stopAll();
      setLiveMsg('Alhamdulillah, semua ayat di halaman ini selesai ditirukan.');
      return;
    }
    const range = ayahRanges[rangeIdx];
    stopAll();
    const myRun = ++runIdRef.current;
    setTirukanActive(true);
    setTirukanRangeIdx(rangeIdx);
    setPos(range.start);
    posRef.current = range.start;
    setPlayingAyahKey(`${range.surahNumber}:${range.ayahNumber}`);
    setLiveMsg(
      `Dengarkan ${range.surahEnglishName} ayat ${range.ayahNumber} (putaran ${roundNum}${maxRepeat > 0 ? `/${maxRepeat}` : ''})...`
    );

    const audio = new Audio(getEveryAyahUrl(qari, range.surahNumber, range.ayahNumber));
    audioRef.current = audio;

    audio.ontimeupdate = () => {
      if (!audio.duration) return;
      const len = range.end - range.start;
      if (len <= 0) return;
      const progress = audio.currentTime / audio.duration;
      const wIdx = Math.min(len - 1, Math.floor(progress * len));
      setPlayingWord(`${range.surahNumber}:${range.ayahNumber}:${wIdx}`);
    };
    audio.onended = () => {
      if (myRun !== runIdRef.current) return;
      setPlayingAyahKey(null);
      setPlayingWord(null);

      const scheduleTimedFallback = (reasonMsg: string) => {
        setLiveMsg(`${reasonMsg} Giliranmu menirukan (lanjut otomatis dalam 4 detik)...`);
        window.setTimeout(() => {
          if (myRun !== runIdRef.current) return;
          if (maxRepeat > 1 && roundNum < maxRepeat) {
            runTirukanStep(rangeIdx, roundNum + 1, true);
          } else {
            runTirukanStep(rangeIdx + 1, 1, true);
          }
        }, 4000);
      };

      if (skipSpeech || !tirukanUseMic || !speechSupported) {
        scheduleTimedFallback('Jeda menirukan.');
        return;
      }

      startSpeechTracking(
        range.end,
        (finalPos, speechError) => {
          if (myRun !== runIdRef.current) return;
          if (speechError) {
            scheduleTimedFallback(`Pelacak suara terkendala (${speechError}).`);
            return;
          }
          if (finalPos >= range.end) {
            window.setTimeout(() => {
              if (myRun === runIdRef.current) runTirukanStep(rangeIdx + 1, 1);
            }, 800);
          } else if (maxRepeat === 0 || roundNum < maxRepeat) {
            window.setTimeout(() => {
              if (myRun === runIdRef.current) runTirukanStep(rangeIdx, roundNum + 1);
            }, 800);
          } else {
            window.setTimeout(() => {
              if (myRun === runIdRef.current) runTirukanStep(rangeIdx + 1, 1);
            }, 800);
          }
        },
        false
      );
    };

    audio.onerror = () => {
      if (myRun !== runIdRef.current) return;
      setTirukanActive(false);
      setPlayingAyahKey(null);
      setLiveMsg('Audio qari gagal diputar. Periksa koneksi internet.');
    };

    audio.play().catch(() => {
      setTirukanActive(false);
      setPlayingAyahKey(null);
      setLiveMsg('Ketuk tombol sekali lagi untuk memutar audio qari.');
    });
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
        setLiveMsg('Rekaman tersimpan sementara. Putar ulang untuk evaluasi mandiri.');
      };

      mr.start();
      setRecording(true);
      setRecordSeconds(0);
      setLiveMsg('Merekam bacaan... tekan Hentikan jika sudah selesai.');
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setLiveMsg('Izin mikrofon ditolak atau perangkat audio tidak tersedia.');
    }
  };

  const shareSetoranWhatsApp = () => {
    const surahName = ayahs[0] ? ayahs[0].surahEnglishName : `Surah ${surah}`;
    const surahInfo = `${surahName} (Hal. ${pageNum})`;
    void syncSetoranResult(profile, {
      halaman: pageNum,
      surah: surahName,
      modeSetoran: practiceMode,
      kataTerbuka: Math.min(pos, flatWords.length),
      totalKata: flatWords.length,
      dibantu: helpedCount,
      status:
        hafalanEngine === 'tilawa'
          ? deriveTilawaStatus(tilawaMistakes)
          : 'Latihan Mandiri',
    });
    const text =
      `*Catatan Setoran Mushaf RihlahQu*%0A` +
      `• Nama: ${encodeURIComponent(profile.name)}${isSekolah ? ` (Kelas ${encodeURIComponent(profile.classNum)}${profile.absentNum ? ` Abs. ${encodeURIComponent(profile.absentNum)}` : ''})` : ''}%0A` +
      `• Halaman: ${encodeURIComponent(surahInfo)}%0A` +
      `• Mode: ${practiceMode}%0A` +
      `• Progres kata terbuka: ${Math.min(pos, flatWords.length)}/${flatWords.length} (dibantu ${helpedCount})`;
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && filteredSurahs.length > 0) {
      const target = filteredSurahs[0];
      setSurah(target.number);
      handleJumpBySurah(target.number, 1);
    }
  };

  const handleToggleBookmark = (item: AyahItem, group: BookmarkGroup) => {
    const updated = toggleBookmark(item.surahNumber, item.surahEnglishName, item.numberInSurah, group);
    setBookmarks(updated);
  };

  const handleRemoveBookmark = (b: MushafBookmark) => {
    const updated = removeBookmark(b.surah, b.ayah, b.group);
    setBookmarks(updated);
  };

  const handleJumpBookmark = (b: MushafBookmark) => {
    setSurah(b.surah);
    setBookmarkPanelOpen(false);
    handleJumpBySurah(b.surah, b.ayah);
  };

  const isAyahBookmarked = (sNum: number, ayahNum: number) =>
    bookmarks.some((b) => b.surah === sNum && b.ayah === ayahNum);

  const isAyahInGroup = (sNum: number, ayahNum: number, group: BookmarkGroup) =>
    bookmarks.some((b) => b.surah === sNum && b.ayah === ayahNum && b.group === group);

  // Render kata pada halaman mushaf (mendukung mode Tilawah, Hafalan, dan Tirukan)
  let runningWordCounter = 0;
  const renderPageWords = (item: AyahItem) => {
    const rawList = item.arab.split(/\s+/).filter(Boolean);
    const useTajwid = item.tajwidWords && item.tajwidWords.length === rawList.length;
    const count = useTajwid ? item.tajwidWords!.length : rawList.length;
    const nodes = [];

    for (let wIdx = 0; wIdx < count; wIdx++) {
      const gIdx = runningWordCounter++;
      const wordKey = `${item.surahNumber}:${item.numberInSurah}:${wIdx}`;
      const audioActive = playingWord === wordKey;
      const isHafalanHidden =
        practiceMode === 'hafalan' && !peekAll && gIdx >= pos;
      const isCurrentTarget =
        (practiceMode === 'hafalan' || practiceMode === 'tirukan') && gIdx === pos;
      const isDone =
        (practiceMode === 'hafalan' || practiceMode === 'tirukan') && gIdx < pos;

      const isAutoScrollTarget =
        isCurrentTarget ||
        (playingAyahKey === `${item.surahNumber}:${item.numberInSurah}` && wIdx === 0);

      nodes.push(
        <button
          key={wIdx}
          ref={isAutoScrollTarget ? activeWordRef : undefined}
          type="button"
          onClick={() => {
            if (!isHafalanHidden) playWordAudio(item.surahNumber, item.numberInSurah, wIdx);
          }}
          aria-label={isHafalanHidden ? 'Kata tersembunyi' : undefined}
          title={isHafalanHidden ? 'Kata tersembunyi' : 'Ketuk untuk mendengar pelafalan kata ini'}
          className={`mx-[2px] inline rounded-md px-[2px] transition ${
            audioActive
              ? 'bg-[#0F4C43]/20 ring-1 ring-[#0F4C43]'
              : isHafalanHidden
                ? 'select-none border-b border-[#0F4C43]/40 bg-[#E6EFEA] text-transparent'
                : isCurrentTarget
                  ? 'border-b-[3px] border-[#D49B22] bg-[#FFC928]/20'
                  : isDone
                    ? 'hover:bg-[#0F4C43]/10'
                    : 'hover:bg-[#0F4C43]/10'
          }`}
        >
          {useTajwid && tajwidOn && !isHafalanHidden
            ? item.tajwidWords![wIdx].map((seg, sIdx) => (
                <span key={sIdx} className={seg.code ? `tq-${seg.code}` : undefined}>
                  {seg.text}
                </span>
              ))
            : useTajwid
              ? item.tajwidWords![wIdx].map((s) => s.text).join('')
              : rawList[wIdx]}
        </button>
      );
    }
    return nodes;
  };

  return (
    <div className={`space-y-4 ${practiceMode !== 'tilawah' ? 'pb-48' : 'pb-28'}`}>
      {/* 4 Mode Terpadu di Mushaf */}
      <div
        role="tablist"
        aria-label="Mode Mushaf"
        className="grid grid-cols-4 gap-2 rounded-[18px] border border-[#2A3550] bg-[#111E36] p-1.5"
      >
        {(
          [
            { id: 'tilawah', label: 'Tilawah', icon: BookOpen },
            { id: 'hafalan', label: 'Hafalan', icon: EyeOff },
            { id: 'tirukan', label: 'Tirukan', icon: Headphones },
            { id: 'rekam', label: 'Rekam', icon: Mic },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          const active = practiceMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handlePracticeModeChange(m.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-[12px] px-1.5 py-1.5 text-[11px] font-bold transition sm:flex-row sm:text-xs ${
                active
                  ? 'bg-[#FFC928] text-[#0B1528]'
                  : 'text-[#B8C2D6] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* Pintasan Ayat Bab 6 khusus Siswa PAI Sekolah */}
      {bab6Shortcuts.length > 0 && (
        <div className="rounded-[18px] border border-[#FFC928]/35 bg-[#111E36] px-4 py-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#FFC928]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pintasan Ayat Bab 6 (Kelas {studentGrade} Genap)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {bab6Shortcuts.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSurah(v.surah);
                  handleJumpBySurah(v.surah, v.ayah);
                }}
                className="min-h-[40px] rounded-full border border-[#FFC928]/40 bg-[#0B1528] px-3.5 text-xs font-bold text-white hover:border-[#FFC928] hover:text-[#FFC928]"
              >
                {v.nama}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Header Kontrol Mushaf (Ringkas & Bisa Dibuka-Tutup) */}
      <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setControlsOpen((v) => !v)}
            aria-expanded={controlsOpen}
            className="flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3.5 text-left text-xs font-bold text-white hover:border-[#FFC928]/60"
          >
            <span className="truncate">
              {ayahs[0] ? `${ayahs[0].surahNumber}. ${ayahs[0].surahEnglishName}` : '1. Al-Faatiha'} · Hal. {pageNum}
            </span>
            <span className="shrink-0 text-[#FFC928]">
              {controlsOpen ? 'Tutup ▲' : 'Pilih Surah / Qari ▾'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setBookmarkPanelOpen((v) => !v)}
            aria-expanded={bookmarkPanelOpen}
            aria-label={`Buka daftar bookmark (${bookmarks.length} tersimpan)`}
            className="interactive-card flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#FFC928]/40 bg-[#FFC928]/15 px-3.5 text-xs font-bold text-[#FFC928]"
          >
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            <span>{bookmarks.length}</span>
          </button>
        </div>

        {controlsOpen && (
          <div className="mt-3 space-y-3 border-t border-[#2A3550] pt-3">
            {practiceMode === 'tilawah' && (
              <div className="inline-flex rounded-[12px] border border-[#2A3550] bg-[#0B1528] p-1">
                <button
                  type="button"
                  onClick={() => handleViewModeChange('page')}
                  aria-pressed={viewMode === 'page'}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-[9px] px-3 text-xs font-bold transition ${
                    viewMode === 'page'
                      ? 'bg-[#FFC928] text-[#0B1528]'
                      : 'text-[#B8C2D6] hover:text-white'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Per Lembar</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange('ayah')}
                  aria-pressed={viewMode === 'ayah'}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-[9px] px-3 text-xs font-bold transition ${
                    viewMode === 'ayah'
                      ? 'bg-[#FFC928] text-[#0B1528]'
                      : 'text-[#B8C2D6] hover:text-white'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Per Ayat</span>
                </button>
              </div>
            )}

        {/* Pencarian & Pilih Surah / Halaman */}
        <div className="mt-3 grid gap-2.5 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <label htmlFor="mushaf-search" className="sr-only">
              Cari nama atau nomor surah
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B8C2D6]"
              aria-hidden="true"
            />
            <input
              id="mushaf-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Cari surah (mis. Yasin / 36)"
              className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#0B1528] py-2 pl-9 pr-3 text-sm text-white placeholder:text-[#B8C2D6]/70"
            />
          </div>

          <div className="sm:col-span-5">
            <select
              aria-label="Pilih surah"
              value={surah}
              onChange={(e) => {
                const nextSurah = Number(e.target.value);
                setSurah(nextSurah);
                if (viewMode === 'page') {
                  handleJumpBySurah(nextSurah, 1);
                } else {
                  const meta = surahs.find((s) => s.number === nextSurah);
                  setFromAyah(1);
                  setToAyah(meta ? Math.min(meta.numberOfAyahs, 7) : 7);
                }
              }}
              className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 py-2 text-sm text-white"
            >
              {surahs.length === 0 ? (
                <option value={1}>1. Al-Fatihah</option>
              ) : filteredSurahs.length === 0 ? (
                <option value={surah}>Tidak ada surah cocok</option>
              ) : (
                filteredSurahs.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.englishName} ({s.numberOfAyahs} ayat)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="sm:col-span-2">
            {viewMode === 'page' ? (
              <div className="flex items-center gap-1">
                <span className="text-xs font-semibold text-[#B8C2D6]">Hal.</span>
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={pageNum}
                  aria-label="Nomor halaman mushaf"
                  onChange={(e) => setPageNum(Number(e.target.value) || 1)}
                  onKeyDown={(e) => e.key === 'Enter' && loadMushafPage(pageNum)}
                  className="min-h-[44px] w-full rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-2 text-center text-sm text-white"
                />
                <button
                  type="button"
                  onClick={() => loadMushafPage(pageNum)}
                  className="min-h-[44px] rounded-[12px] bg-[#FFC928] px-3 text-xs font-extrabold text-[#0B1528]"
                >
                  Ke
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => loadRange()}
                disabled={loading}
                className="flex min-h-[44px] w-full items-center justify-center rounded-[12px] bg-[#FFC928] px-3 text-xs font-extrabold text-[#0B1528]"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : 'Muat'}
              </button>
            )}
          </div>
        </div>

        {/* Kontrol rentang khusus mode Per Ayat */}
        {viewMode === 'ayah' && practiceMode === 'tilawah' && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#B8C2D6]">
            <label className="flex items-center gap-1.5">
              <span>Dari Ayat:</span>
              <input
                type="number"
                min={1}
                value={fromAyah}
                onChange={(e) => setFromAyah(Number(e.target.value) || 1)}
                className="min-h-[38px] w-16 rounded-lg border border-[#2A3550] bg-[#0B1528] px-2 text-white"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>Sampai:</span>
              <input
                type="number"
                min={1}
                value={toAyah}
                onChange={(e) => setToAyah(Number(e.target.value) || 1)}
                className="min-h-[38px] w-16 rounded-lg border border-[#2A3550] bg-[#0B1528] px-2 text-white"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowArtiLocal((v) => !v)}
              aria-pressed={showArtiLocal}
              className={`min-h-[38px] rounded-lg border px-3 text-xs font-bold ${
                showArtiLocal
                  ? 'border-[#4EE6A8]/50 bg-[#4EE6A8]/15 text-[#4EE6A8]'
                  : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6]'
              }`}
            >
              Arti: {showArtiLocal ? 'Tampil' : 'Sembunyi'}
            </button>
          </div>
        )}

        {/* Qari & Warna Tajwid */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#2A3550] pt-3">
          <select
            aria-label="Qari Audio"
            value={qari}
            onChange={(e) => setQari(e.target.value as QariId)}
            className="min-h-[40px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 text-xs font-semibold text-[#FFC928]"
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
            aria-pressed={tajwidOn}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-[12px] border px-3 text-xs font-bold ${
              tajwidOn
                ? 'border-[#4EE6A8]/60 bg-[#4EE6A8]/15 text-[#4EE6A8]'
                : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6]'
            }`}
          >
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Warna Tajwid: {tajwidOn ? 'Aktif' : 'Mati'}</span>
          </button>
        </div>
          </div>
        )}

        {/* Panel Kontrol Khusus Hafalan / Tirukan / Rekam */}
        {practiceMode !== 'tilawah' && (
          <div className="mt-3 space-y-3 border-t border-[#2A3550] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {practiceMode === 'hafalan' && (
                <>
                  <select
                    aria-label="Pilih mesin pengenalan bacaan"
                    value={hafalanEngine}
                    disabled={listening || tilawaLoading}
                    onChange={(e) => setHafalanEngine(e.target.value as 'tilawa' | 'browser')}
                    className="min-h-[44px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-2.5 text-xs font-semibold text-[#4EE6A8]"
                  >
                    <option value="tilawa">Tilawa v6 (Koreksi Tajwid Offline)</option>
                    <option value="browser">Pelacak Kata Cepat (Browser)</option>
                  </select>

                  <button
                    type="button"
                    disabled={tilawaLoading}
                    onClick={() => {
                      if (hafalanEngine === 'tilawa') {
                        if (listening) stopTilawaHafalan();
                        else startTilawaHafalan();
                      } else {
                        if (listening) stopAll();
                        else startSpeechTracking();
                      }
                    }}
                    className={`flex min-h-[44px] items-center gap-1.5 rounded-[12px] px-4 text-xs font-extrabold ${
                      listening
                        ? 'animate-pulse bg-[#FF7A6B] text-[#0B1528]'
                        : 'bg-[#FFC928] text-[#0B1528]'
                    } disabled:opacity-60`}
                  >
                    {tilawaLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Memuat ({tilawaProgressPct}%)</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" aria-hidden="true" />
                        <span>{listening ? 'Selesai & Cek' : 'Mulai Baca Hafalan'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (pos < flatWords.length) {
                        const next = pos + 1;
                        setPos(next);
                        posRef.current = next;
                        setHelpedCount((c) => c + 1);
                      }
                    }}
                    disabled={pos >= flatWords.length}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#4EE6A8] bg-[#4EE6A8]/12 px-3 text-xs font-bold text-[#4EE6A8] disabled:opacity-40"
                  >
                    <Lightbulb className="h-4 w-4" aria-hidden="true" />
                    <span>Bantu 1 Kata</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeekAll((v) => !v)}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 text-xs font-bold text-white"
                  >
                    {peekAll ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    <span>{peekAll ? 'Sembunyikan' : 'Lihat Semua'}</span>
                  </button>
                </>
              )}

              {practiceMode === 'tirukan' && (
                <>
                  <select
                    aria-label="Cara lanjut ayat saat menirukan"
                    value={tirukanUseMic ? 'mic' : 'timed'}
                    disabled={tirukanActive}
                    onChange={(e) => setTirukanUseMic(e.target.value === 'mic')}
                    className="min-h-[44px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-2.5 text-xs font-semibold text-[#4EE6A8]"
                  >
                    <option value="timed">Jeda Otomatis 4 dtk (Tanpa Mic)</option>
                    <option value="mic">Tunggu Bacaan Mic</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      tirukanActive ? stopAll() : runTirukanStep(0, 1, !tirukanUseMic)
                    }
                    className={`flex min-h-[44px] items-center gap-1.5 rounded-[12px] px-4 text-xs font-extrabold ${
                      tirukanActive
                        ? 'bg-[#FF7A6B] text-[#0B1528]'
                        : 'bg-[#FFC928] text-[#0B1528]'
                    }`}
                  >
                    {tirukanActive ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    <span>{tirukanActive ? 'Hentikan' : 'Mulai Tirukan Qari'}</span>
                  </button>
                  {tirukanActive && tirukanRangeIdx + 1 < ayahRanges.length && (
                    <button
                      type="button"
                      onClick={() => runTirukanStep(tirukanRangeIdx + 1, 1, !tirukanUseMic)}
                      className="flex min-h-[44px] items-center gap-1 rounded-[12px] border border-[#FFC928]/50 bg-[#0B1528] px-3 text-xs font-bold text-[#FFC928]"
                    >
                      <span>Lewati →</span>
                    </button>
                  )}
                  <select
                    aria-label="Maksimal pengulangan per ayat"
                    value={maxRepeat}
                    onChange={(e) => setMaxRepeat(Number(e.target.value))}
                    className="min-h-[44px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-2.5 text-xs text-white"
                  >
                    <option value={1}>Ulang 1x</option>
                    <option value={3}>Ulang 3x</option>
                    <option value={5}>Ulang 5x</option>
                    <option value={0}>Sampai sesuai</option>
                  </select>
                </>
              )}

              {practiceMode === 'rekam' && (
                <button
                  type="button"
                  onClick={toggleRecording}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-[12px] px-4 text-xs font-extrabold ${
                    recording
                      ? 'animate-pulse bg-[#FF7A6B] text-[#0B1528]'
                      : 'bg-[#FFC928] text-[#0B1528]'
                  }`}
                >
                  {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{recording ? `Hentikan (${recordSeconds} dtk)` : 'Rekam Halaman Ini'}</span>
                </button>
              )}

              {(practiceMode === 'hafalan' || practiceMode === 'tirukan') && (
                <>
                  <select
                    aria-label="Ketelitian pelacak suara"
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="min-h-[44px] rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-2.5 text-xs text-white"
                  >
                    {SENSITIVITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        Ketelitian: {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => resetPracticeState()}
                    className="flex min-h-[44px] items-center gap-1 rounded-[12px] border border-[#2A3550] bg-[#0B1528] px-3 text-xs font-semibold text-[#B8C2D6]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ulangi</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={shareSetoranWhatsApp}
                className="flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#4EE6A8]/50 bg-[#4EE6A8]/12 px-3 text-xs font-bold text-[#4EE6A8]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bagikan WA</span>
              </button>
            </div>

            {recordedUrl && practiceMode === 'rekam' && (
              <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[#4EE6A8]/40 bg-[#0B1528] p-2.5">
                <audio controls src={recordedUrl} className="h-9 flex-1" />
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(recordedUrl);
                    setRecordedUrl(null);
                    setRecordSeconds(0);
                  }}
                  aria-label="Hapus rekaman"
                  className="p-2 text-[#FF7A6B]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {liveMsg && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-[12px] bg-[#0B1528] px-3.5 py-2.5 text-xs text-[#B8C2D6]"
              >
                {liveMsg}
              </p>
            )}

            {practiceMode === 'hafalan' && hafalanEngine === 'tilawa' && tilawaMistakes.length > 0 && (
              <div className="space-y-2 rounded-[14px] border border-[#FF7A6B]/40 bg-[#0B1528] p-3.5 text-xs">
                <div className="font-bold text-[#FF7A6B]">
                  Catatan Koreksi Tilawa ({deriveTilawaStatus(tilawaMistakes)} · {tilawaMistakes.length} temuan):
                </div>
                <ul className="space-y-1 text-[#B8C2D6]">
                  {tilawaMistakes.slice(0, 8).map((m) => (
                    <li key={m.id}>
                      • Ayat {m.location.ayah} (kata ke-{m.location.word}):{' '}
                      <strong className="text-white">{formatTilawaMistake(m)}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="mt-2 text-sm font-medium text-[#FF7A6B]">
            {errorMsg}
          </p>
        )}
        {tajwidNotice && (
          <p role="status" className="mt-1 text-xs text-[#FFC928]">
            {tajwidNotice}
          </p>
        )}
        {audioNotice && (
          <p role="status" className="mt-1 text-xs text-[#FF7A6B]">
            {audioNotice}
          </p>
        )}
      </div>

      {/* Panel Daftar Bookmark 3 Kelompok */}
      {bookmarkPanelOpen && (
        <section
          aria-label="Daftar Bookmark 3 Kelompok"
          className="rounded-[20px] border border-[#FFC928]/40 bg-[#111E36] p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[#FFC928]">Daftar Bookmark</h3>
            <button
              type="button"
              onClick={() => setBookmarkPanelOpen(false)}
              aria-label="Tutup daftar bookmark"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white/10 text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-3">
            {BOOKMARK_GROUPS.map((grp) => {
              const items = bookmarks.filter((b) => b.group === grp.id);
              return (
                <div key={grp.id}>
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${grp.badgeClass}`}>
                    {grp.label} ({items.length})
                  </span>
                  {items.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {items.map((b) => (
                        <div
                          key={`${b.surah}-${b.ayah}-${b.group}`}
                          className="flex items-center justify-between rounded-xl bg-[#0B1528] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleJumpBookmark(b)}
                            className="flex-1 text-left text-sm font-semibold text-white hover:text-[#FFC928]"
                          >
                            {b.surah}. {b.surahName} — Ayat {b.ayah}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveBookmark(b)}
                            aria-label="Hapus bookmark"
                            className="text-[#FF7A6B]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* === MUSHAF PER LEMBAR (KERTAS PUTIH/KREM #FFFDF4) === */}
      {(viewMode === 'page' || practiceMode !== 'tilawah') && (
        <section
          aria-label={`Halaman Mushaf ${pageNum}`}
          className="mushaf-paper mx-auto max-w-3xl rounded-[18px] border-[4px] border-double border-[#0F4C43] bg-[#FFFDF4] p-5 text-[#17302A] shadow-xl sm:p-8"
        >
          <div className="mb-4 flex items-center justify-between border-b border-[#0F4C43]/25 pb-2.5 text-xs font-bold text-[#0F4C43]">
            <span>Halaman {pageNum} / 604</span>
            <span>{ayahs[0] ? `${ayahs[0].surahNumber}. ${ayahs[0].surahEnglishName}` : ''}</span>
          </div>

          {loading ? (
            <div className="flex min-h-[280px] items-center justify-center gap-2 text-sm font-semibold text-[#0F4C43]">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              Memuat lembar mushaf...
            </div>
          ) : (
            <div
              dir="rtl"
              className="font-arabic text-justify text-[28px] leading-[2.45] text-[#17302A] [text-align-last:center] sm:text-[32px]"
            >
              {ayahs.map((item, idx) => {
                const isNewSurah = item.numberInSurah === 1;
                const showBasmalah = isNewSurah && item.surahNumber !== 1 && item.surahNumber !== 9;
                return (
                  <span key={`${item.surahNumber}-${item.numberInSurah}-${idx}`}>
                    {isNewSurah && (
                      <div className="my-4 rounded-xl border-[3px] border-double border-[#0F4C43] bg-[#F2F7F5] py-1.5 text-center text-2xl font-bold text-[#0F4C43]">
                        {item.surahArabicName}
                      </div>
                    )}
                    {showBasmalah && (
                      <div className="mb-3 text-center text-[26px] text-[#17302A]">
                        بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                      </div>
                    )}
                    {renderPageWords(item)}
                    <button
                      type="button"
                      onClick={() => playAyahAudio(item.surahNumber, item.numberInSurah)}
                      title={`Putar tilawah ${item.surahEnglishName} ayat ${item.numberInSurah}`}
                      className={`mx-1.5 inline-flex h-9 min-w-[36px] items-center justify-center rounded-full border-[2.5px] border-double px-1 text-[17px] leading-none transition ${
                        playingAyahKey === `${item.surahNumber}:${item.numberInSurah}`
                          ? 'border-[#0F4C43] bg-[#0F4C43] text-white'
                          : 'border-[#0F4C43]/70 text-[#0F4C43] hover:bg-[#0F4C43]/10'
                      }`}
                    >
                      {item.numberInSurah.toLocaleString('ar-EG')}
                    </button>{' '}
                  </span>
                );
              })}
            </div>
          )}

          {tajwidOn && (
            <div
              className="mt-6 flex flex-wrap justify-center gap-x-3 gap-y-1.5 border-t border-[#0F4C43]/20 pt-3 text-[11px] font-semibold text-[#17302A]"
              aria-label="Legenda warna tajwid"
            >
              {PAPER_LEGEND.map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#0F4C43]/20 pt-4">
            <button
              type="button"
              disabled={pageNum <= 1 || loading}
              onClick={() => loadMushafPage(pageNum - 1)}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#0F4C43]/40 bg-[#F2F7F5] px-4 text-xs font-bold text-[#0F4C43] hover:bg-[#E2EFEA] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
            <span className="text-xs font-extrabold text-[#0F4C43]">Hal. {pageNum}</span>
            <button
              type="button"
              disabled={pageNum >= 604 || loading}
              onClick={() => loadMushafPage(pageNum + 1)}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-[#0F4C43]/40 bg-[#F2F7F5] px-4 text-xs font-bold text-[#0F4C43] hover:bg-[#E2EFEA] disabled:opacity-40"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* === MODE PER AYAT (DENGAN TERJEMAHAN & BOOKMARK) === */}
      {viewMode === 'ayah' && practiceMode === 'tilawah' && (
        <div className="space-y-3">
          {ayahs.map((item) => {
            const key = `${item.surahNumber}:${item.numberInSurah}`;
            const saved = isAyahBookmarked(item.surahNumber, item.numberInSurah);
            const pickerOpen = pickingAyahKey === key;
            return (
              <article
                key={key}
                className="mushaf-paper rounded-[20px] border-[2px] border-[#0F4C43]/50 bg-[#FFFDF4] p-5 text-[#17302A]"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#0F4C43]/10 px-3 py-1 text-xs font-bold text-[#0F4C43]">
                    {item.surahEnglishName} : {item.numberInSurah}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPickingAyahKey(pickerOpen ? null : key)}
                      className={`flex min-h-[40px] items-center gap-1 rounded-xl border px-3 text-xs font-bold ${
                        saved
                          ? 'border-[#0F4C43] bg-[#0F4C43]/15 text-[#0F4C43]'
                          : 'border-[#0F4C43]/30 text-[#0F4C43]'
                      }`}
                    >
                      {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      <span>{saved ? 'Tersimpan' : 'Bookmark'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playAyahAudio(item.surahNumber, item.numberInSurah)}
                      className={`flex min-h-[40px] items-center gap-1 rounded-xl px-3.5 text-xs font-bold ${
                        playingAyahKey === key
                          ? 'bg-[#0F4C43] text-white'
                          : 'bg-[#0F4C43]/10 text-[#0F4C43] hover:bg-[#0F4C43]/20'
                      }`}
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>{playingAyahKey === key ? 'Hentikan' : 'Putar'}</span>
                    </button>
                  </div>
                </div>

                {pickerOpen && (
                  <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-[#0F4C43]/10 p-2.5">
                    <span className="text-xs font-semibold text-[#0F4C43]">Simpan ke:</span>
                    {BOOKMARK_GROUPS.map((grp) => {
                      const active = isAyahInGroup(item.surahNumber, item.numberInSurah, grp.id);
                      return (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => handleToggleBookmark(item, grp.id)}
                          className={`rounded-full border px-3 py-1 text-xs font-bold ${
                            active
                              ? 'border-[#0F4C43] bg-[#0F4C43] text-white'
                              : 'border-[#0F4C43]/40 text-[#0F4C43]'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {grp.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="font-arabic text-right text-3xl leading-[2.45] text-[#17302A]">
                  {renderPageWords(item)}
                </div>

                {showArtiLocal && item.indo && (
                  <p className="mt-3 border-t border-[#0F4C43]/15 pt-3 text-sm leading-relaxed text-[#2F4640]">
                    {item.indo}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Bar Kontrol Melayang di Bawah agar tombol selalu terjangkau tanpa scroll ke atas */}
      {practiceMode !== 'tilawah' && (
        <div className="fixed bottom-[68px] left-0 right-0 z-20 px-3 pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto max-w-3xl rounded-[18px] border border-[#FFC928]/40 bg-[#111E36]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1 truncate text-xs font-medium text-[#B8C2D6]">
                {liveMsg || 'Siap berlatih di halaman ini.'}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {practiceMode === 'hafalan' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (pos < flatWords.length) {
                          const next = pos + 1;
                          setPos(next);
                          posRef.current = next;
                          setHelpedCount((c) => c + 1);
                        }
                      }}
                      disabled={pos >= flatWords.length}
                      className="flex min-h-[40px] items-center gap-1 rounded-[12px] border border-[#4EE6A8]/60 bg-[#4EE6A8]/15 px-3 text-xs font-bold text-[#4EE6A8] disabled:opacity-40"
                    >
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bantu</span>
                    </button>
                    <button
                      type="button"
                      disabled={tilawaLoading}
                      onClick={() => {
                        if (hafalanEngine === 'tilawa') {
                          if (listening) stopTilawaHafalan();
                          else startTilawaHafalan();
                        } else {
                          if (listening) stopAll();
                          else startSpeechTracking();
                        }
                      }}
                      className={`flex min-h-[40px] items-center gap-1.5 rounded-[12px] px-3.5 text-xs font-extrabold ${
                        listening
                          ? 'animate-pulse bg-[#FF7A6B] text-[#0B1528]'
                          : 'bg-[#FFC928] text-[#0B1528]'
                      } disabled:opacity-60`}
                    >
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{listening ? 'Hentikan' : 'Mulai'}</span>
                    </button>
                  </>
                )}

                {practiceMode === 'tirukan' && (
                  <>
                    {tirukanActive && tirukanRangeIdx + 1 < ayahRanges.length && (
                      <button
                        type="button"
                        onClick={() => runTirukanStep(tirukanRangeIdx + 1, 1, !tirukanUseMic)}
                        className="flex min-h-[40px] items-center rounded-[12px] border border-[#FFC928]/60 bg-[#0B1528] px-3 text-xs font-bold text-[#FFC928]"
                      >
                        Lewati →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        tirukanActive ? stopAll() : runTirukanStep(0, 1, !tirukanUseMic)
                      }
                      className={`flex min-h-[40px] items-center gap-1.5 rounded-[12px] px-3.5 text-xs font-extrabold ${
                        tirukanActive
                          ? 'bg-[#FF7A6B] text-[#0B1528]'
                          : 'bg-[#FFC928] text-[#0B1528]'
                      }`}
                    >
                      {tirukanActive ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      <span>{tirukanActive ? 'Hentikan' : 'Mulai'}</span>
                    </button>
                  </>
                )}

                {practiceMode === 'rekam' && (
                  <button
                    type="button"
                    onClick={toggleRecording}
                    className={`flex min-h-[40px] items-center gap-1.5 rounded-[12px] px-3.5 text-xs font-extrabold ${
                      recording
                        ? 'animate-pulse bg-[#FF7A6B] text-[#0B1528]'
                        : 'bg-[#FFC928] text-[#0B1528]'
                    }`}
                  >
                    {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    <span>{recording ? `Stop (${recordSeconds}d)` : 'Rekam'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
