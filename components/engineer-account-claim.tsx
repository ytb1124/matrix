"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { accountManagementError, linkStatusLabels } from "@/lib/account-management";
import { formatKst } from "@/lib/date-format";

type ExistingProfile = { id: string; display_name: string; headline: string | null };
type OwnClaim = { id: string; status: keyof typeof linkStatusLabels; created_at: string; review_note: string | null; engineers: { display_name: string } | null };

export function EngineerAccountClaim({ supabase, userId, kakaoLinked, onLinked }: { supabase: SupabaseClient; userId: string; kakaoLinked: boolean; onLinked: () => void }) {
  const [claims, setClaims] = useState<OwnClaim[]>([]);
  const [profiles, setProfiles] = useState<ExistingProfile[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const searchVersion = useRef({ value: 0 });
  const loadClaims = useCallback(async () => {
    const result = await supabase.from("engineer_link_requests").select("id,status,created_at,review_note,engineers(display_name)").eq("user_id", userId).order("created_at", { ascending: false }).limit(10);
    if (result.error) throw result.error;
    setClaims(result.data as unknown as OwnClaim[]);
  }, [supabase, userId]);
  useEffect(() => {
    let active = true;
    const sequence = searchVersion.current;
    void supabase.from("engineer_link_requests").select("id,status,created_at,review_note,engineers(display_name)").eq("user_id", userId).order("created_at", { ascending: false }).limit(10).then((result) => {
      if (!active) return;
      if (result.error) setError(accountManagementError(result.error));
      else setClaims(result.data as unknown as OwnClaim[]);
    });
    return () => { active = false; sequence.value++; };
  }, [supabase, userId]);
  const searchProfiles = async () => {
    const version = ++searchVersion.current.value;
    setError(""); setSearching(true);
    try {
    const value = search.trim().replace(/[\\%_]/g, "\\$&");
    const result = await supabase.from("engineers").select("id,display_name,headline").eq("status", "approved").eq("is_public", true).eq("consent_confirmed", true).is("user_id", null).ilike("display_name", `%${value}%`).order("display_name").limit(20);
    if (version !== searchVersion.current.value) return;
    if (result.error) setError(accountManagementError(result.error));
    else { setProfiles(result.data ?? []); setSelected(""); setConfirmed(false); if (!result.data?.length) setMessage("연결 가능한 프로필이 없습니다. 이미 다른 계정에 연결된 프로필은 관리자에게 문의해 주세요."); else setMessage(""); }
    } catch (reason) { if (version === searchVersion.current.value) setError(accountManagementError(reason)); }
    finally { if (version === searchVersion.current.value) setSearching(false); }
  };
  const request = async () => {
    if (inFlight.current) return;
    if (!selected || !confirmed || note.trim().length < 5) { setError("기존 프로필을 선택하고 본인 확인 설명과 동의 항목을 확인해 주세요."); return; }
    inFlight.current = true; setPending(true); setError(""); setMessage("");
    try {
      const result = await supabase.rpc("request_engineer_account_link", { p_engineer_id: selected, p_message: note.trim() });
      if (result.error) throw result.error;
      setMessage("프로필 연결 요청을 보냈습니다. 관리자가 본인 확인 후 연결합니다."); setNote(""); setConfirmed(false);
      await loadClaims();
    } catch (reason) { setError(accountManagementError(reason)); }
    finally { inFlight.current = false; setPending(false); }
  };
  const cancel = async (id: string) => {
    if (inFlight.current) return;
    inFlight.current = true; setPending(true); setError("");
    try {
      const result = await supabase.rpc("cancel_engineer_account_link", { p_request_id: id });
      if (result.error) throw result.error;
      await loadClaims(); setMessage("연결 요청을 취소했습니다.");
    } catch (reason) { setError(accountManagementError(reason)); }
    finally { inFlight.current = false; setPending(false); }
  };
  return <section className="ec-claim"><h2>이미 등록된 프로필이 있나요?</h2><p>기존 이메일 회원은 등록한 이메일로 로그인한 뒤 카카오를 연결해 주세요. 관리자가 대신 등록한 프로필은 아래에서 본인 연결을 요청할 수 있습니다.</p>
    <details><summary>기존 엔지니어 프로필 연결 요청</summary>
      {!kakaoLinked ? <p>내 계정 메뉴에서 카카오를 연결한 뒤 요청할 수 있습니다.</p> : <><form className="ec-search" onSubmit={(event) => { event.preventDefault(); void searchProfiles(); }}><input aria-label="기존 엔지니어 이름 검색" placeholder="기존 프로필의 이름" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} disabled={pending} /><button type="submit" disabled={pending || searching || !search.trim()}>{searching ? "검색 중…" : "이름 검색"}</button></form>
        {profiles.length > 0 && <div className="ec-options">{profiles.map((profile) => <label key={profile.id}><input type="radio" name="existing-engineer" checked={selected === profile.id} onChange={() => { setSelected(profile.id); setConfirmed(false); }} disabled={pending} /><span><strong>{profile.display_name}</strong><small>{profile.headline}</small></span></label>)}</div>}
        {selected && <div className="ec-request"><label>본인 확인 설명<textarea value={note} maxLength={1000} minLength={5} rows={3} onChange={(event) => setNote(event.target.value)} disabled={pending} placeholder="기존 등록 경위와 관리자가 본인 여부를 확인할 수 있는 연락 방법을 적어주세요." /></label><label className="ec-confirm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={pending} />선택한 프로필이 본인의 프로필이며 관리자 확인 후 연결하는 데 동의합니다.</label><button type="button" onClick={() => void request()} disabled={pending || !confirmed || note.trim().length < 5}>{pending ? "처리 중…" : "본인 연결 요청"}</button></div>}
      </>}
      {claims.length > 0 && <div className="ec-requests"><h3>내 연결 요청</h3>{claims.map((claim) => <article key={claim.id}><strong>{claim.engineers?.display_name || "기존 프로필"}</strong><span>{linkStatusLabels[claim.status]} · {formatKst(claim.created_at)}</span>{claim.review_note && <p>{claim.review_note}</p>}{claim.status === "pending" && <button type="button" disabled={pending} onClick={() => void cancel(claim.id)}>요청 취소</button>}{claim.status === "approved" && <button type="button" onClick={onLinked}>연결된 프로필 불러오기</button>}</article>)}</div>}
      {message && <p className="ec-notice" role="status">{message}</p>}{error && <p className="ec-error" role="alert">{error}</p>}
    </details>
  </section>;
}
