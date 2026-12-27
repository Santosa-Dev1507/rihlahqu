import { useState } from 'react';
import curriculumRaw from './data/pai-curriculum.json';
import type { AppTab, StudentProfile, VerseData } from './types/quran';
import {
  getActiveProfile,
  getSavedProfiles,
  saveActiveProfile,
} from './services/storage';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { HomeHub } from './pages/HomeHub';
import { MushafPage } from './pages/MushafPage';
import { RihlahGamePage } from './pages/RihlahGamePage';
import { SetorHafalanPage } from './pages/SetorHafalanPage';
import { LaporanPage } from './pages/LaporanPage';

const VERSES = (curriculumRaw as { DATA_AYAT: Record<string, VerseData> }).DATA_AYAT;

export function App() {
  const [profile, setProfile] = useState<StudentProfile>(() => getActiveProfile());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [showLatin, setShowLatin] = useState(true);
  const [showArti, setShowArti] = useState(true);
  const [rihlahVerseKey, setRihlahVerseKey] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newClass, setNewClass] = useState('7A');

  const handleAddPoints = (pts: number) => {
    const updated = { ...profile, points: profile.points + pts };
    setProfile(updated);
    saveActiveProfile(updated);
  };

  const handleStartVerse = (verseKey: string) => {
    setRihlahVerseKey(verseKey);
    setActiveTab('rihlah');
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const next: StudentProfile = { name: newName.trim(), classNum: newClass, points: 0 };
    setProfile(next);
    saveActiveProfile(next);
    setNewName('');
    setProfileModalOpen(false);
  };

  const savedProfiles = getSavedProfiles();

  return (
    <div className="min-h-screen bg-[#0a1628] text-white">
      <TopBar
        profile={profile}
        showLatin={showLatin}
        showArti={showArti}
        onToggleLatin={() => setShowLatin((v) => !v)}
        onToggleArti={() => setShowArti((v) => !v)}
        onOpenProfileModal={() => setProfileModalOpen(true)}
      />

      <main className="mx-auto max-w-5xl px-4 pt-5">
        {activeTab === 'home' && (
          <HomeHub
            profile={profile}
            verses={VERSES}
            onNavigate={setActiveTab}
            onStartVerse={handleStartVerse}
          />
        )}
        {activeTab === 'mushaf' && <MushafPage showArti={showArti} />}
        {activeTab === 'rihlah' && (
          <RihlahGamePage
            profile={profile}
            verses={VERSES}
            initialVerseKey={rihlahVerseKey}
            showLatin={showLatin}
            showArti={showArti}
            onAddPoints={handleAddPoints}
          />
        )}
        {activeTab === 'setor' && <SetorHafalanPage verses={VERSES} />}
        {activeTab === 'laporan' && <LaporanPage profile={profile} />}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#101e36] p-5">
            <h3 className="text-base font-extrabold text-amber-200">Pilih atau Buat Profil Siswa</h3>
            {savedProfiles.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {savedProfiles.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setProfile(p);
                      saveActiveProfile(p);
                      setProfileModalOpen(false);
                    }}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-100"
                  >
                    {p.name} ({p.classNum})
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleCreateProfile} className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="Nama lengkap siswa..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-xs text-white"
              />
              <select
                value={newClass}
                onChange={(e) => setNewClass(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0a1628] px-3 py-2 text-xs text-white"
              >
                <option value="7A">Kelas 7A</option>
                <option value="7B">Kelas 7B</option>
                <option value="8A">Kelas 8A</option>
                <option value="8B">Kelas 8B</option>
                <option value="9A">Kelas 9A</option>
                <option value="9B">Kelas 9B</option>
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="flex-1 rounded-xl border border-white/15 py-2 text-xs font-bold text-slate-300"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-amber-500 py-2 text-xs font-extrabold text-slate-950"
                >
                  Simpan Profil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
