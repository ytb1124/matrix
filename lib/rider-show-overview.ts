import { performerMonitorEquipment } from "./rider-preproduction.ts";
type CrewRole = { role: string; name: string };
type Equipment = { monitorEquipment?: string | null; part: string; name?: string | null; monitor?: string | null; request?: string | null; note?: string | null; mic: string; iem: string | boolean; wedge: string | boolean; p16: string | boolean; backline: string; accessories: string; power: string; mtr: string };
type Rehearsal = { id: string; label: string; date: string; start: string; end: string };

export type RiderFileEntry = {
  id: string;
  title: string;
  updatedAt: string;
  role: "viewer" | "owner" | "editor";
  show?: {
    productionName?: string;
    date?: string;
    order?: number | string;
    artist?: string;
    song?: string;
    showStart?: string;
    showEnd?: string;
    rehearsals?: Rehearsal[];
    contacts?: CrewRole[];
    performers?: Equipment[];
  };
};

export type RiderShow = { key: string; title: string; date: string; teams: RiderFileEntry[] };

function number(value?: number | string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : Number.MAX_SAFE_INTEGER;
}

export function collectRiderShows(files: RiderFileEntry[]) {
  const shows = new Map<string, RiderShow>();
  for (const file of files) {
    const title = file.show?.productionName?.normalize("NFC").trim().replace(/\s+/g, " ");
    const date = file.show?.date;
    if (!title || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const key = JSON.stringify([title.toLocaleLowerCase("ko"), date]);
    const show = shows.get(key);
    if (show) show.teams.push(file);
    else shows.set(key, { key, title, date, teams: [file] });
  }
  for (const show of shows.values()) {
    show.teams.sort((left, right) => number(left.show?.order) - number(right.show?.order)
      || left.title.localeCompare(right.title, "ko") || left.id.localeCompare(right.id));
  }
  return Array.from(shows.values()).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "ko"));
}

export function collectRehearsals(show: RiderShow) {
  return show.teams.flatMap(team => (team.show?.rehearsals ?? [])
    .filter(slot => /^\d{4}-\d{2}-\d{2}$/.test(slot.date) && /^\d{2}:\d{2}$/.test(slot.start))
    .map(slot => ({ ...slot, team })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

export function collectPerformerRequests(team: RiderFileEntry) {
  return (team.show?.performers ?? []).flatMap((player, index) => {
    const equipment = [
      player.mic, player.backline, player.accessories, player.power, player.mtr,
    ].filter(value => typeof value === "string" && value.trim()).join(" / ");
    const monitor = performerMonitorEquipment(player);
    const request = player.request?.trim();
    const note = player.note?.trim();
    if (!equipment && !monitor && !request && !note) return [];
    const label = [player.part?.trim(), player.name?.trim()].filter(Boolean).join(" · ") || `출연자 ${index + 1}`;
    return [{ index, label, equipment, monitor, request, note }];
  });
}
