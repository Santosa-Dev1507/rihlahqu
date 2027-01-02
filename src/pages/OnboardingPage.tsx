import { useState } from 'react';
import { BookOpen, GraduationCap, ArrowRight } from 'lucide-react';
import type { StudentProfile, UserMode } from '../types/quran';

interface OnboardingPageProps {
  onComplete: (profile: StudentProfile) => void;
}

export function OnboardingPage({ onComplete }: OnboardingPageProps) {
  const [selectedMode, setSelectedMode] = useState<UserMode | null>(null);
  const [name, setName] = useState('');
  const [classNum, setClassNum] = useState('7A');
  const [absentNum, setAbsentNum] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMode) return;

    const trimmed = name.trim();
    const trimmedAbs = absentNum.trim();
    if (selectedMode === 'sekolah' && !trimmed) {
      setErrorMsg('Tulis nama siswa terlebih dahulu.');
      return;
    }
    if (selectedMode === 'sekolah' && !trimmedAbs) {
      setErrorMsg('Tulis nomor absen agar data kelas tidak tertukar.');
      return;
    }

    onComplete({
      name: trimmed || "Sahabat Qur'an",
      classNum: selectedMode === 'sekolah' ? classNum : '-',
      absentNum: selectedMode === 'sekolah' ? trimmedAbs : '',
      points: 0,
      mode: selectedMode,
    });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B1528] px-4 py-10 text-white">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center">
          <span className="inline-block rounded-full border border-[#FFC928]/40 bg-[#FFC928]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-[#FFC928]">
            RihlahQu
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
            Pilih Jalur Belajarmu
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#B8C2D6] sm:text-base">
            Tampilan akan menyesuaikan kebutuhanmu — kamu tetap bisa mengganti jalur kapan saja lewat tombol Profil.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setSelectedMode('mandiri');
              setErrorMsg('');
            }}
            aria-pressed={selectedMode === 'mandiri'}
            className={`interactive-card flex flex-col items-start rounded-[20px] border p-5 text-left transition ${
              selectedMode === 'mandiri'
                ? 'border-[#4EE6A8] bg-[#4EE6A8]/12 ring-2 ring-[#4EE6A8]/40'
                : 'border-[#2A3550] bg-[#111E36] hover:border-[#4EE6A8]/60'
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4EE6A8]/15 text-[#4EE6A8]">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-white">Belajar Mandiri</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#B8C2D6]">
              Baca Mushaf lengkap dengan warna tajwid, audio per kata, dan latihan hafalan tanpa menu kelas sekolah.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedMode('sekolah');
              setErrorMsg('');
            }}
            aria-pressed={selectedMode === 'sekolah'}
            className={`interactive-card flex flex-col items-start rounded-[20px] border p-5 text-left transition ${
              selectedMode === 'sekolah'
                ? 'border-[#FFC928] bg-[#FFC928]/12 ring-2 ring-[#FFC928]/40'
                : 'border-[#2A3550] bg-[#111E36] hover:border-[#FFC928]/60'
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFC928]/15 text-[#FFC928]">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold text-white">Siswa PAI Sekolah</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#B8C2D6]">
              Belajar ayat PAI SMP lewat Peta Rihlah, Susun Ayat, Detektif Tajwid, dan pintasan materi Bab 6 sesuai kelasmu.
            </p>
          </button>
        </div>

        {selectedMode && (
          <form
            onSubmit={handleSubmit}
            className="rounded-[20px] border border-[#2A3550] bg-[#111E36] p-5 space-y-4"
          >
            <div>
              <label htmlFor="onboard-name" className="mb-1.5 block text-xs font-semibold text-[#B8C2D6]">
                {selectedMode === 'sekolah' ? 'Nama Siswa' : 'Nama Panggilan (opsional)'}
              </label>
              <input
                id="onboard-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={selectedMode === 'sekolah' ? 'Contoh: Ahmad Fauzan' : "Contoh: Sahabat Qur'an"}
                className="min-h-[48px] w-full rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-3.5 text-sm text-white placeholder:text-[#B8C2D6]/60"
              />
              {errorMsg && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[#FF7A6B]">
                  {errorMsg}
                </p>
              )}
            </div>

            {selectedMode === 'sekolah' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="onboard-class" className="mb-1.5 block text-xs font-semibold text-[#B8C2D6]">
                    Kelas SMP
                  </label>
                  <select
                    id="onboard-class"
                    value={classNum}
                    onChange={(e) => setClassNum(e.target.value)}
                    className="min-h-[48px] w-full rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-3.5 text-sm text-white"
                  >
                    {['7A', '7B', '7C', '8A', '8B', '8C', '9A', '9B', '9C'].map((c) => (
                      <option key={c} value={c}>
                        Kelas {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="onboard-absent" className="mb-1.5 block text-xs font-semibold text-[#B8C2D6]">
                    No. Absen
                  </label>
                  <input
                    id="onboard-absent"
                    type="number"
                    min={1}
                    max={45}
                    value={absentNum}
                    onChange={(e) => {
                      setAbsentNum(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="Contoh: 12"
                    className="min-h-[48px] w-full rounded-[14px] border border-[#2A3550] bg-[#0B1528] px-3.5 text-sm text-white placeholder:text-[#B8C2D6]/60"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className="interactive-card flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#FFC928] text-sm font-extrabold text-[#0B1528] hover:bg-[#ffd65a]"
            >
              <span>
                {selectedMode === 'mandiri' ? 'Masuk ke Mushaf' : 'Mulai Belajar PAI'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
