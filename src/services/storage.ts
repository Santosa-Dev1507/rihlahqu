import type { BookmarkGroup, MushafBookmark, StudentProfile } from '../types/quran';

const PROFILE_KEY = 'espema_active_profile';
const PROFILES_LIST_KEY = 'espema_profiles_list';
const DAYS_PREFIX = 'espema_days_';
const MISTAKES_PREFIX = 'espema_mistakes_';
const LAST_PREFIX = 'espema_last_';
const BOOKMARKS_KEY = 'espema_mushaf_bookmarks';

export function hasSavedActiveProfile(): boolean {
  try {
    return localStorage.getItem(PROFILE_KEY) !== null;
  } catch {
    return false;
  }
}

export function getStudentKey(profile: Pick<StudentProfile, 'name' | 'classNum' | 'absentNum' | 'mode'>): string {
  if ((profile.mode || 'sekolah') === 'mandiri') {
    return `mandiri_${profile.name.trim().toLowerCase() || 'tamu'}`;
  }
  const abs = (profile.absentNum || '').trim();
  if (abs) return `${profile.classNum.trim().toUpperCase()}|${abs}`;
  return `${profile.classNum.trim().toUpperCase()}|${profile.name.trim().toLowerCase()}`;
}

export function getActiveProfile(): StudentProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudentProfile;
      return {
        ...parsed,
        absentNum: parsed.absentNum || '',
        mode: parsed.mode || 'sekolah',
      };
    }
  } catch {
    // ignore parse errors
  }
  return { name: 'Tamu', classNum: '7A', absentNum: '', points: 0, mode: 'sekolah' };
}

export function saveActiveProfile(profile: StudentProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  const key = getStudentKey(profile);
  const list = getSavedProfiles().filter((p) => getStudentKey(p) !== key);
  list.unshift(profile);
  localStorage.setItem(PROFILES_LIST_KEY, JSON.stringify(list.slice(0, 8)));
}

export function getSavedProfiles(): StudentProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_LIST_KEY);
    if (raw) return JSON.parse(raw) as StudentProfile[];
  } catch {
    // ignore
  }
  return [];
}

export function recordStudyDay(name: string): void {
  const today = new Date().toISOString().slice(0, 10);
  const key = `${DAYS_PREFIX}${name}`;
  const days: string[] = JSON.parse(localStorage.getItem(key) || '[]');
  if (!days.includes(today)) {
    days.push(today);
    localStorage.setItem(key, JSON.stringify(days.slice(-30)));
  }
}

export function getStudyDays(name: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(`${DAYS_PREFIX}${name}`) || '[]') as string[];
  } catch {
    return [];
  }
}

export function recordMistake(name: string, verseKey: string): void {
  const key = `${MISTAKES_PREFIX}${name}`;
  const map: Record<string, number> = JSON.parse(localStorage.getItem(key) || '{}');
  map[verseKey] = (map[verseKey] || 0) + 1;
  localStorage.setItem(key, JSON.stringify(map));
}

export function getTopMistake(name: string): { verseKey: string; count: number } | null {
  try {
    const map: Record<string, number> = JSON.parse(
      localStorage.getItem(`${MISTAKES_PREFIX}${name}`) || '{}'
    );
    const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
    if (entries.length > 0) return { verseKey: entries[0][0], count: entries[0][1] };
  } catch {
    // ignore
  }
  return null;
}

export function saveLastPlayed(name: string, verseKey: string, verseName: string): void {
  localStorage.setItem(
    `${LAST_PREFIX}${name}`,
    JSON.stringify({ verseKey, verseName, timestamp: Date.now() })
  );
}

export function getLastPlayed(name: string): { verseKey: string; verseName: string } | null {
  try {
    const raw = localStorage.getItem(`${LAST_PREFIX}${name}`);
    return raw ? (JSON.parse(raw) as { verseKey: string; verseName: string }) : null;
  } catch {
    return null;
  }
}

export function getBookmarks(): MushafBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as MushafBookmark[]) : [];
  } catch {
    return [];
  }
}

export function toggleBookmark(
  surah: number,
  surahName: string,
  ayah: number,
  group: BookmarkGroup
): MushafBookmark[] {
  const list = getBookmarks();
  const idx = list.findIndex((b) => b.surah === surah && b.ayah === ayah && b.group === group);
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift({ surah, surahName, ayah, group, savedAt: Date.now() });
  }
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
  return list;
}

export function removeBookmark(surah: number, ayah: number, group: BookmarkGroup): MushafBookmark[] {
  const list = getBookmarks().filter(
    (b) => !(b.surah === surah && b.ayah === ayah && b.group === group)
  );
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
  return list;
}

const STARS_PREFIX = 'espema_stars_';

export type StarProgressMap = Record<string, number>;

export function getStarProgress(profileName: string): StarProgressMap {
  try {
    const raw = localStorage.getItem(`${STARS_PREFIX}${profileName}`);
    return raw ? (JSON.parse(raw) as StarProgressMap) : {};
  } catch {
    return {};
  }
}

export function saveStopStars(
  profileName: string,
  track: 'rihlah' | 'tajwid',
  stopId: string,
  stars: number
): StarProgressMap {
  const map = getStarProgress(profileName);
  const key = `${track}:${stopId}`;
  map[key] = Math.max(map[key] || 0, Math.min(3, Math.max(1, stars)));
  localStorage.setItem(`${STARS_PREFIX}${profileName}`, JSON.stringify(map));
  return map;
}

export function mergeStarProgress(profileName: string, serverStars: StarProgressMap): StarProgressMap {
  const local = getStarProgress(profileName);
  const merged: StarProgressMap = { ...local };
  for (const [k, v] of Object.entries(serverStars)) {
    merged[k] = Math.max(merged[k] || 0, Number(v) || 0);
  }
  localStorage.setItem(`${STARS_PREFIX}${profileName}`, JSON.stringify(merged));
  return merged;
}
