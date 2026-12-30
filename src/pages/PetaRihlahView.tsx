import { useState } from 'react';
import {
  Star,
  Compass,
  ChevronRight,
  Home,
  Sun,
  Trees,
  Landmark,
  Sparkles,
} from 'lucide-react';
import type { VerseData } from '../types/quran';
import type { StarProgressMap } from '../services/storage';

interface PetaRihlahViewProps {
  verses: Record<string, VerseData>;
  starsMap: StarProgressMap;
  defaultKelas?: 'Semua' | '7' | '8' | '9';
  onSelectRihlahStop: (verseKey: string) => void;
  onOpenTajwid: () => void;
}

const MILESTONES = [
  { label: 'Desa', icon: Home },
  { label: 'Padang', icon: Sun },
  { label: 'Oasis', icon: Trees },
  { label: 'Kota', icon: Landmark },
  { label: 'Masjid Agung', icon: Sparkles },
];

const OFFSETS = [
  'justify-start sm:pl-16',
  'justify-center',
  'justify-end sm:pr-16',
  'justify-center',
];

function StarsRow({ count }: { count: number }) {
  return (
    <div className="mt-1 flex items-center gap-0.5" aria-label={`${count} dari 3 bintang`}>
      {[1, 2, 3].map((s) => (
        <Star
          key={s}
          className={`h-3.5 w-3.5 ${
            s <= count ? 'fill-[#FFC928] text-[#FFC928]' : 'text-[#2A3550]'
          }`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function PetaRihlahView({
  verses,
  starsMap,
  defaultKelas = 'Semua',
  onSelectRihlahStop,
  onOpenTajwid,
}: PetaRihlahViewProps) {
  const [semesterFilter, setSemesterFilter] = useState<'Genap' | 'Gasal' | 'Semua'>('Genap');
  const [kelasFilter, setKelasFilter] = useState<'Semua' | '7' | '8' | '9'>(defaultKelas);

  const allEntries = Object.entries(verses);
  const filteredEntries = allEntries.filter(([, v]) => {
    const okSem = semesterFilter === 'Semua' || (v.semester || 'Gasal') === semesterFilter;
    const okKls = kelasFilter === 'Semua' || v.kelas.includes(kelasFilter);
    return okSem && okKls;
  });

  const totalPossible = allEntries.length * 3;
  const totalEarned = allEntries.reduce((sum, [k]) => sum + (starsMap[`rihlah:${k}`] || 0), 0);
  const progressRatio = totalPossible > 0 ? totalEarned / totalPossible : 0;
  const activeMilestoneIdx = Math.min(4, Math.floor(progressRatio * 4.99));

  return (
    <div className="space-y-4">
      <div className="rihlah-v2-card rounded-[20px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#FFC928]">
              <Compass className="h-4 w-4" aria-hidden="true" /> Peta &amp; Susun Ayat
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-white">Pilih Pos Petualangan</h2>
            <p className="mt-1 text-sm text-[#B8C2D6]">
              Klik salah satu pos untuk memulai alur 5 level Susun Ayat.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-[14px] border border-[#FFC928]/50 bg-[#0B1528]/90 px-4 py-2.5 shadow-[0_0_16px_rgba(255,201,40,0.18)]">
            <Star className="h-5 w-5 fill-[#FFC928] text-[#FFC928]" aria-hidden="true" />
            <div className="leading-tight">
              <div className="text-base font-extrabold text-[#FFC928]">
                {totalEarned} / {totalPossible}
              </div>
              <div className="text-xs text-[#B8C2D6]">Bintang</div>
            </div>
          </div>
        </div>

        {/* Jejak Perjalanan RihlahQu v2 (garis emas + ikon Al-Qur'an terbuka) */}
        <div className="mt-8 rounded-[16px] border border-[#D4AF37]/30 bg-[#050d1a]/65 px-5 pb-3 pt-10">
          <div className="relative flex items-center justify-between">
            <div
              aria-hidden="true"
              className="absolute left-4 right-4 top-3 h-[3px] rounded bg-white/20"
            />
            <div
              aria-hidden="true"
              className="rihlah-v2-line-fill absolute left-4 top-3 h-[3px] rounded"
              style={{ width: `calc(${(activeMilestoneIdx / 4) * 100}% - 2rem)` }}
            />
            {/* Ikon Al-Qur'an Terbuka (Musafir SVG dari rihlahqu-v2) */}
            <div
              aria-hidden="true"
              className="rihlah-v2-musafir pointer-events-none absolute -top-9 z-20 h-9 w-12"
              style={{ left: `${(activeMilestoneIdx / 4) * 100}%` }}
            >
              <svg
                viewBox="0 0 56 48"
                xmlns="http://www.w3.org/2000/svg"
                className="h-full w-full"
                style={{
                  filter: 'drop-shadow(0 0 8px rgba(212,175,55,0.85)) drop-shadow(0 2px 6px rgba(0,0,0,0.9))',
                }}
              >
                <path
                  d="M4 6 Q4 2 8 2 L26 2 L26 42 Q18 38 8 40 Q4 40 4 36 Z"
                  fill="#1a2a5e"
                  stroke="#D4AF37"
                  strokeWidth="1.2"
                />
                <path
                  d="M52 6 Q52 2 48 2 L30 2 L30 42 Q38 38 48 40 Q52 40 52 36 Z"
                  fill="#1a2a5e"
                  stroke="#D4AF37"
                  strokeWidth="1.2"
                />
                <rect x="25.5" y="1" width="5" height="43" rx="2.5" fill="#D4AF37" opacity="0.95" />
                <line x1="10" y1="12" x2="22" y2="12" stroke="#D4AF37" strokeWidth="1" opacity="0.7" />
                <line x1="10" y1="18" x2="22" y2="18" stroke="#D4AF37" strokeWidth="1" opacity="0.7" />
                <line x1="34" y1="12" x2="46" y2="12" stroke="#D4AF37" strokeWidth="1" opacity="0.7" />
                <line x1="34" y1="18" x2="46" y2="18" stroke="#D4AF37" strokeWidth="1" opacity="0.7" />
                <circle cx="28" cy="45" r="1.5" fill="#D4AF37" />
              </svg>
            </div>
            {MILESTONES.map((m, idx) => {
              const Icon = m.icon;
              const reached = idx < activeMilestoneIdx || (totalEarned > 0 && idx === 0);
              const current = idx === activeMilestoneIdx;
              return (
                <div key={m.label} className="relative z-10 flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition ${
                      current
                        ? 'scale-125 border-white bg-[#F5E6B4] text-[#0d0600] shadow-[0_0_14px_#fff]'
                        : reached
                          ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0d0600] shadow-[0_0_10px_#D4AF37]'
                          : 'border-[#D4AF37]/50 bg-[#0d0820] text-[#B8C2D6]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <span
                    className={`text-[10px] font-bold sm:text-xs ${
                      current ? 'text-[#F5E6B4]' : 'text-[#B8C2D6]'
                    }`}
                  >
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Filter Semester & Kelas */}
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#2A3550] pt-4">
          <div className="flex items-center gap-1.5" role="group" aria-label="Filter semester">
            {(['Genap', 'Gasal', 'Semua'] as const).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => setSemesterFilter(sem)}
                className={`min-h-[38px] rounded-full border px-3.5 text-xs font-bold transition ${
                  semesterFilter === sem
                    ? 'border-[#FFC928] bg-[#FFC928] text-[#0B1528]'
                    : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6] hover:text-white'
                }`}
              >
                {sem === 'Semua' ? 'Semua Semester' : `Sem. ${sem}`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Filter kelas">
            {(['Semua', '7', '8', '9'] as const).map((kls) => (
              <button
                key={kls}
                type="button"
                onClick={() => setKelasFilter(kls)}
                className={`min-h-[38px] rounded-full border px-3 text-xs font-bold transition ${
                  kelasFilter === kls
                    ? 'border-[#4EE6A8] bg-[#4EE6A8] text-[#0B1528]'
                    : 'border-[#2A3550] bg-[#0B1528] text-[#B8C2D6] hover:text-white'
                }`}
              >
                {kls === 'Semua' ? 'Semua Kelas' : `Kls ${kls}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Jalur Berliku Pos Ayat */}
      <section
        aria-label="Jalur Peta Rihlah"
        className="rihlah-v2-card relative overflow-hidden rounded-[20px] p-5 sm:p-6"
      >
        {filteredEntries.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#B8C2D6]">
            Belum ada ayat untuk kombinasi filter ini.
          </p>
        ) : (
          <div className="relative mx-auto max-w-2xl space-y-5 py-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-8 left-1/2 top-8 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-[#FFC928]/35"
            />
            {filteredEntries.map(([key, v], idx) => {
              const earned = starsMap[`rihlah:${key}`] || 0;
              const align = OFFSETS[idx % OFFSETS.length];
              return (
                <div key={key} className={`relative z-10 flex ${align}`}>
                  <button
                    type="button"
                    onClick={() => onSelectRihlahStop(key)}
                    className="interactive-card group flex w-full max-w-xs items-center gap-3.5 rounded-[18px] border border-[#FFC928]/35 bg-[#0B1528]/90 p-4 text-left shadow-[0_6px_0_#070f1d] hover:border-[#FFC928] hover:shadow-[0_0_20px_rgba(255,201,40,0.28)]"
                  >
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold ${
                        earned > 0
                          ? 'bg-[#FFC928] text-[#0B1528]'
                          : 'border border-[#FFC928]/40 bg-[#111E36] text-[#FFC928]'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold text-white group-hover:text-[#FFC928]">
                        {v.nama}
                      </div>
                      <div className="text-xs text-[#B8C2D6]">
                        Kls {v.kelas.join(', ')} · {v.semester || 'Gasal'}
                      </div>
                      <StarsRow count={earned} />
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#B8C2D6] group-hover:text-[#FFC928]" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Shortcut ke Detektif Tajwid */}
      <button
        type="button"
        onClick={onOpenTajwid}
        className="interactive-card flex w-full items-center justify-between gap-3 rounded-[20px] border border-[#4EE6A8]/40 bg-[#4EE6A8]/10 px-5 py-4 text-left hover:bg-[#4EE6A8]/15"
      >
        <div>
          <div className="text-sm font-extrabold text-[#4EE6A8]">Ingin latihan hukum tajwid?</div>
          <div className="text-xs text-[#B8C2D6]">
            Buka mini-game Detektif Tajwid (Ghunnah, Nun/Mim Mati, Hukum Mad, dll).
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-[#4EE6A8]" aria-hidden="true" />
      </button>
    </div>
  );
}
