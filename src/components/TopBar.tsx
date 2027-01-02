import { Coins, UserCheck, ClipboardCheck } from 'lucide-react';
import type { AssessmentSession, StudentProfile } from '../types/quran';

interface TopBarProps {
  profile: StudentProfile;
  session: AssessmentSession;
  onOpenProfileModal: () => void;
  onOpenSessionModal: () => void;
}

export function TopBar({
  profile,
  session,
  onOpenProfileModal,
  onOpenSessionModal,
}: TopBarProps) {
  const isSekolah = (profile.mode || 'sekolah') === 'sekolah';
  const isPenilaian = isSekolah && session.mode === 'penilaian';

  return (
    <header className="sticky top-0 z-30 border-b border-[#2A3550] bg-[#0B1528]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={onOpenProfileModal}
          aria-label={`Ganti profil atau jalur belajar. Saat ini ${profile.name}`}
          className="interactive-card flex min-h-[48px] items-center gap-2.5 rounded-[14px] border border-[#2A3550] bg-[#111E36] px-3.5 py-2 text-left hover:border-[#FFC928]/60"
        >
          <UserCheck className="h-5 w-5 shrink-0 text-[#FFC928]" aria-hidden="true" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold leading-tight text-white">
              {profile.name}
            </div>
            <div className="text-xs leading-tight text-[#B8C2D6]">
              {isSekolah
                ? `Kelas ${profile.classNum}${profile.absentNum ? ` · Abs. ${profile.absentNum}` : ''}`
                : 'Belajar Mandiri'}
            </div>
          </div>
        </button>

        {isSekolah ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSessionModal}
              aria-label="Ubah antara sesi latihan dan sesi penilaian"
              className={`interactive-card flex min-h-[44px] items-center gap-1.5 rounded-[12px] border px-3 text-xs font-bold ${
                isPenilaian
                  ? 'border-[#FF7A6B] bg-[#FF7A6B]/15 text-[#FF7A6B]'
                  : 'border-[#4EE6A8]/40 bg-[#4EE6A8]/10 text-[#4EE6A8]'
              }`}
            >
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isPenilaian ? `Penilaian: ${session.kodeSesi}` : 'Mode Latihan'}
              </span>
              <span className="sm:hidden">{isPenilaian ? session.kodeSesi : 'Latihan'}</span>
            </button>

            <div
              className="flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[#FFC928]/35 bg-[#111E36] px-3 py-2 text-sm font-bold text-[#FFC928]"
              aria-label={`Total poin ${profile.points}`}
            >
              <Coins className="h-4 w-4" aria-hidden="true" />
              <span>{profile.points.toLocaleString('id-ID')}</span>
            </div>
          </div>
        ) : (
          <span className="rounded-full border border-[#4EE6A8]/40 bg-[#4EE6A8]/12 px-3 py-1 text-xs font-bold text-[#4EE6A8]">
            RihlahQu
          </span>
        )}
      </div>
    </header>
  );
}
