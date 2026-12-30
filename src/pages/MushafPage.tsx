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
} from 'lucide-react';
import type { BookmarkGroup, MushafBookmark, QariId } from '../types/quran';
import { QARI_OPTIONS, getEveryAyahUrl, getWordAudioUrl } from '../services/audio';
import {
  TAJWID_LEGEND_ITEMS,
  parseTajweedWords,
  type TajwidSegment,
} from '../services/tajwid';
import { getBookmarks, removeBookmark, toggleBookmark } from '../services/storage';
import { useWakeLock } from '../hooks/useWakeLock';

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
  tajwidWords: TajwidSegment[][] | null;
}

interface MushafPageProps {
  showArti: boolean;
}

const BOOKMARK_GROUPS: Array<{ id: BookmarkGroup; label: string; badgeClass: string }> = [
  { id: 'hafalan', label: 'Hafalan', badgeClass: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200' },
  { id: 'murajaah', label: "Muraja'ah", badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-200' },
  { id: 'terakhir', label: 'Terakhir dibaca', badgeClass: 'border-sky-400/50 bg-sky-500/15 text-sky-200' },
];

export function MushafPage({ showArti }: MushafPageProps) {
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
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState('');

  const [bookmarks, setBookmarks] = useState<MushafBookmark[]>(() => getBookmarks());
  const [bookmarkPanelOpen, setBookmarkPanelOpen] = useState(false);
  const [pickingAyah, setPickingAyah] = useState<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  useWakeLock(playingAyah !== null || playingWord !== null);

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

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        String(s.number) === q ||
        s.englishName.toLowerCase().replace(/[^a-z0-9]/g, '').includes(q)
    );
  }, [surahs, searchQuery]);

  const currentSurahName = useMemo(() => {
    const found = surahs.find((s) => s.number === surah);
    return found ? found.englishName : surah === 1 ? 'Al-Fatihah' : `Surah ${surah}`;
  }, [surahs, surah]);

  const loadRange = async (targetSurah = surah, targetFrom = fromAyah, targetTo = toAyah) => {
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
        const uList = textRes.data[0].ayahs || [];
        const iList = textRes.data[1].ayahs || [];
        const tList = tajwidRes?.code === 200 && Array.isArray(tajwidRes.data?.ayahs)
          ? tajwidRes.data.ayahs
          : null;

        if (!tList) {
          setTajwidNotice('Data warna tajwid resmi sedang tidak tersedia; teks tetap ditampilkan.');
        }

        const merged: AyahItem[] = uList.map(
          (u: { numberInSurah: number; text: string }, idx: number) => {
            let arab = u.text.trim();
            if (targetSurah !== 1 && targetSurah !== 9 && u.numberInSurah === 1) {
              arab = arab.replace(/^بِسْمِ\s+ٱ?للَّهِ\s+ٱ?لرَّحْمَٰنِ\s+ٱ?لرَّحِيمِ\s*/u, '');
            }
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
              if (parsed.length > 0) {
                tajwidWords = parsed;
              }
            }

            return {
              numberInSurah: u.numberInSurah,
              arab,
              indo: iList[idx]?.text || '',
              tajwidWords,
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
    loadRange(1, 1, 7);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
    }
    setPlayingAyah(null);
    setPlayingWord(null);
  };

  const playAyahAudio = (ayahNum: number) => {
    if (playingAyah === ayahNum) {
      stopAudio();
      return;
    }
    stopAudio();
    setAudioNotice('');
    const audio = new Audio(getEveryAyahUrl(qari, surah, ayahNum));
    audioRef.current = audio;
    setPlayingAyah(ayahNum);
    audio.onended = () => setPlayingAyah(null);
    audio.onerror = () => {
      setPlayingAyah(null);
      setAudioNotice('Audio ayat gagal diputar. Periksa koneksi internet.');
    };
    audio.play().catch(() => setPlayingAyah(null));
  };

  const playWordAudio = (ayahNum: number, wordIdx0: number) => {
    const key = `${ayahNum}:${wordIdx0}`;
    if (playingWord === key) {
      stopAudio();
      return;
    }
    stopAudio();
    setAudioNotice('');
    const audio = new Audio(getWordAudioUrl(surah, ayahNum, wordIdx0 + 1));
    audioRef.current = audio;
    setPlayingWord(key);
    audio.onended = () => setPlayingWord(null);
    audio.onerror = () => {
      setPlayingWord(null);
      setAudioNotice('Audio kata ini gagal diputar. Coba putar tilawah satu ayat penuh.');
    };
    audio.play().catch(() => setPlayingWord(null));
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && filteredSurahs.length > 0) {
      const target = filteredSurahs[0];
      setSurah(target.number);
      const nextTo = Math.min(target.numberOfAyahs, 7);
      setFromAyah(1);
      setToAyah(nextTo);
      loadRange(target.number, 1, nextTo);
    }
  };

  const handleToggleBookmark = (ayahNum: number, group: BookmarkGroup) => {
    const updated = toggleBookmark(surah, currentSurahName, ayahNum, group);
    setBookmarks(updated);
  };

  const handleRemoveBookmark = (b: MushafBookmark) => {
    const updated = removeBookmark(b.surah, b.ayah, b.group);
    setBookmarks(updated);
  };

  const handleJumpBookmark = (b: MushafBookmark) => {
    const meta = surahs.find((s) => s.number === b.surah);
    const maxAyah = meta ? meta.numberOfAyahs : b.ayah;
    const nextTo = Math.min(maxAyah, b.ayah + 6);
    setSurah(b.surah);
    setFromAyah(b.ayah);
    setToAyah(nextTo);
    setBookmarkPanelOpen(false);
    loadRange(b.surah, b.ayah, nextTo);
  };

  const isAyahBookmarked = (ayahNum: number) =>
    bookmarks.some((b) => b.surah === surah && b.ayah === ayahNum);

  const isAyahInGroup = (ayahNum: number, group: BookmarkGroup) =>
    bookmarks.some((b) => b.surah === surah && b.ayah === ayahNum && b.group === group);

  return (
    <div className="space-y-4 pb-28">
      <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-amber-200">Mushaf &amp; Warna Tajwid</h2>
            <p className="mt-1 text-sm text-slate-300">
              Cari surah, ketuk <strong className="text-white">kata Arab</strong> untuk mendengar pelafalan per kata, atau simpan ke bookmark.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBookmarkPanelOpen((v) => !v)}
            aria-expanded={bookmarkPanelOpen}
            className="interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            <span>Bookmark ({bookmarks.length})</span>
          </button>
        </div>

        {/* Pencarian Surah */}
        <div className="mt-4">
          <label htmlFor="mushaf-search" className="sr-only">
            Cari nama atau nomor surah
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="mushaf-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Cari nama atau nomor surah (mis. Yasin atau 36), lalu Enter"
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="mushaf-surah" className="mb-1 block text-xs font-semibold text-slate-300">
              Surah
            </label>
            <select
              id="mushaf-surah"
              value={surah}
              onChange={(e) => {
                const nextSurah = Number(e.target.value);
                setSurah(nextSurah);
                const meta = surahs.find((s) => s.number === nextSurah);
                if (meta) {
                  setFromAyah(1);
                  setToAyah(Math.min(meta.numberOfAyahs, 7));
                }
              }}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-sm text-white"
            >
              {surahs.length === 0 ? (
                <option value={1}>1. Al-Fatihah</option>
              ) : filteredSurahs.length === 0 ? (
                <option value={surah}>Tidak ada surah yang cocok</option>
              ) : (
                filteredSurahs.map((s) => (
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
              onClick={() => loadRange()}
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

        {tajwidNotice && (
          <p role="status" className="mt-2 text-xs text-amber-200/90">
            {tajwidNotice}
          </p>
        )}

        {audioNotice && (
          <p role="status" className="mt-2 text-xs text-rose-300">
            {audioNotice}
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
            className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-white/10 pt-3"
            aria-label="Keterangan warna tajwid"
          >
            {TAJWID_LEGEND_ITEMS.map((item) => (
              <span
                key={item.cls}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0a1628] px-2.5 py-1 text-xs font-medium text-slate-200"
              >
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
      </div>

      {/* Panel Daftar Bookmark 3 Kelompok */}
      {bookmarkPanelOpen && (
        <section
          aria-label="Daftar Bookmark 3 Kelompok"
          className="rounded-2xl border border-amber-500/30 bg-[#101e36] p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-extrabold text-amber-200">Daftar Bookmark</h3>
            <button
              type="button"
              onClick={() => setBookmarkPanelOpen(false)}
              aria-label="Tutup daftar bookmark"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4">
            {BOOKMARK_GROUPS.map((grp) => {
              const items = bookmarks.filter((b) => b.group === grp.id);
              return (
                <div key={grp.id}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${grp.badgeClass}`}>
                      {grp.label} ({items.length})
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Belum ada ayat disimpan di kelompok {grp.label}.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {items.map((b) => (
                        <div
                          key={`${b.surah}-${b.ayah}-${b.group}`}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#0a1628] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleJumpBookmark(b)}
                            className="flex-1 text-left text-sm font-semibold text-white hover:text-amber-300"
                          >
                            {b.surah}. {b.surahName} — Ayat {b.ayah}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveBookmark(b)}
                            aria-label={`Hapus bookmark ${b.surahName} ayat ${b.ayah} dari ${grp.label}`}
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/20"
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

      {/* Daftar Ayat */}
      <div className="space-y-3">
        {ayahs.map((item) => {
          const saved = isAyahBookmarked(item.numberInSurah);
          const pickerOpen = pickingAyah === item.numberInSurah;
          return (
            <article
              key={item.numberInSurah}
              className="rounded-2xl border border-white/10 bg-[#101e36] p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-amber-500/20 px-3 py-1 text-sm font-bold text-amber-300">
                  Ayat {item.numberInSurah}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickingAyah(pickerOpen ? null : item.numberInSurah)}
                    aria-label={`Bookmark ayat ${item.numberInSurah}`}
                    aria-expanded={pickerOpen}
                    className={`interactive-card flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold ${
                      saved
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {saved ? (
                      <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{saved ? 'Tersimpan' : 'Bookmark'}</span>
                  </button>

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
                    <span>{playingAyah === item.numberInSurah ? 'Hentikan' : 'Putar Tilawah'}</span>
                  </button>
                </div>
              </div>

              {pickerOpen && (
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0a1628] p-3">
                  <span className="text-xs font-semibold text-slate-300">Simpan ke:</span>
                  {BOOKMARK_GROUPS.map((grp) => {
                    const active = isAyahInGroup(item.numberInSurah, grp.id);
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => handleToggleBookmark(item.numberInSurah, grp.id)}
                        className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-bold transition ${
                          active
                            ? grp.badgeClass
                            : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {grp.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Teks Arab per kata (bisa diketuk untuk audio wbw) */}
              <div
                className="font-arabic text-right text-3xl leading-[2.45] text-white"
                aria-label={`Teks Arab ayat ${item.numberInSurah}. Ketuk kata untuk mendengar audio per kata.`}
              >
                {item.tajwidWords && tajwidOn
                  ? item.tajwidWords.map((segs, wIdx) => {
                      const wordKey = `${item.numberInSurah}:${wIdx}`;
                      const active = playingWord === wordKey;
                      return (
                        <button
                          key={wIdx}
                          type="button"
                          onClick={() => playWordAudio(item.numberInSurah, wIdx)}
                          title="Ketuk untuk mendengar pelafalan kata ini"
                          className={`mx-1 inline-block rounded-lg px-1 transition ${
                            active
                              ? 'bg-emerald-500/25 ring-1 ring-emerald-400'
                              : 'hover:bg-white/10'
                          }`}
                        >
                          {segs.map((seg, sIdx) => (
                            <span key={sIdx} className={seg.code ? `tq-${seg.code}` : undefined}>
                              {seg.text}
                            </span>
                          ))}
                        </button>
                      );
                    })
                  : item.arab
                      .split(/\s+/)
                      .filter(Boolean)
                      .map((w, wIdx) => {
                        const wordKey = `${item.numberInSurah}:${wIdx}`;
                        const active = playingWord === wordKey;
                        return (
                          <button
                            key={wIdx}
                            type="button"
                            onClick={() => playWordAudio(item.numberInSurah, wIdx)}
                            title="Ketuk untuk mendengar pelafalan kata ini"
                            className={`mx-1 inline-block rounded-lg px-1 transition ${
                              active
                                ? 'bg-emerald-500/25 ring-1 ring-emerald-400'
                                : 'hover:bg-white/10'
                            }`}
                          >
                            {w}
                          </button>
                        );
                      })}
              </div>

              {showArti && item.indo && (
                <p className="mt-3 border-t border-white/10 pt-3 text-sm leading-relaxed text-slate-200">
                  {item.indo}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
