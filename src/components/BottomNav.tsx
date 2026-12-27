import { Home, BookOpenText, Gamepad2, Mic, BarChart3 } from 'lucide-react';
import type { AppTab } from '../types/quran';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'mushaf', label: 'Mushaf', icon: BookOpenText },
  { id: 'rihlah', label: 'Susun Ayat', icon: Gamepad2 },
  { id: 'setor', label: 'Setor AI', icon: Mic },
  { id: 'laporan', label: 'Laporan', icon: BarChart3 },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-amber-500/20 bg-[#0a1628]/95 backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-5 px-2 pb-[env(safe-area-inset-bottom)]">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 py-2 font-semibold transition ${
                active ? 'text-amber-300' : 'text-slate-300 hover:text-white'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-10 rounded-full bg-amber-400"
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
