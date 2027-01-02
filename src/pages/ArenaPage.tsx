import { useState } from 'react';
import { ArrowLeft, Map, Search } from 'lucide-react';
import type { AssessmentSession, StudentProfile, TajwidData, VerseData } from '../types/quran';
import { getStarProgress } from '../services/storage';
import { PetaRihlahView } from './PetaRihlahView';
import { RihlahGamePage } from './RihlahGamePage';
import { DetektifTajwidGame } from './DetektifTajwidGame';

interface ArenaPageProps {
  profile: StudentProfile;
  session: AssessmentSession;
  verses: Record<string, VerseData>;
  tajwidMap: Record<string, TajwidData>;
  initialVerseKey: string | null;
  showLatin: boolean;
  showArti: boolean;
  onAddPoints: (pts: number) => void;
}

type ArenaSubTab = 'peta' | 'tajwid';

export function ArenaPage({
  profile,
  session,
  verses,
  tajwidMap,
  initialVerseKey,
  showLatin,
  showArti,
  onAddPoints,
}: ArenaPageProps) {
  const [subTab, setSubTab] = useState<ArenaSubTab>('peta');
  const [activeVerseKey, setActiveVerseKey] = useState<string | null>(initialVerseKey);
  const [topicKey, setTopicKey] = useState<string | null>(null);
  const [starsMap, setStarsMap] = useState(() => getStarProgress(profile.name));

  const gradeChar = profile.classNum.charAt(0);
  const defaultKelas: 'Semua' | '7' | '8' | '9' =
    gradeChar === '7' || gradeChar === '8' || gradeChar === '9' ? gradeChar : 'Semua';

  const refreshStars = () => setStarsMap(getStarProgress(profile.name));

  return (
    <div className="relative -mx-4 -mt-5 min-h-[calc(100vh-8rem)] overflow-hidden px-4 pb-28 pt-5">
      {/* Latar Asli RihlahQu v2 (.bg-layer-sky + overlay 0.35) */}
      <div
        aria-hidden="true"
        className="rihlah-v2-bg pointer-events-none fixed inset-0 z-0"
      />

      <div className="relative z-10 space-y-4">
        {/* Navigasi 2 Sub-mode Arena */}
        <div
          role="tablist"
          aria-label="Mode Arena"
          className="rihlah-v2-card grid grid-cols-2 gap-2 rounded-[18px] p-1.5"
        >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'peta'}
          onClick={() => {
            refreshStars();
            setSubTab('peta');
          }}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] px-3 text-sm font-bold transition ${
            subTab === 'peta'
              ? 'bg-[#FFC928] text-[#0B1528]'
              : 'text-[#B8C2D6] hover:bg-white/5 hover:text-white'
          }`}
        >
          <Map className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Peta &amp; Susun Ayat</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'tajwid'}
          onClick={() => {
            refreshStars();
            setSubTab('tajwid');
          }}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] px-3 text-sm font-bold transition ${
            subTab === 'tajwid'
              ? 'bg-[#FFC928] text-[#0B1528]'
              : 'text-[#B8C2D6] hover:bg-white/5 hover:text-white'
          }`}
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Detektif Tajwid</span>
        </button>
      </div>

      {subTab === 'peta' && !activeVerseKey && (
        <PetaRihlahView
          verses={verses}
          starsMap={starsMap}
          defaultKelas={defaultKelas}
          onSelectRihlahStop={(key) => setActiveVerseKey(key)}
          onOpenTajwid={() => {
            refreshStars();
            setSubTab('tajwid');
          }}
        />
      )}

      {subTab === 'peta' && activeVerseKey && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              refreshStars();
              setActiveVerseKey(null);
            }}
            className="interactive-card inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] border border-[#2A3550] bg-[#111E36] px-3.5 text-xs font-bold text-[#B8C2D6] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Peta Rihlah</span>
          </button>

          <RihlahGamePage
            key={activeVerseKey}
            profile={profile}
            session={session}
            verses={verses}
            initialVerseKey={activeVerseKey}
            showLatin={showLatin}
            showArti={showArti}
            onAddPoints={onAddPoints}
          />
        </div>
      )}

      {subTab === 'tajwid' && (
        <DetektifTajwidGame
          key={topicKey || 'default'}
          profile={profile}
          session={session}
          tajwidMap={tajwidMap}
          initialTopicKey={topicKey}
          onAddPoints={onAddPoints}
          onBackToMap={() => {
            refreshStars();
            setTopicKey(null);
            setSubTab('peta');
          }}
          onStarsUpdated={refreshStars}
        />
      )}
      </div>
    </div>
  );
}
