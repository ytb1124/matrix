import type { SupabaseClient } from '@supabase/supabase-js';

export type FavoriteKind = 'venue' | 'engineer';
export type FavoriteTarget = { kind: FavoriteKind; id: string };
export type Favorite = FavoriteTarget & { createdAt: string };
export const favoriteKey = ({ kind, id }: FavoriteTarget) => `${kind}:${id}`;
const sources = {
  venue: { table: 'venue_favorites', column: 'venue_id' },
  engineer: { table: 'engineer_favorites', column: 'engineer_id' },
} as const;

export function favoriteError(error: unknown): string {
  const detail = error as { code?: string; status?: number; name?: string } | null;
  if (detail?.code === '42501' || detail?.code === '23503') return '저장할 수 없는 항목입니다. 로그인 상태와 항목의 공개 여부를 확인해 주세요.';
  if (detail?.status === 401 || detail?.code === 'PGRST301') return '로그인이 만료되었습니다. 다시 로그인해 주세요.';
  return '찜 목록을 저장하거나 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
}

export async function loadFavorites(client: Pick<SupabaseClient, 'from'>, userId: string): Promise<Favorite[]> {
  const lists = await Promise.all((['venue', 'engineer'] as const).map(async (kind) => {
    const { table, column } = sources[kind];
    const { data, error } = await client.from(table).select(`${column},created_at`).eq('user_id', userId).order('created_at', { ascending: false }).abortSignal(AbortSignal.timeout(8000));
    if (error) throw error;
    return (data ?? []).map((row) => {
      const item = row as unknown as Record<string, string>;
      return { kind, id: item[column], createdAt: item.created_at };
    });
  }));
  return lists.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function writeFavorite(client: Pick<SupabaseClient, 'from'>, userId: string, target: FavoriteTarget, saved: boolean): Promise<void> {
  const { table, column } = sources[target.kind];
  const query = client.from(table);
  const { error } = saved
    ? await query.insert({ user_id: userId, [column]: target.id }).abortSignal(AbortSignal.timeout(8000))
    : await query.delete().eq('user_id', userId).eq(column, target.id).abortSignal(AbortSignal.timeout(8000));
  // Two tabs may save the same item; the account/target primary key is idempotent.
  if (error && !(saved && error.code === '23505')) throw error;
}
