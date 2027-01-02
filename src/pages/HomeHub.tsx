import {
  Play,
  Brain,
  BookOpen,
  Gamepad2,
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
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[20px] border border-[#FFC928]/35 bg-[#111E36] shadow-xl">
        <img
          src="/bg_game.jpg"
          alt="Ilustrasi perjalanan malam RihlahQu menuju masjid"
          className="absolute inset-0 h-full w-full object-cover object-bottom opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1528]/95 via-[#0B1528]/85 to-[#0B1528]/60"
        />

        <div className="relative z-10 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <div className="text-xs font-bold uppercase tracking-widest text-[#FFC928]">
              RihlahQu · Kelas {profile.classNum}
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">
              Assalamu&apos;alaikum, {profile.name}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#B8C2D6] sm:text-base">
              Baca ayatnya dengan tartil, kenali hukum tajwidnya, lalu kuatkan hafalanmu di Arena.
            </p>
          </div>

          {lastPlayed && verses[lastPlayed.verseKey] ? (
            <button
              type="button"
              onClick={() => onStartVerse(lastPlayed.verseKey)}
              className="interactive-card flex min-h-[52px] shrink-0 items-center justify-between gap-3 rounded-[14px] bg-[#FFC928] px-5 py-3 text-left text-[#0B1528] shadow-lg hover:bg-[#ffd65a]"
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider opacity-80">
                  Lanjutkan
                </div>
                <div className="text-base font-extrabold">{lastPlayed.verseName}</div>
              </div>
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('rihlah')}
              className="interactive-card flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-[14px] bg-[#FFC928] px-5 py-3 text-base font-extrabold text-[#0B1528] shadow-lg hover:bg-[#ffd65a]"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>Mulai Berlatih</span>
            </button>
          )}
        </div>
      </section>

      {/* Kalender Belajar & Murajaah Pintar */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-[#FFC928]">
              <Calendar className="h-4 w-4" aria-hidden="true" /> Keaktifan 7 Hari
            </span>
            <span className="text-sm font-medium text-[#B8C2D6]">
              {studyDays.length} hari aktif
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center" role="list" aria-label="Aktivitas 7 hari terakhir">
            {last7Days.map((day, i) => (
              <div
                key={i}
                role="listitem"
                aria-label={`${day.label} tanggal ${day.date}: ${day.active ? 'aktif belajar' : 'belum belajar'}`}
                className={`flex flex-col items-center rounded-[12px] border py-2.5 text-sm ${
                  day.active
                    ? 'border-[#FFC928]/60 bg-[#FFC928]/15 text-[#FFC928]'
                    : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6]'
                }`}
              >
                <span className="text-xs opacity-85">{day.label}</span>
                <span className="mt-1 flex h-5 items-center justify-center font-bold">
                  {day.active ? (
                    <Star className="h-4 w-4 fill-[#FFC928] text-[#FFC928]" aria-hidden="true" />
                  ) : (
                    day.date
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
          <div>
            <span className="flex items-center gap-2 text-sm font-bold text-[#4EE6A8]">
              <Brain className="h-4 w-4" aria-hidden="true" /> Murajaah Pintar
            </span>
            <p className="mt-2 text-sm leading-relaxed text-[#B8C2D6]">
              {topMistake && verses[topMistake.verseKey]
                ? `Ayat yang perlu diulang: ${verses[topMistake.verseKey].nama} (${topMistake.count} kali perlu perbaikan).`
                : 'Belum ada ayat yang perlu diulang. Selesaikan satu sesi di Arena untuk memantau hafalanmu.'}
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
            className="interactive-card mt-4 min-h-[48px] w-full rounded-[14px] border border-[#4EE6A8] bg-[#4EE6A8]/12 py-2.5 text-sm font-bold text-[#4EE6A8] hover:bg-[#4EE6A8]/20"
          >
            {topMistake && verses[topMistake.verseKey] ? 'Ulangi Ayat Ini →' : 'Buka Arena →'}
          </button>
        </div>
      </section>

      {/* Fitur Utama */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#B8C2D6]">
          Menu Belajar
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('rihlah')}
            className="interactive-card flex flex-col items-start rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 text-left hover:border-[#FFC928]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFC928]/15 text-[#FFC928]">
              <Gamepad2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="mt-4 text-lg font-bold text-white">Arena: Peta &amp; Tajwid</div>
            <p className="mt-1 text-sm leading-relaxed text-[#B8C2D6]">
              Susun ayat bertahap dan tebak hukum tajwid untuk mengumpulkan bintang di Peta Rihlah.
            </p>
            <span className="mt-4 text-sm font-bold text-[#FFC928]">Buka Arena →</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mushaf')}
            className="interactive-card flex flex-col items-start rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 text-left hover:border-[#FFC928]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFC928]/15 text-[#FFC928]">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="mt-4 text-lg font-bold text-white">Mushaf &amp; Setoran</div>
            <p className="mt-1 text-sm leading-relaxed text-[#B8C2D6]">
              Baca per lembar dengan warna tajwid, dengarkan qari, atau uji hafalanmu langsung di halaman.
            </p>
            <span className="mt-4 text-sm font-bold text-[#FFC928]">Buka Mushaf →</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('laporan')}
            className="interactive-card flex flex-col items-start rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 text-left hover:border-[#4EE6A8]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4EE6A8]/15 text-[#4EE6A8]">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="mt-4 text-lg font-bold text-white">Laporan Belajar</div>
            <p className="mt-1 text-sm leading-relaxed text-[#B8C2D6]">
              Lihat ringkasan poin serta hari aktif dan kirimkan ke WhatsApp guru atau orang tua.
            </p>
            <span className="mt-4 text-sm font-bold text-[#4EE6A8]">Lihat Laporan →</span>
          </button>
        </div>
      </section>
    </div>
  );
}
