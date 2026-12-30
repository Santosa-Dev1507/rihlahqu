import { Coins, Languages, BookOpen, UserCheck } from 'lucide-react';
import type { StudentProfile } from '../types/quran';

interface TopBarProps {
  profile: StudentProfile;
  showLatin: boolean;
  showArti: boolean;
  onToggleLatin: () => void;
  onToggleArti: () => void;
  onOpenProfileModal: () => void;
}

export function TopBar({
  profile,
  showLatin,
  showArti,
  onToggleLatin,
  onToggleArti,
  onOpenProfileModal,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#2A3550] bg-[#0B1528]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={onOpenProfileModal}
          aria-label={`Ganti profil siswa. Saat ini ${profile.name}, kelas ${profile.classNum}`}
          className="interactive-card flex min-h-[48px] items-center gap-2.5 rounded-[14px] border border-[#2A3550] bg-[#111E36] px-3 py-2 text-left hover:border-[#FFC928]/60"
        >
          <UserCheck className="h-5 w-5 shrink-0 text-[#FFC928]" aria-hidden="true" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold leading-tight text-white">
              {profile.name}
            </div>
            <div className="text-xs leading-tight text-[#B8C2D6]">Kelas {profile.classNum}</div>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLatin}
            aria-pressed={showLatin}
            aria-label={showLatin ? 'Sembunyikan teks Latin' : 'Tampilkan teks Latin'}
            className={`interactive-card flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-[14px] border px-3 py-2 text-sm font-semibold ${
              showLatin
                ? 'border-[#FFC928]/60 bg-[#FFC928]/15 text-[#FFC928]'
                : 'border-[#2A3550] bg-[#111E36] text-[#B8C2D6]'
            }`}
          >
            <Languages className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Latin</span>
          </button>

          <button
            type="button"
            onClick={onToggleArti}
            aria-pressed={showArti}
            aria-label={showArti ? 'Sembunyikan arti ayat' : 'Tampilkan arti ayat'}
            className={`interactive-card flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-[14px] border px-3 py-2 text-sm font-semibold ${
              showArti
                ? 'border-[#FFC928]/60 bg-[#FFC928]/15 text-[#FFC928]'
                : 'border-[#2A3550] bg-[#111E36] text-[#B8C2D6]'
            }`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Arti</span>
          </button>

          <div
            className="flex min-h-[48px] items-center gap-1.5 rounded-[14px] border border-[#FFC928]/35 bg-[#111E36] px-3 py-2 text-sm font-bold text-[#FFC928]"
            aria-label={`Total poin ${profile.points}`}
          >
            <Coins className="h-4 w-4" aria-hidden="true" />
            <span>{profile.points.toLocaleString('id-ID')}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
