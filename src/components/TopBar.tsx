import { Coins, UserCheck } from 'lucide-react';
import type { StudentProfile } from '../types/quran';

interface TopBarProps {
  profile: StudentProfile;
  onOpenProfileModal: () => void;
}

export function TopBar({ profile, onOpenProfileModal }: TopBarProps) {
  const isSekolah = (profile.mode || 'sekolah') === 'sekolah';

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
              {isSekolah ? `Siswa PAI · Kelas ${profile.classNum}` : 'Belajar Mandiri'}
            </div>
          </div>
        </button>

        {isSekolah ? (
          <div
            className="flex min-h-[48px] items-center gap-1.5 rounded-[14px] border border-[#FFC928]/35 bg-[#111E36] px-3.5 py-2 text-sm font-bold text-[#FFC928]"
            aria-label={`Total poin ${profile.points}`}
          >
            <Coins className="h-4 w-4" aria-hidden="true" />
            <span>{profile.points.toLocaleString('id-ID')}</span>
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
