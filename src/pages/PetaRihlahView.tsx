import { Star, BookOpenCheck, Search, Compass } from 'lucide-react';
import type { TajwidData, VerseData } from '../types/quran';
import type { StarProgressMap } from '../services/storage';

interface PetaRihlahViewProps {
  verses: Record<string, VerseData>;
  tajwidMap: Record<string, TajwidData>;
  starsMap: StarProgressMap;
  onSelectRihlahStop: (verseKey: string) => void;
  onSelectTajwidStop: (topicKey: string) => void;
}

const OFFSETS = ['justify-start pl-4 sm:pl-14', 'justify-center', 'justify-end pr-4 sm:pr-14', 'justify-center'];

function StarsRow({ count }: { count: number }) {
  return (
    <div className="mt-1.5 flex items-center justify-center gap-0.5" aria-label={`${count} dari 3 bintang`}>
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
  tajwidMap,
  starsMap,
  onSelectRihlahStop,
  onSelectTajwidStop,
}: PetaRihlahViewProps) {
  const verseEntries = Object.entries(verses);
  const tajwidEntries = Object.entries(tajwidMap);

  const totalPossible = (verseEntries.length + tajwidEntries.length) * 3;
  const totalEarned =
    verseEntries.reduce((sum, [k]) => sum + (starsMap[`rihlah:${k}`] || 0), 0) +
    tajwidEntries.reduce((sum, [k]) => sum + (starsMap[`tajwid:${k}`] || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header Peta */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#FFC928]">
            <Compass className="h-4 w-4" aria-hidden="true" /> Peta Rihlah
          </div>
          <h2 className="mt-1 text-xl font-extrabold text-white">Pilih Pos Petualanganmu</h2>
          <p className="mt-1 text-sm text-[#B8C2D6]">
            Ikuti jalur ayat dan jalur tajwid untuk mengumpulkan bintang di setiap pos.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-[14px] border border-[#FFC928]/40 bg-[#0B1528] px-4 py-2.5">
          <Star className="h-5 w-5 fill-[#FFC928] text-[#FFC928]" aria-hidden="true" />
          <div className="leading-tight">
            <div className="text-base font-extrabold text-[#FFC928]">
              {totalEarned} / {totalPossible}
            </div>
            <div className="text-xs text-[#B8C2D6]">Bintang</div>
          </div>
        </div>
      </div>

      {/* Dua Jalur Berdampingan di Desktop, Bertumpuk di HP */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Jalur Rihlah */}
        <section
          aria-label="Jalur Rihlah Susun Ayat"
          className="relative overflow-hidden rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5"
        >
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFC928]/15 text-[#FFC928]">
                <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">Jalur Rihlah</h3>
                <p className="text-xs text-[#B8C2D6]">Susun Ayat 5 Level</p>
              </div>
            </div>
            <span className="rounded-full bg-[#FFC928]/15 px-2.5 py-1 text-xs font-bold text-[#FFC928]">
              {verseEntries.length} Pos
            </span>
          </div>

          <div className="relative space-y-5 py-2">
            {/* Garis penghubung halus */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-8 left-1/2 top-8 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-[#2A3550]"
            />
            {verseEntries.map(([key, v], idx) => {
              const earned = starsMap[`rihlah:${key}`] || 0;
              const align = OFFSETS[idx % OFFSETS.length];
              return (
                <div key={key} className={`relative z-10 flex ${align}`}>
                  <button
                    type="button"
                    onClick={() => onSelectRihlahStop(key)}
                    className="interactive-card group flex w-56 items-center gap-3 rounded-[18px] border border-[#2A3550] bg-[#0B1528] p-3.5 text-left shadow-[0_6px_0_#070f1d] hover:border-[#FFC928]"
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
                        {v.kelas.join(', ')}
                      </div>
                      <StarsRow count={earned} />
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Jalur Tajwid */}
        <section
          aria-label="Jalur Tajwid Detektif Tajwid"
          className="relative overflow-hidden rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5"
        >
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4EE6A8]/15 text-[#4EE6A8]">
                <Search className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">Jalur Tajwid</h3>
                <p className="text-xs text-[#B8C2D6]">Mini-game Detektif Tajwid</p>
              </div>
            </div>
            <span className="rounded-full bg-[#4EE6A8]/15 px-2.5 py-1 text-xs font-bold text-[#4EE6A8]">
              {tajwidEntries.length} Pos
            </span>
          </div>

          <div className="relative space-y-5 py-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-8 left-1/2 top-8 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-[#2A3550]"
            />
            {tajwidEntries.map(([key, t], idx) => {
              const earned = starsMap[`tajwid:${key}`] || 0;
              const align = OFFSETS[(idx + 2) % OFFSETS.length];
              return (
                <div key={key} className={`relative z-10 flex ${align}`}>
                  <button
                    type="button"
                    onClick={() => onSelectTajwidStop(key)}
                    className="interactive-card group flex w-56 items-center gap-3 rounded-[18px] border border-[#2A3550] bg-[#0B1528] p-3.5 text-left shadow-[0_6px_0_#070f1d] hover:border-[#4EE6A8]"
                  >
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold ${
                        earned > 0
                          ? 'bg-[#4EE6A8] text-[#0B1528]'
                          : 'border border-[#4EE6A8]/40 bg-[#111E36] text-[#4EE6A8]'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-extrabold text-white group-hover:text-[#4EE6A8]">
                        {t.topik}
                      </div>
                      <div className="text-xs text-[#B8C2D6]">
                        {t.kelas} · {t.soal.length} soal
                      </div>
                      <StarsRow count={earned} />
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
