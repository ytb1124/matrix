import type { SupabaseClient } from "@supabase/supabase-js";
type Row = Record<string, unknown>;
export function planEditableRows(existing: Row[], desired: Row[], key: string) {
  const remaining = [...existing];
  const inserts: Row[] = [];
  const updates: Array<{ id: string; value: Row }> = [];
  for (const value of desired) {
    const index = remaining.findIndex((row) => row[key] === value[key]);
    if (index < 0) { inserts.push(value); continue; }
    const [row] = remaining.splice(index, 1);
    if (Object.entries(value).some(([field, next]) => JSON.stringify(row[field] ?? null) !== JSON.stringify(next ?? null))) {
      updates.push({ id: String(row.id), value });
    }
  }
  return { inserts, updates, removes: remaining.map((row) => String(row.id)) };
}
export async function syncEditableRows(client: SupabaseClient, table: string, existing: Row[], desired: Row[], key: string) {
  const plan = planEditableRows(existing, desired, key);
  if (plan.removes.length) {
    const result = await client.from(table).delete().in("id", plan.removes);
    if (result.error) throw result.error;
  }
  for (const row of plan.updates) {
    const result = await client.from(table).update(row.value).eq("id", row.id);
    if (result.error) throw result.error;
  }
  if (plan.inserts.length) {
    const result = await client.from(table).insert(plan.inserts);
    if (result.error) throw result.error;
  }
}
