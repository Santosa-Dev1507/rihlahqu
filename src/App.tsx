import { useEffect, useState } from 'react';
import curriculumRaw from './data/pai-curriculum.json';
import type { AppTab, StudentProfile, TajwidData, VerseData } from './types/quran';
import {
  getActiveProfile,
  getSavedProfiles,
  saveActiveProfile,
} from './services/storage';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { HomeHub } from './pages/HomeHub';
import { MushafPage } from './pages/MushafPage';
import { ArenaPage } from './pages/ArenaPage';
import { SetorHafalanPage } from './pages/SetorHafalanPage';
import { LaporanPage } from './pages/LaporanPage';

const CURRICULUM = curriculumRaw as {
  DATA_AYAT: Record<string, VerseData>;
  DATA_TAJWID: Record<string, TajwidData>;
};
const VERSES = CURRICULUM.DATA_AYAT;
const TAJWID = CURRICULUM.DATA_TAJWID;

export function App() {
  const [profile, setProfile] = useState<StudentProfile>(() => getActiveProfile());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [showLatin, setShowLatin] = useState(true);
  const [showArti, setShowArti] = useState(true);
  const [rihlahVerseKey, setRihlahVerseKey] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newClass, setNewClass] = useState('7A');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    if (!profileModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileModalOpen]);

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
    const trimmed = newName.trim();
    if (!trimmed) {
      setNameError('Tulis nama siswa terlebih dahulu.');
      return;
    }
    const next: StudentProfile = { name: trimmed, classNum: newClass, points: 0 };
    setProfile(next);
    saveActiveProfile(next);
    setNewName('');
    setNameError('');
    setProfileModalOpen(false);
  };

  const savedProfiles = getSavedProfiles();

  return (
    <div className="min-h-screen bg-[#0B1528] text-white">
      <TopBar
        profile={profile}
        showLatin={showLatin}
        showArti={showArti}
        onToggleLatin={() => setShowLatin((v) => !v)}
        onToggleArti={() => setShowArti((v) => !v)}
        onOpenProfileModal={() => {
          setNameError('');
          setProfileModalOpen(true);
        }}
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
          <ArenaPage
            profile={profile}
            verses={VERSES}
            tajwidMap={TAJWID}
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setProfileModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-modal-title"
            className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#101e36] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="profile-modal-title" className="text-lg font-extrabold text-amber-200">
              Profil Siswa
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              Pilih namamu atau buat profil baru agar poin dan riwayat belajarmu tidak tertukar.
            </p>

            {savedProfiles.length > 0 && (
              <div className="mt-4">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                  Profil Tersimpan
                </div>
                <div className="flex flex-wrap gap-2">
                  {savedProfiles.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => {
                        setProfile(p);
                        saveActiveProfile(p);
                        setProfileModalOpen(false);
                      }}
                      className="interactive-card min-h-[44px] rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-sm font-semibold text-amber-100 hover:bg-amber-500/25"
                    >
                      {p.name} ({p.classNum})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleCreateProfile} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="profile-name-input"
                  className="mb-1.5 block text-sm font-semibold text-slate-200"
                >
                  Nama Lengkap Siswa
                </label>
                <input
                  id="profile-name-input"
                  type="text"
                  placeholder="Contoh: Ahmad Fauzan"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3.5 py-2 text-sm text-white placeholder:text-slate-400"
                />
                {nameError && (
                  <p role="alert" className="mt-1.5 text-sm font-medium text-rose-400">
                    {nameError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-class-select"
                  className="mb-1.5 block text-sm font-semibold text-slate-200"
                >
                  Kelas
                </label>
                <select
                  id="profile-class-select"
                  value={newClass}
                  onChange={(e) => setNewClass(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a1628] px-3.5 py-2 text-sm text-white"
                >
                  <option value="7A">Kelas 7A</option>
                  <option value="7B">Kelas 7B</option>
                  <option value="8A">Kelas 8A</option>
                  <option value="8B">Kelas 8B</option>
                  <option value="9A">Kelas 9A</option>
                  <option value="9B">Kelas 9B</option>
                </select>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="interactive-card min-h-[44px] flex-1 rounded-xl border border-white/20 py-2.5 text-sm font-bold text-slate-200 hover:bg-white/10"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="interactive-card min-h-[44px] flex-1 rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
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
