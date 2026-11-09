"use client";

/* eslint-disable @next/next/no-html-link-for-pages, react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { LogOut, Plus, Save, Trash2 } from "lucide-react";
import { type SupabaseClient } from "@supabase/supabase-js";
import { draftKey, readDraft, writeDraft } from "@/lib/browser-draft";
import { useDraftOwner, useDraftStorage } from "@/hooks/use-draft-storage";
import { useAdminSession } from "@/hooks/use-admin-session";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { syncEditableRows } from "@/lib/admin-row-sync";
import { AdminChangeHistory } from "@/components/admin-change-history";
import { signOutWithAdminPush } from "@/lib/admin-push-browser";
import { AdminDashboard } from "@/components/admin-dashboard";
import { AdminAccountManagement } from "@/components/admin-account-management";
import { WorkspaceHeader } from "@/components/workspace-header";
import { EngineerAdminPanel } from "@/components/engineer-admin-panel";
import { AdminTranslations } from "@/components/admin-translations";
import { EngineerRequestsPanel } from "@/components/engineer-requests-panel";
import { AdminImageManager } from "@/components/admin-image-manager";
import { AdminEquipmentAttachments } from "@/components/admin-equipment-attachments";
import { VenueCorrectionAdmin } from "@/components/venue-correction-admin";
import { formatKst } from "@/lib/date-format";
import { geocodeNaverAddress } from "@/lib/naver-geocode";
import { normalizeVenueCategory, VENUE_CATEGORIES } from "@/lib/venues";

type Config = { url: string; publishableKey: string };
type VenueRow = Record<string, unknown> & {
  id: string;
  name: string;
  area_label: string | null;
  address_display: string;
  slug: string;
  updated_at: string | null;
};
type Form = {
  name: string;
  slug: string;
  venue_type: string;
  district: string;
  neighborhood: string;
  area_label: string;
  address_display: string;
  nearest_station: string;
  phone: string;
  official_url: string;
  rental_hours: string;
  capacity_people: string;
  seated_capacity: string;
  standing_capacity: string;
  stage_size: string;
  editor_performance: string;
  editor_stage_flow: string;
  editor_operations: string;
  editor_external_engineer: string;
  editor_suitable_for: string;
  stage_width_m: string;
  stage_depth_m: string;
  stage_height_m: string;
  ceiling_height_m: string;
  foh_position: string;
  video_equipment: string;
  projection_screen: string;
  registration_status: string;
  registration_source: string;
  registration_checked_at: string;
  registration_note: string;
  last_checked_at: string;
};
type Details = {
  weekday_text: string;
  weekday_price: string;
  weekend_text: string;
  weekend_price: string;
  mule_url: string;
  mule_title: string;
  mule_posted_at: string;
  mule_checked_at: string;
  mule_verification: string;
  main_pa: string;
  console: string;
  monitor: string;
  sound_engineer_included: string;
  house_engineer_available: string;
  external_engineer_allowed: string;
  parking: string;
  waiting_room: string;
  elevator: string;
  easy_load_in: string;
};
const blankForm: Form = {
  name: "",
  slug: "",
  venue_type: "",
  district: "",
  neighborhood: "",
  area_label: "기타",
  address_display: "",
  nearest_station: "",
  phone: "",
  official_url: "",
  rental_hours: "",
  capacity_people: "",
  seated_capacity: "",
  standing_capacity: "",
  stage_size: "",
  editor_performance: "",
  editor_stage_flow: "",
  editor_operations: "",
  editor_external_engineer: "",
  editor_suitable_for: "",
  stage_width_m: "",
  stage_depth_m: "",
  stage_height_m: "",
  ceiling_height_m: "",
  foh_position: "",
  video_equipment: "",
  projection_screen: "",
  registration_status: "unknown",
  registration_source: "",
  registration_checked_at: "",
  registration_note: "",
  last_checked_at: "",
};
const blankDetails: Details = {
  weekday_text: "",
  weekday_price: "",
  weekend_text: "",
  weekend_price: "",
  mule_url: "",
  mule_title: "",
  mule_posted_at: "",
  mule_checked_at: "",
  mule_verification: "online_post",
  main_pa: "",
  console: "",
  monitor: "",
  sound_engineer_included: "",
  house_engineer_available: "",
  external_engineer_allowed: "",
  parking: "",
  waiting_room: "",
  elevator: "",
  easy_load_in: "",
};
const text = (value: unknown) =>
  value === null || value === undefined ? "" : String(value);
const bool = (value: unknown) =>
  value === true ? "true" : value === false ? "false" : "";
const nullableBool = (value: string) =>
  value === "true" ? true : value === "false" ? false : null;
const num = (value: string) => (value.trim() ? Number(value) : null);

export function AdminConsoleV2({
  config,
  naverMapClientId,
}: {
  config: Config;
  naverMapClientId: string;
}) {
  const supabase = useMemo<SupabaseClient | null>(
    () =>
      getSupabaseBrowserClient(config),
    [config],
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<"dashboard" | "venues" | "engineers" | "requests" | "corrections" | "history" | "accounts" | "translations">("dashboard");
  const [memberFilter, setMemberFilter] = useState<"all" | "today" | "recent" | undefined>(undefined);
  const [venues, setVenues] = useState<VenueRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState<Form>(blankForm);
  const [details, setDetails] = useState<Details>(blankDetails);
  const [saving, setSaving] = useState(false);
  const owner = useDraftOwner(supabase);
  const [readyId, setReadyId] = useState("");
  const { restore, backup, clear, notice } = useDraftStorage<{ form: Omit<Form, "rental_hours"> & { rental_hours?: string }; details: Details }>(owner && selectedId ? draftKey(config.url, owner, "admin-venue", selectedId) : null, true);
  useEffect(() => {
    if (!owner) return;
    try {
      const ui = readDraft(window.localStorage, draftKey(config.url, owner, "admin-ui", "last"), { tab: "dashboard", selectedId: "" }).value;
      const requestedTab = new URLSearchParams(window.location.search).get("tab");
      const nextTab = ["requests", "corrections"].includes(requestedTab ?? "") ? requestedTab! : ui.tab;
      if (["dashboard", "venues", "engineers", "requests", "corrections", "history", "accounts", "translations"].includes(nextTab)) setTab(nextTab as typeof tab);
      if (ui.selectedId) setSelectedId(ui.selectedId);
    } catch { /* Editing still works when browser storage is unavailable. */ }
  }, [owner, config.url]);
  const remember = (nextTab: typeof tab, nextId = selectedId) => {
    setTab(nextTab); setSelectedId(nextId);
    if (owner) try { writeDraft(window.localStorage, draftKey(config.url, owner, "admin-ui", "last"), { tab: nextTab, selectedId: nextId }); } catch { /* Form backup reports storage failures. */ }
  };
  const loadVenues = useCallback(async () => {
    if (!supabase) return;
    const result = await supabase.from("venues").select("*").order("name");
    if (result.error) setMessage(result.error.message);
    else {
      const rows = (result.data ?? []) as VenueRow[];
      setVenues(rows);
      setSelectedId((current) => current || rows[0]?.id || "");
    }
  }, [supabase]);
  const auth = useAdminSession(supabase, loadVenues);
  useEffect(() => {
    if (!supabase || !selectedId || !owner) return;
    let active = true;
    setReadyId("");
    const venue = venues.find((row) => row.id === selectedId);
    if (!venue) return;
    const nextForm: Form = {
      name: text(venue.name),
      slug: text(venue.slug),
      venue_type: normalizeVenueCategory(venue.venue_type, venue.name),
      district: text(venue.district),
      neighborhood: text(venue.neighborhood),
      area_label: text(venue.area_label),
      address_display: text(venue.address_display),
      nearest_station: text(venue.nearest_station),
      phone: text(venue.phone),
      official_url: text(venue.official_url),
      rental_hours: text(venue.rental_hours),
      capacity_people: text(venue.capacity_people),
      seated_capacity: text(venue.seated_capacity),
      standing_capacity: text(venue.standing_capacity),
      stage_size: text(venue.stage_size),
      editor_performance: text(venue.editor_performance),
      editor_stage_flow: text(venue.editor_stage_flow),
      editor_operations: text(venue.editor_operations),
      editor_external_engineer: text(venue.editor_external_engineer),
      editor_suitable_for: text(venue.editor_suitable_for),
      stage_width_m: text(venue.stage_width_m),
      stage_depth_m: text(venue.stage_depth_m),
      stage_height_m: text(venue.stage_height_m),
      ceiling_height_m: text(venue.ceiling_height_m),
      foh_position: text(venue.foh_position),
      video_equipment: text(venue.video_equipment),
      projection_screen: text(venue.projection_screen),
      registration_status: text(venue.registration_status) || "unknown",
      registration_source: text(venue.registration_source),
      registration_checked_at: text(venue.registration_checked_at),
      registration_note: text(venue.registration_note),
      last_checked_at: text(venue.last_checked_at),
    };
    void (async () => {
      const [rates, audio, staff, facilities, sources] = await Promise.all([
        supabase.from("rental_rates").select("*").eq("venue_id", selectedId),
        supabase
          .from("audio_systems")
          .select("*")
          .eq("venue_id", selectedId)
          .maybeSingle(),
        supabase
          .from("venue_staff")
          .select("*")
          .eq("venue_id", selectedId)
          .maybeSingle(),
        supabase
          .from("venue_facilities")
          .select("*")
          .eq("venue_id", selectedId)
          .maybeSingle(),
        supabase
          .from("sources")
          .select("*")
          .eq("venue_id", selectedId)
          .eq("kind", "mule")
          .order("checked_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      const weekday = rates.data?.find(
        (row) => row.day_type === "weekday" || row.day_type === "hourly",
      );
      const weekend = rates.data?.find(
        (row) => row.day_type === "saturday" || row.day_type === "sunday",
      );
      if (!active) return;
      if ([rates, audio, staff, facilities, sources].some((result) => result.error)) { setMessage("공연장 정보를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요."); return; }
      const nextDetails: Details = {
        weekday_text: text(weekday?.raw_text),
        weekday_price: text(weekday?.price_krw),
        weekend_text: text(weekend?.raw_text),
        weekend_price: text(weekend?.price_krw),
        mule_url: text(sources.data?.source_url || sources.data?.url),
        mule_title: text(sources.data?.source_title),
        mule_posted_at: text(sources.data?.source_posted_at),
        mule_checked_at: text(sources.data?.checked_at),
        mule_verification:
          text(sources.data?.verification_status) || "online_post",
        main_pa: text(audio.data?.main_pa),
        console: text(audio.data?.foh_console),
        monitor: text(audio.data?.monitor_system),
        sound_engineer_included: bool(staff.data?.sound_engineer_included),
        house_engineer_available: bool(staff.data?.house_engineer_available),
        external_engineer_allowed: bool(staff.data?.external_engineer_allowed),
        parking: bool(facilities.data?.parking),
        waiting_room: bool(facilities.data?.waiting_room),
        elevator: bool(facilities.data?.elevator),
        easy_load_in: bool(facilities.data?.easy_load_in),
      };
      // Older backups have no rental_hours; retain their other edits and use the saved venue value.
      const { rental_hours: savedRentalHours, ...draftForm } = nextForm;
      const restored = restore({ form: draftForm, details: nextDetails });
      setForm({ ...restored.form, rental_hours: typeof restored.form.rental_hours === "string" ? restored.form.rental_hours : savedRentalHours });
      setDetails(restored.details); setReadyId(selectedId);
    })();
    return () => { active = false; };
  }, [selectedId, venues, supabase, owner, restore]);
  if (!config.url || !config.publishableKey)
    return (
      <AdminFrame>
        <AdminNotice title="관리자 연결을 준비 중입니다">
          Supabase 프로젝트 URL과 Publishable Key 설정이 완료되면 로그인할 수
          있습니다.
        </AdminNotice>
      </AdminFrame>
    );
  if (auth === "loading" || auth === "checking")
    return (
      <AdminFrame>
        <AdminNotice title="관리자 권한 확인 중">
          잠시만 기다려 주세요.
        </AdminNotice>
      </AdminFrame>
    );
  if (auth === "signed_out")
    return (
      <AdminFrame>
        <form
          className="admin-login"
          onSubmit={async (event) => {
            event.preventDefault();
            const result = await supabase?.auth.signInWithPassword({
              email,
              password,
            });
            if (result?.error) setMessage(result.error.message);
          }}
        >
          <p>MATRIX ADMIN</p>
          <h1>관리자 로그인</h1>
          <label>
            이메일
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            비밀번호
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {message && <span>{message}</span>}
          <button type="submit">로그인</button>
          <a href="/">목록으로 돌아가기</a>
        </form>
      </AdminFrame>
    );
  if (auth === "denied")
    return (
      <AdminFrame>
        <AdminNotice title="접근 권한이 없습니다">
          현재 계정은 MATRIX 관리자로 등록되지 않았습니다.
          <button onClick={() => supabase && void signOutWithAdminPush(supabase).then(({ error }) => { if (error) setMessage(error.message); })}>
            로그아웃
          </button>
        </AdminNotice>
      </AdminFrame>
    );
  const updateForm = (key: keyof Form, value: string) => { const next = { ...form, [key]: value }; setForm(next); backup({ form: next, details }); };
  const updateDetails = (key: keyof Details, value: string) => { const next = { ...details, [key]: value }; setDetails(next); backup({ form, details: next }); };
  const save = async () => {
    if (!supabase || !selectedId || readyId !== selectedId) return;
    setSaving(true);
    setMessage("");
    const row = venues.find((item) => item.id === selectedId);
    const address = form.address_display.trim();
    const addressChanged = row?.address_display !== address;
    const latitude = Number(row?.latitude);
    const longitude = Number(row?.longitude);
    const hasCoordinates =
      Number.isFinite(latitude) && Number.isFinite(longitude);
    const needsGeocoding = Boolean(
      address &&
        address !== "주소 입력 필요" &&
        (addressChanged || !hasCoordinates || row?.location_verified !== true),
    );
    let geocoded: Awaited<ReturnType<typeof geocodeNaverAddress>> | null = null;
    if (needsGeocoding) {
      setMessage("주소를 확인하고 지도 좌표를 자동 변환하는 중입니다.");
      try {
        geocoded = await geocodeNaverAddress(address, naverMapClientId);
      } catch (error) {
        setMessage(
          error instanceof Error
            ? `${error.message} 주소를 확인한 뒤 다시 저장해 주세요.`
            : "주소 좌표 변환에 실패했습니다.",
        );
        setSaving(false);
        return;
      }
    }
    const venuePayload = {
      name: form.name,
      slug: form.slug,
      venue_type: form.venue_type || null,
      district: form.district || null,
      neighborhood: form.neighborhood || null,
      area_label: form.area_label || "기타",
      address_display: address,
      nearest_station: form.nearest_station || null,
      phone: form.phone || null,
      official_url: form.official_url || null,
      rental_hours: form.rental_hours.trim() || null,
      capacity_people: num(form.capacity_people),
      seated_capacity: num(form.seated_capacity),
      standing_capacity: num(form.standing_capacity),
      stage_size: form.stage_size || null,
      editor_performance: form.editor_performance.trim() || null,
      editor_stage_flow: form.editor_stage_flow.trim() || null,
      editor_operations: form.editor_operations.trim() || null,
      editor_external_engineer: form.editor_external_engineer.trim() || null,
      editor_suitable_for: form.editor_suitable_for.trim() || null,
      stage_width_m: num(form.stage_width_m),
      stage_depth_m: num(form.stage_depth_m),
      stage_height_m: num(form.stage_height_m),
      ceiling_height_m: num(form.ceiling_height_m),
      foh_position: form.foh_position || null,
      video_equipment: form.video_equipment || null,
      projection_screen: form.projection_screen || null,
      registration_status: form.registration_status || "unknown",
      registration_source: form.registration_source || null,
      registration_checked_at: form.registration_checked_at || null,
      registration_note: form.registration_note || null,
      last_checked_at: form.last_checked_at || null,
      ...(geocoded
        ? {
            latitude: geocoded.latitude,
            longitude: geocoded.longitude,
            location_verified: true,
            geocoded_at: new Date().toISOString(),
            geocoded_address: geocoded.matchedAddress,
            address_hash: null,
          }
        : addressChanged
          ? {
              location_verified: false,
              latitude: null,
              longitude: null,
              geocoded_at: null,
              geocoded_address: null,
              address_hash: null,
            }
          : {}),
    };
    const result = await supabase
      .from("venues")
      .update(venuePayload)
      .eq("id", selectedId);
    if (result.error) {
      setMessage(result.error.message);
      setSaving(false);
      return;
    }
    const staff = await supabase.from("venue_staff").upsert({
      venue_id: selectedId,
      sound_engineer_included: nullableBool(details.sound_engineer_included),
      house_engineer_available: nullableBool(details.house_engineer_available),
      external_engineer_allowed: nullableBool(
        details.external_engineer_allowed,
      ),
    });
    const audio = await supabase.from("audio_systems").upsert({
      venue_id: selectedId,
      main_pa: details.main_pa || null,
      foh_console: details.console || null,
      monitor_system: details.monitor || null,
    });
    const facilities = await supabase.from("venue_facilities").upsert({
      venue_id: selectedId,
      parking: nullableBool(details.parking),
      waiting_room: nullableBool(details.waiting_room),
      elevator: nullableBool(details.elevator),
      easy_load_in: nullableBool(details.easy_load_in),
    });
    if (staff.error || audio.error || facilities.error) {
      setMessage(
        staff.error?.message ||
          audio.error?.message ||
          facilities.error?.message ||
          "연결 정보 저장에 실패했습니다.",
      );
      setSaving(false);
      return;
    }
    const rates = [
      { venue_id: selectedId, day_type: "weekday", raw_text: details.weekday_text, price_krw: num(details.weekday_price) },
      { venue_id: selectedId, day_type: "saturday", raw_text: details.weekend_text, price_krw: num(details.weekend_price) },
    ].filter((rate) => rate.raw_text);
    const source = details.mule_url ? [{
      venue_id: selectedId, kind: "mule", source_type: "mule", url: details.mule_url,
      source_url: details.mule_url, source_title: details.mule_title || null,
      source_posted_at: details.mule_posted_at || null, checked_at: details.mule_checked_at || null,
      verification_status: details.mule_verification || "online_post",
    }] : [];
    try {
      const [oldRates, oldSources] = await Promise.all([
        supabase.from("rental_rates").select("*").eq("venue_id", selectedId).in("day_type", ["weekday", "saturday"]),
        supabase.from("sources").select("*").eq("venue_id", selectedId).eq("kind", "mule").order("checked_at", { ascending: false }),
      ]);
      if (oldRates.error) throw oldRates.error;
      if (oldSources.error) throw oldSources.error;
      await syncEditableRows(supabase, "rental_rates", oldRates.data ?? [], rates, "day_type");
      await syncEditableRows(supabase, "sources", oldSources.data ?? [], source, "kind");
    } catch {
      setMessage("일부 정보는 저장됐지만 대관료 또는 출처 저장에 실패했습니다. 연결 상태를 확인하고 다시 저장해 주세요.");
      setSaving(false);
      return;
    }
    clear();
    setMessage(
      geocoded
        ? `저장했습니다. 지도 좌표도 자동 등록했습니다 (${geocoded.matchedAddress}).`
        : "저장했습니다. 최근 수정 시간이 자동으로 갱신됩니다.",
    );
    await loadVenues();
    setSaving(false);
  };
  const addVenue = async () => {
    if (!supabase) return;
    const result = await supabase
      .from("venues")
      .insert({
        name: "새 공연장",
        slug: `venue-${Date.now().toString(36)}`,
        address_display: "주소 입력 필요",
        area_label: "기타",
        registration_status: "unknown",
      })
      .select()
      .single();
    if (result.error) setMessage(result.error.message);
    else {
      await loadVenues();
      setSelectedId(String((result.data as { id: string }).id));
    }
  };
  const deleteVenue = async () => {
    if (
      !supabase ||
      !selectedId ||
      !window.confirm("이 공연장과 연결된 정보를 삭제할까요?")
    )
      return;
    const result = await supabase.from("venues").delete().eq("id", selectedId);
    if (result.error) setMessage(result.error.message);
    else {
      clear();
      setSelectedId("");
      await loadVenues();
    }
  };
  const selectedVenue = venues.find((venue) => venue.id === selectedId);
  return (
    <AdminFrame>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-head">
            <div>
              <span>MATRIX</span>
              <strong>데이터 관리</strong>
            </div>
            {tab === "venues" && (
              <button onClick={() => void addVenue()}>
                <Plus />
                추가
              </button>
            )}
          </div>
          <div className="admin-panel-switch">
            <button className={tab === "translations" ? "active" : ""} onClick={() => remember("translations")}>영문 번역</button>
            <button className={tab === "dashboard" ? "active" : ""} onClick={() => remember("dashboard")}>운영 대시보드</button>
            <button className={tab === "history" ? "active" : ""} onClick={() => setTab("history")}>수정 기록</button>
            <button
              className={tab === "venues" ? "active" : ""}
              onClick={() => remember("venues")}
            >
              공연장
            </button>
            <button className={tab === "requests" ? "active" : ""} onClick={() => remember("requests")}>등록 요청</button>
            <button className={tab === "accounts" ? "active" : ""} onClick={() => { setMemberFilter(undefined); remember("accounts"); }}>회원 · 계정 연결</button>
            <button className={tab === "corrections" ? "active" : ""} onClick={() => remember("corrections")}>정보 정정</button>
            <button
              className={tab === "engineers" ? "active" : ""}
              onClick={() => remember("engineers")}
            >
              기존 엔지니어
            </button>
          </div>
          {tab === "venues" && (
            <div className="admin-venue-list">
              {venues.map((venue) => (
                <button
                  key={venue.id}
                  onClick={() => remember("venues", venue.id)}
                  className={selectedId === venue.id ? "selected" : ""}
                >
                  <strong>{venue.name}</strong>
                  <span>{venue.area_label ?? "기타"}</span>
                </button>
              ))}
            </div>
          )}
          {tab === "engineers" && (
            <div
              id="admin-engineer-list-slot"
              className="admin-engineer-list-slot"
            />
          )}
          <button
            className="admin-logout"
            onClick={() => supabase && void signOutWithAdminPush(supabase).then(({ error }) => { if (error) setMessage(error.message); })}
          >
            <LogOut />
            로그아웃
          </button>
        </aside>
        {tab === "dashboard" ? (
          <AdminDashboard supabase={supabase!} onMembers={(filter) => { setMemberFilter(filter); remember("accounts"); }} onNavigate={(next, venueId) => { remember(next, venueId || selectedId); }} />
        ) : tab === "translations" ? (
          <AdminTranslations supabase={supabase!} />
        ) : tab === "history" ? (
          <main className="ta-dashboard"><AdminChangeHistory supabase={supabase!} /></main>
        ) : tab === "corrections" ? (
          <VenueCorrectionAdmin supabase={supabase!} venues={venues} onEditVenue={(id) => { remember("venues", id); }} />
        ) : tab === "requests" ? (
          <EngineerRequestsPanel supabase={supabase!} />
        ) : tab === "accounts" ? (
          <AdminAccountManagement key={memberFilter ?? "connections"} supabase={supabase!} initialMemberFilter={memberFilter} />
        ) : tab === "engineers" ? (
          <EngineerAdminPanel
            supabase={supabase!}
            sidebarTargetId="admin-engineer-list-slot"
          />
        ) : (
          <main className="admin-editor">
            <header>
              <div>
                <p>공연장 편집</p>
                <h1>{form.name || "공연장 선택"}</h1>
              </div>
              <div>
                <button className="danger" onClick={() => void deleteVenue()}>
                  <Trash2 />
                  삭제
                </button>
                <button
                  className="save"
                  onClick={() => void save()}
                  disabled={saving || readyId !== selectedId}
                >
                  <Save />
                  {saving ? "저장 중" : "저장"}
                </button>
              </div>
            </header>
            {message && <div className="admin-message">{message}</div>}
            {notice && <p className="draft-notice" role="status">{notice}</p>}
            <fieldset disabled={saving || readyId !== selectedId} className="draft-fields">
            <AdminSection title="기본정보">
              <Field
                label="공연장명"
                value={form.name}
                onChange={(value) => updateForm("name", value)}
              />
              <Field
                label="Slug"
                value={form.slug}
                onChange={(value) => updateForm("slug", value)}
              />
              <SelectField
                label="공연장 분류"
                value={form.venue_type}
                onChange={(value) => updateForm("venue_type", value)}
                options={VENUE_CATEGORIES.map((category) => [
                  category,
                  category,
                ])}
              />
              <Field
                label="지역"
                value={form.area_label}
                onChange={(value) => updateForm("area_label", value)}
              />
              <Field
                label="행정동"
                value={form.neighborhood}
                onChange={(value) => updateForm("neighborhood", value)}
              />
              <Field
                label="주소"
                value={form.address_display}
                onChange={(value) => updateForm("address_display", value)}
              />
              <Field
                label="가까운 역"
                value={form.nearest_station}
                onChange={(value) => updateForm("nearest_station", value)}
              />
              <Field
                label="기존 수용 인원"
                type="number"
                value={form.capacity_people}
                onChange={(value) => updateForm("capacity_people", value)}
              />
              <Field
                label="좌석 수용 인원"
                type="number"
                value={form.seated_capacity}
                onChange={(value) => updateForm("seated_capacity", value)}
              />
              <Field
                label="스탠딩 수용 인원"
                type="number"
                value={form.standing_capacity}
                onChange={(value) => updateForm("standing_capacity", value)}
              />
              <Field
                label="연락처"
                value={form.phone}
                onChange={(value) => updateForm("phone", value)}
              />
              <Field
                label="공식 홈페이지 / SNS"
                value={form.official_url}
                onChange={(value) => updateForm("official_url", value)}
              />
              <p
                className={`admin-geocode-status${selectedVenue?.location_verified ? " is-ready" : ""}`}
              >
                {selectedVenue?.location_verified &&
                selectedVenue.latitude &&
                selectedVenue.longitude
                  ? `지도 위치 자동 등록 완료 · ${text(selectedVenue.latitude)}, ${text(selectedVenue.longitude)}`
                  : "주소를 저장하면 지도 위치가 자동 등록됩니다."}
              </p>
            </AdminSection>
            <AdminSection title="대관정보">
              <Field
                label="평일 대관 설명"
                value={details.weekday_text}
                onChange={(value) => updateDetails("weekday_text", value)}
              />
              <Field
                label="평일 대표 가격(원)"
                type="number"
                value={details.weekday_price}
                onChange={(value) => updateDetails("weekday_price", value)}
              />
              <Field
                label="주말 대관 설명"
                value={details.weekend_text}
                onChange={(value) => updateDetails("weekend_text", value)}
              />
              <Field
                label="주말 대표 가격(원)"
                type="number"
                value={details.weekend_price}
                onChange={(value) => updateDetails("weekend_price", value)}
              />
              <Field
                label="기본 대관 시간"
                value={form.rental_hours}
                onChange={(value) => updateForm("rental_hours", value)}
              />
            </AdminSection>
            <AdminSection title="음향·장비">
              <Field
                label="무대 폭(m)"
                type="number"
                value={form.stage_width_m}
                onChange={(value) => updateForm("stage_width_m", value)}
              />
              <Field
                label="무대 깊이(m)"
                type="number"
                value={form.stage_depth_m}
                onChange={(value) => updateForm("stage_depth_m", value)}
              />
              <Field
                label="무대 높이(m)"
                type="number"
                value={form.stage_height_m}
                onChange={(value) => updateForm("stage_height_m", value)}
              />
              <Field
                label="층고(m)"
                type="number"
                value={form.ceiling_height_m}
                onChange={(value) => updateForm("ceiling_height_m", value)}
              />
              <Field
                label="FOH 위치"
                value={form.foh_position}
                onChange={(value) => updateForm("foh_position", value)}
              />
              <Field
                label="무대 크기 메모"
                value={form.stage_size}
                onChange={(value) => updateForm("stage_size", value)}
              />
              <Field
                label="영상 장비"
                value={form.video_equipment}
                onChange={(value) => updateForm("video_equipment", value)}
              />
              <Field
                label="스크린 / 프로젝터 / LED"
                value={form.projection_screen}
                onChange={(value) => updateForm("projection_screen", value)}
              />
              <Field
                label="Main PA"
                value={details.main_pa}
                onChange={(value) => updateDetails("main_pa", value)}
              />
              <Field
                label="FOH 음향 콘솔"
                value={details.console}
                onChange={(value) => updateDetails("console", value)}
              />
              <Field
                label="Monitor"
                value={details.monitor}
                onChange={(value) => updateDetails("monitor", value)}
              />
              <SelectField
                label="음향 엔지니어 비용 포함"
                value={details.sound_engineer_included}
                onChange={(value) =>
                  updateDetails("sound_engineer_included", value)
                }
                options={boolOptions("확인 필요", "포함", "미포함")}
              />
              <SelectField
                label="하우스 엔지니어 이용 가능"
                value={details.house_engineer_available}
                onChange={(value) =>
                  updateDetails("house_engineer_available", value)
                }
                options={boolOptions("확인 필요", "가능", "불가")}
              />
              <SelectField
                label="외부 엔지니어 동반 가능"
                value={details.external_engineer_allowed}
                onChange={(value) =>
                  updateDetails("external_engineer_allowed", value)
                }
                options={boolOptions("확인 필요", "가능", "불가")}
              />
            </AdminSection>
            {selectedId && (
              <AdminEquipmentAttachments
                key={`equipment-${selectedId}`}
                supabase={supabase!}
                venueId={selectedId}
                onMessage={setMessage}
              />
            )}
            <AdminSection title="편의시설">
              <SelectField
                label="주차"
                value={details.parking}
                onChange={(value) => updateDetails("parking", value)}
                options={boolOptions("확인 필요", "가능", "불가")}
              />
              <SelectField
                label="대기실"
                value={details.waiting_room}
                onChange={(value) => updateDetails("waiting_room", value)}
                options={boolOptions("확인 필요", "있음", "없음")}
              />
              <SelectField
                label="엘리베이터"
                value={details.elevator}
                onChange={(value) => updateDetails("elevator", value)}
                options={boolOptions("확인 필요", "있음", "없음")}
              />
              <SelectField
                label="장비 반입 동선"
                value={details.easy_load_in}
                onChange={(value) => updateDetails("easy_load_in", value)}
                options={boolOptions("확인 필요", "편리", "제한")}
              />
            </AdminSection>
            <AdminSection title="Editor’s Comment · 편집진 의견">
              <p className="admin-editor-hint">실제 공연 관점에서 확인한 의견만 입력하세요. 공연장 제공 정보와 별도 영역에 표시됩니다.</p>
              <TextAreaField label="실제 공연 관점" value={form.editor_performance} onChange={(value) => updateForm("editor_performance", value)} />
              <TextAreaField label="무대 크기·동선" value={form.editor_stage_flow} onChange={(value) => updateForm("editor_stage_flow", value)} />
              <TextAreaField label="운영 특이사항" value={form.editor_operations} onChange={(value) => updateForm("editor_operations", value)} />
              <TextAreaField label="외부 엔지니어 친화성" value={form.editor_external_engineer} onChange={(value) => updateForm("editor_external_engineer", value)} />
              <TextAreaField label="적합한 공연 형태" value={form.editor_suitable_for} onChange={(value) => updateForm("editor_suitable_for", value)} />
            </AdminSection>
            <AdminSection title="지자체 등록 공연장">
              <SelectField
                label="상태"
                value={form.registration_status}
                onChange={(value) => updateForm("registration_status", value)}
                options={[
                  ["unknown", "확인 필요"],
                  ["registered", "지자체 등록 공연장"],
                  ["not_registered", "공연장 미등록"],
                  ["verification_pending", "확인 진행 중"],
                ]}
              />
              <Field
                label="등록 출처 URL"
                value={form.registration_source}
                onChange={(value) => updateForm("registration_source", value)}
              />
              <Field
                label="등록 확인일"
                type="date"
                value={form.registration_checked_at}
                onChange={(value) =>
                  updateForm("registration_checked_at", value)
                }
              />
              <Field
                label="등록 메모"
                value={form.registration_note}
                onChange={(value) => updateForm("registration_note", value)}
              />
            </AdminSection>
            {selectedId && (
              <AdminImageManager
                key={selectedId}
                supabase={supabase!}
                venueId={selectedId}
                onMessage={setMessage}
              />
            )}
            <AdminSection title="출처">
              <Field
                label="Mule 게시글 URL"
                type="url"
                value={details.mule_url}
                onChange={(value) => updateDetails("mule_url", value)}
              />
              <Field
                label="Mule 게시글 제목"
                value={details.mule_title}
                onChange={(value) => updateDetails("mule_title", value)}
              />
              <Field
                label="게시글 작성일"
                type="date"
                value={details.mule_posted_at}
                onChange={(value) => updateDetails("mule_posted_at", value)}
              />
              <Field
                label="게시글 확인일"
                type="date"
                value={details.mule_checked_at}
                onChange={(value) => updateDetails("mule_checked_at", value)}
              />
              <SelectField
                label="검증 수준"
                value={details.mule_verification}
                onChange={(value) => updateDetails("mule_verification", value)}
                options={[
                  ["online_post", "온라인 게시글 기준"],
                  ["official", "공식 자료 확인"],
                  ["direct", "직접 확인"],
                  ["unknown", "확인 수준 미정"],
                ]}
              />
            </AdminSection>
            <AdminSection title="업데이트 정보">
              <p className="admin-updated">
                최근 수정{" "}
                {formatKst(selectedVenue?.updated_at) ?? "아직 기록 없음"}
              </p>
              <Field
                label="마지막 확인일"
                type="date"
                value={form.last_checked_at}
                onChange={(value) => updateForm("last_checked_at", value)}
              />
            </AdminSection>
            </fieldset>
          </main>
        )}
      </div>
    </AdminFrame>
  );
}

function AdminSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="admin-section">
      <h2>{title}</h2>
      <div className="admin-form-grid">{children}</div>
    </section>
  );
}
function Field({
  label,
  value,
  onChange,
  type = "text",
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  readOnly?: boolean;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
function TextAreaField({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return <label className="admin-field admin-textarea-field">
    <span>{label}</span>
    <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={3} />
  </label>;
}
function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <label className="admin-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([option, labelText]) => (
          <option key={option} value={option}>
            {labelText}
          </option>
        ))}
      </select>
    </label>
  );
}
function boolOptions(
  empty: string,
  yes: string,
  no: string,
): Array<[string, string]> {
  return [
    ["", empty],
    ["true", yes],
    ["false", no],
  ];
}
function AdminFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="market-page admin-page workspace-page workspace-admin">
      <WorkspaceHeader active="admin" />
      {children}
    </div>
  );
}
function AdminNotice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="admin-setup">
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  );
}
