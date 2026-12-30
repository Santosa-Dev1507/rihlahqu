import { useState } from 'react';
import { Map, Gamepad2, Search } from 'lucide-react';
import type { StudentProfile, TajwidData, VerseData } from '../types/quran';
import { getStarProgress } from '../services/storage';
import { PetaRihlahView } from './PetaRihlahView';
import { RihlahGamePage } from './RihlahGamePage';
import { DetektifTajwidGame } from './DetektifTajwidGame';

interface ArenaPageProps {
  profile: StudentProfile;
  verses: Record<string, VerseData>;
  tajwidMap: Record<string, TajwidData>;
  initialVerseKey: string | null;
  showLatin: boolean;
  showArti: boolean;
  onAddPoints: (pts: number) => void;
}

type ArenaSubTab = 'peta' | 'susun' | 'tajwid';

export function ArenaPage({
  profile,
  verses,
  tajwidMap,
  initialVerseKey,
  showLatin,
  showArti,
  onAddPoints,
}: ArenaPageProps) {
  const [subTab, setSubTab] = useState<ArenaSubTab>(initialVerseKey ? 'susun' : 'peta');
  const [verseKey, setVerseKey] = useState<string | null>(initialVerseKey);
  const [topicKey, setTopicKey] = useState<string | null>(null);
  const [starsMap, setStarsMap] = useState(() => getStarProgress(profile.name));

  const refreshStars = () => setStarsMap(getStarProgress(profile.name));

  const handleSelectRihlahStop = (key: string) => {
    setVerseKey(key);
    setSubTab('susun');
  };

  const handleSelectTajwidStop = (key: string) => {
    setTopicKey(key);
    setSubTab('tajwid');
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Navigasi Sub-mode Arena */}
      <div
        role="tablist"
        aria-label="Mode Arena"
        className="grid grid-cols-3 gap-2 rounded-[18px] border border-[#2A3550] bg-[#111E36] p-1.5"
      >
        {(
          [
            { id: 'peta', label: 'Peta Rihlah', icon: Map },
            { id: 'susun', label: 'Susun Ayat', icon: Gamepad2 },
            { id: 'tajwid', label: 'Detektif Tajwid', icon: Search },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (item.id === 'peta') refreshStars();
                setSubTab(item.id);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] px-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? 'bg-[#FFC928] text-[#0B1528]'
                  : 'text-[#B8C2D6] hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'peta' && (
        <PetaRihlahView
          verses={verses}
          tajwidMap={tajwidMap}
          starsMap={starsMap}
          onSelectRihlahStop={handleSelectRihlahStop}
          onSelectTajwidStop={handleSelectTajwidStop}
        />
      )}

      {subTab === 'susun' && (
        <RihlahGamePage
          key={verseKey || 'default'}
          profile={profile}
          verses={verses}
          initialVerseKey={verseKey}
          showLatin={showLatin}
          showArti={showArti}
          onAddPoints={onAddPoints}
        />
      )}

      {subTab === 'tajwid' && (
        <DetektifTajwidGame
          key={topicKey || 'default'}
          profile={profile}
          tajwidMap={tajwidMap}
          initialTopicKey={topicKey}
          onAddPoints={onAddPoints}
          onBackToMap={() => {
            refreshStars();
            setSubTab('peta');
          }}
          onStarsUpdated={refreshStars}
        />
      )}
    </div>
  );
}
