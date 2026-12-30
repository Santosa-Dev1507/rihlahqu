import {
  Play,
  Brain,
  BookOpen,
  Gamepad2,
  Mic,
  Calendar,
  Compass,
  Star,
} from 'lucide-react';
import type { AppTab, StudentProfile, VerseData } from '../types/quran';
import { getLastPlayed, getStudyDays, getTopMistake } from '../services/storage';

interface HomeHubProps {
  profile: StudentProfile;
  verses: Record<string, VerseData>;
  onNavigate: (tab: AppTab) => void;
  onStartVerse: (verseKey: string) => void;
}

export function HomeHub({ profile, verses, onNavigate, onStartVerse }: HomeHubProps) {
  const lastPlayed = getLastPlayed(profile.name);
  const topMistake = getTopMistake(profile.name);
  const studyDays = getStudyDays(profile.name);
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  const last7Days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const iso = d.toISOString().slice(0, 10);
    return {
      label: dayNames[d.getDay()],
      date: d.getDate(),
      active: studyDays.includes(iso),
    };
  });

  return (
    <div className="space-y-6 pb-28">
      {/* Hero Banner with RihlahQu Key Art */}
      <section className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-[#101e36] shadow-xl">
        <img
          src="/bg_game.jpg"
          alt="Ilustrasi perjalanan malam RihlahQu menuju masjid"
          className="absolute inset-0 h-full w-full object-cover object-bottom opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0a1628]/95 via-[#0a1628]/85 to-[#0a1628]/60"
        />

        <div className="relative z-10 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
              RihlahQu Hub
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">
              Assalamu&apos;alaikum, {profile.name}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-200 sm:text-base">
              Baca ayat dengan tartil, kenali hukum tajwidnya, lalu kuatkan hafalan lewat permainan Susun Ayat.
            </p>
          </div>

          {lastPlayed && verses[lastPlayed.verseKey] ? (
            <button
              type="button"
              onClick={() => onStartVerse(lastPlayed.verseKey)}
              className="interactive-card flex min-h-[52px] shrink-0 items-center justify-between gap-3 rounded-xl bg-amber-400 px-5 py-3 text-left text-slate-950 shadow-lg hover:bg-amber-300"
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider opacity-80">
                  Lanjut Terakhir
                </div>
                <div className="text-base font-extrabold">{lastPlayed.verseName}</div>
              </div>
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('rihlah')}
              className="interactive-card flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-base font-extrabold text-slate-950 shadow-lg hover:bg-amber-300"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>Mulai Susun Ayat</span>
            </button>
          )}
        </div>
      </section>

      {/* Kalender Belajar & Murajaah Pintar */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-amber-500/20 bg-[#101e36] p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-amber-300">
              <Calendar className="h-4 w-4" aria-hidden="true" /> Kalender Belajar 7 Hari
            </span>
            <span className="text-sm font-medium text-slate-200">
              {studyDays.length} hari aktif
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center" role="list" aria-label="Aktivitas 7 hari terakhir">
            {last7Days.map((day, i) => (
              <div
                key={i}
                role="listitem"
                aria-label={`${day.label} tanggal ${day.date}: ${day.active ? 'aktif belajar' : 'belum belajar'}`}
                className={`flex flex-col items-center rounded-xl border py-2.5 text-sm ${
                  day.active
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-[#0a1628]/70 text-slate-300'
                }`}
              >
                <span className="text-xs opacity-85">{day.label}</span>
                <span className="mt-1 flex h-5 items-center justify-center font-bold">
                  {day.active ? (
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  ) : (
                    day.date
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-amber-500/20 bg-[#101e36] p-5">
          <div>
            <span className="flex items-center gap-2 text-sm font-bold text-emerald-300">
              <Brain className="h-4 w-4" aria-hidden="true" /> Murajaah Pintar
            </span>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {topMistake && verses[topMistake.verseKey]
                ? `Ayat yang perlu diulang: ${verses[topMistake.verseKey].nama} (${topMistake.count} kali salah).`
                : 'Belum ada catatan kesalahan. Mulai satu sesi Susun Ayat untuk melacak ayat yang perlu diulang.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (topMistake && verses[topMistake.verseKey]) {
                onStartVerse(topMistake.verseKey);
              } else {
                onNavigate('rihlah');
              }
            }}
            className="interactive-card mt-4 min-h-[44px] w-full rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2.5 text-sm font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            {topMistake && verses[topMistake.verseKey] ? 'Ulangi Ayat Ini →' : 'Pilih Ayat →'}
          </button>
        </div>
      </section>

      {/* Fitur Utama */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
          Mode Pembelajaran
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('rihlah')}
            className="interactive-card flex flex-col items-start rounded-2xl border border-amber-500/30 bg-[#101e36] p-5 text-left hover:border-amber-400"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Gamepad2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="mt-4 text-lg font-bold text-white">Arena: Peta Rihlah &amp; Tajwid</div>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">
              Jelajahi Peta Rihlah, selesaikan Susun Ayat 5 level, dan mainkan Detektif Tajwid untuk meraih bintang.
            </p>
            <span className="mt-4 text-sm font-bold text-amber-300">Buka Arena →</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mushaf')}
            className="interactive-card flex flex-col items-start rounded-2xl border border-amber-500/20 bg-[#101e36] p-5 text-left hover:border-amber-400/70"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="mt-4 text-lg font-bold text-white">Mushaf &amp; Warna Tajwid</div>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">
              Baca 114 surah lengkap dengan penanda warna tajwid dan audio Syaikh Al-Husary Muallim.
            </p>
            <span className="mt-4 text-sm font-bold text-amber-300">Buka Mushaf →</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('setor')}
            className="interactive-card flex flex-col items-start rounded-2xl border border-amber-500/20 bg-[#101e36] p-5 text-left hover:border-amber-400/70"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Mic className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="mt-4 text-lg font-bold text-white">Setor Hafalan Suara</div>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">
              Pratinjau ruang latihan setoran mandiri sebelum kamu menyetorkan bacaan ke guru PAI.
            </p>
            <span className="mt-4 text-sm font-bold text-emerald-300">Buka Setor Hafalan →</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('laporan')}
            className="interactive-card flex w-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#101e36] p-5 text-left hover:border-amber-400/50 sm:col-span-2 lg:col-span-3"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5 text-amber-300">
                <Compass className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="text-base font-bold text-white">Laporan Belajar</div>
                <p className="mt-0.5 text-sm text-slate-300">
                  Ringkasan poin dan hari aktif yang siap dikirim ke WhatsApp guru atau orang tua.
                </p>
              </div>
            </div>
            <span className="shrink-0 text-sm font-bold text-amber-300">Lihat →</span>
          </button>
        </div>
      </section>
    </div>
  );
}
