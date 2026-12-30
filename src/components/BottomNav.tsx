import { Home, BookOpenText, Gamepad2, BarChart3 } from 'lucide-react';
import type { AppTab, UserMode } from '../types/quran';

interface BottomNavProps {
  activeTab: AppTab;
  mode: UserMode;
  onSelectTab: (tab: AppTab) => void;
}

const SEKOLAH_NAV: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'mushaf', label: 'Mushaf', icon: BookOpenText },
  { id: 'rihlah', label: 'Arena', icon: Gamepad2 },
  { id: 'laporan', label: 'Laporan', icon: BarChart3 },
];

const MANDIRI_NAV: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'mushaf', label: 'Mushaf', icon: BookOpenText },
  { id: 'laporan', label: 'Laporan', icon: BarChart3 },
];

export function BottomNav({ activeTab, mode, onSelectTab }: BottomNavProps) {
  const items = mode === 'mandiri' ? MANDIRI_NAV : SEKOLAH_NAV;

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#2A3550] bg-[#111E36]/95 backdrop-blur-md"
    >
      <div
        className={`mx-auto grid max-w-5xl px-2 pb-[env(safe-area-inset-bottom)] ${
          mode === 'mandiri' ? 'grid-cols-2' : 'grid-cols-4'
        }`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 py-2 font-semibold transition ${
                active ? 'text-[#FFC928]' : 'text-[#B8C2D6] hover:text-white'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[3px] w-10 rounded-full bg-[#FFC928]"
                />
              )}
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate text-xs sm:text-sm">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
