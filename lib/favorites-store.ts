import { favoriteError, favoriteKey, type Favorite, type FavoriteTarget } from './favorites';

type Snapshot = { userId: string | null; items: Favorite[]; ready: boolean; loading: boolean; error: string; pending: string[] };
type Result = { saved: boolean; error?: string } | null;
type API = { read: (userId: string) => Promise<Favorite[]>; write: (userId: string, target: FavoriteTarget, saved: boolean) => Promise<void> };
const empty = (): Snapshot => ({ userId: null, items: [], ready: false, loading: false, error: '', pending: [] });

/** One account's state; late network responses can never replace a newer account. */
export function createFavoritesStore(api: API) {
  let state = empty();
  let revision = 0;
  let ownerEpoch = 0;
  const listeners = new Set<() => void>();
  const emit = (patch: Partial<Snapshot>) => { state = { ...state, ...patch }; listeners.forEach((listener) => listener()); };
  const reload = async () => {
    const userId = state.userId;
    if (!userId || state.pending.length) return;
    const request = ++revision;
    emit({ loading: !state.ready });
    try {
      const items = await api.read(userId);
      if (request === revision && state.userId === userId) emit({ items, ready: true, loading: false, error: '' });
    } catch (error) {
      if (request === revision && state.userId === userId) emit({ loading: false, error: favoriteError(error) });
    }
  };
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    setOwner(userId: string | null) {
      if (state.userId === userId) return;
      revision++;
      ownerEpoch++;
      state = { ...empty(), userId };
      listeners.forEach((listener) => listener());
      if (userId) void reload();
    },
    reload,
    async toggle(target: FavoriteTarget): Promise<Result> {
      const userId = state.userId, key = favoriteKey(target);
      const epoch = ownerEpoch;
      if (!userId || state.loading || state.pending.includes(key)) return null;
      if (!state.ready) { void reload(); return { saved: false, error: state.error || '찜 목록을 불러오는 중입니다. 잠시 후 다시 눌러 주세요.' }; }
      const previous = state.items.find((item) => favoriteKey(item) === key);
      const saved = !previous;
      revision++; // Invalidate reads started before this optimistic change.
      emit({ items: saved ? [{ ...target, createdAt: new Date().toISOString() }, ...state.items] : state.items.filter((item) => favoriteKey(item) !== key), pending: [...state.pending, key] });
      try {
        await api.write(userId, target, saved);
        if (state.userId !== userId || epoch !== ownerEpoch) return null;
        emit({ pending: state.pending.filter((item) => item !== key) });
        return { saved };
      } catch (error) {
        if (state.userId !== userId || epoch !== ownerEpoch) return null;
        const others = state.items.filter((item) => favoriteKey(item) !== key);
        emit({ items: previous ? [...others, previous].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : others, pending: state.pending.filter((item) => item !== key) });
        return { saved: !saved, error: favoriteError(error) };
      }
    },
  };
}
