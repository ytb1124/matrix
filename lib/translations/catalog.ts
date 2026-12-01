// The server keeps only completed data across requests. D1 promises and streams
// belong to the Worker invocation that started them.
type Entry = readonly [english: string, edited: number];
type Chunk = { bucket: number; revision: number; entries: string };
type Snapshot = {
  revision: number;
  entries: ReadonlyMap<string, Entry>;
  chunkKeys: ReadonlyMap<number, string[]>;
};

export const changedChunksSql = "SELECT bucket, revision, entries FROM translation_catalog_chunks WHERE revision > ? ORDER BY revision";

export function createCatalogReader() {
  let current: Snapshot = { revision: 0, entries: new Map(), chunkKeys: new Map() };
  return async function readCatalog(database: D1Database): Promise<Snapshot> {
    const base = current;
    try {
      const { results } = await database.prepare(changedChunksSql).bind(base.revision).all<Chunk>();
      const latest = results.at(-1)?.revision;
      if (latest === undefined || latest <= current.revision) return current;

      const entries = new Map(base.entries);
      const chunkKeys = new Map(base.chunkKeys);
      for (const chunk of results) {
        for (const key of chunkKeys.get(chunk.bucket) ?? []) entries.delete(key);
        const values: Record<string, Entry | null> = JSON.parse(chunk.entries);
        const keys = Object.keys(values);
        for (const key of keys) {
          const value = values[key];
          if (value) entries.set(key, value);
        }
        chunkKeys.set(chunk.bucket, keys);
      }
      current = { revision: latest, entries, chunkKeys };
    } catch {
      // Serve the last complete snapshot and retry D1 on the next request.
    }
    return current;
  };
}
