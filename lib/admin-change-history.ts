import type { SupabaseClient } from "@supabase/supabase-js";
export type AdminChangeEvent = {
  id: number; actor_name: string; actor_email: string | null;
  entity_type: "venue" | "engineer"; entity_id: string; entity_name: string;
  table_name: string; operation: "INSERT" | "UPDATE" | "DELETE";
  changes: Record<string, { before: unknown; after: unknown }>; changed_at: string;
};
export async function loadAdminChanges(supabase: SupabaseClient, page: number, size: number, type: string, search: string) {
  let query = supabase.from("admin_change_events").select("id,actor_name,actor_email,entity_type,entity_id,entity_name,table_name,operation,changes,changed_at", { count: "exact" })
    .order("changed_at", { ascending: false }).order("id", { ascending: false });
  if (type === "venue" || type === "engineer") query = query.eq("entity_type", type);
  if (search.trim()) query = query.ilike("entity_name", `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`);
  const result = await query.range(page * size, (page + 1) * size - 1);
  if (result.error) throw result.error;
  return { events: (result.data ?? []) as AdminChangeEvent[], total: result.count ?? 0 };
}
const tables: Record<string, string> = { venues:"공연장 기본정보", engineers:"엔지니어 프로필", rental_rates:"대관료", venue_staff:"인력", audio_systems:"음향", venue_facilities:"편의시설", sources:"출처", venue_images:"공연장 사진", venue_equipment_attachments:"장비 자료", venue_equipment:"장비", verification_records:"검증 정보", engineer_venues:"엔지니어 공연장 연결" };
const fields: Record<string, string> = {
 venue_name:"연결 공연장",name:"공연장명",display_name:"이름",slug:"주소 슬러그",venue_type:"공연장 유형",district:"자치구",neighborhood:"행정동",area_label:"지역",address_display:"주소",address_normalized:"정규화 주소",nearest_station:"가까운 역",phone:"연락처",email:"이메일",official_url:"공식 홈페이지",active_status:"운영 상태",capacity_people:"수용 인원",seated_capacity:"좌석 인원",standing_capacity:"스탠딩 인원",stage_width_m:"무대 폭(m)",stage_depth_m:"무대 깊이(m)",stage_height_m:"무대 높이(m)",ceiling_height_m:"층고(m)",stage_size:"무대 크기",foh_position:"FOH 위치",video_equipment:"영상 장비",projection_screen:"스크린",rental_hours:"대관 시간",tax_included:"부가세 포함",price_notes:"가격 메모",latitude:"위도",longitude:"경도",location_verified:"지도 위치 검증",geocoded_at:"좌표 확인 시각",geocoded_address:"좌표 기준 주소",address_hash:"주소 확인값",verification_status:"검증 상태",last_checked_at:"마지막 확인일",registration_status:"공연장 등록 상태",registration_source:"등록 출처",registration_checked_at:"등록 확인일",registration_note:"등록 메모",general_notes:"운영 메모",editor_performance:"실제 공연 의견",editor_stage_flow:"무대·동선 의견",editor_operations:"운영 의견",editor_external_engineer:"외부 엔지니어 의견",editor_suitable_for:"적합한 공연 형태",day_type:"요일 구분",price_krw:"대관료(원)",raw_text:"대관 설명",audience_type:"관객 유형",valid_months:"적용 월",included_hours:"포함 시간",notes:"메모",sound_engineer_included:"음향 엔지니어 포함",house_engineer_available:"하우스 엔지니어 이용",external_engineer_allowed:"외부 엔지니어 동반",monitor_engineer_included:"모니터 엔지니어 포함",lighting_operator_included:"조명 오퍼레이터 포함",stage_staff_included:"무대 인력 포함",included_notes:"포함 인력 메모",extra_fee_krw:"추가 비용",raw_extra_fee:"추가 비용 설명",foh_console:"FOH 콘솔",main_pa:"Main PA",monitor_system:"모니터 시스템",stagebox:"스테이지박스",channel_spec:"채널 사양",wired_mics:"유선 마이크",wireless_mics:"무선 마이크",di_boxes:"DI",audio_notes:"음향 메모",waiting_room:"대기실",parking:"주차",elevator:"엘리베이터",easy_load_in:"장비 반입",restroom:"화장실",hvac:"냉난방",accessible:"접근성",wifi:"Wi-Fi",kind:"출처 종류",url:"URL",source_type:"출처 유형",source_url:"출처 URL",source_title:"출처 제목",source_posted_at:"출처 작성일",checked_at:"확인일",posted_at:"게시일",raw_copy:"원문",reliability:"신뢰도",storage_path:"파일 경로",public_url:"파일 URL",alt_text:"사진 설명",sort_order:"표시 순서",file_name:"파일명",file_type:"파일 종류",mime_type:"파일 형식",equipment_id:"장비 ID",category:"장비 분류",raw_description:"장비 설명",quantity:"수량",included:"포함 여부",source_id:"검증 출처 ID",checked_by:"확인자",status:"승인 상태",follow_up_needed:"추가 확인 필요",venue_id:"연결 공연장 ID",engineer_id:"연결 엔지니어 ID",user_id:"프로필 소유자 ID",headline:"한 줄 소개",bio:"소개",region:"활동 지역",career_start_year:"경력 시작 연도",roles:"역할",activity_areas:"활동 범위",specialties:"전문 분야",genres:"장르",skills:"기술",equipment:"사용 장비",credits:"참여 이력",certifications:"자격증",venue_experiences:"공연장 경험",links:"외부 링크",contact_url:"연락 링크",sns_url:"SNS",portfolio_url:"포트폴리오",profile_image_url:"프로필 사진",profile_image_storage_path:"프로필 사진 파일",consent_confirmed:"공개 동의",is_public:"공개 여부",rejection_reason:"반려 사유",approved_at:"승인 시각",experience_note:"공연장 경험 메모"
};
export const changeTableLabel = (name: string) => tables[name] ?? name;
export const changeFieldLabel = (name: string) => fields[name] ?? name;
const values: Record<string, string> = { approved:"승인",pending:"검토 대기",draft:"작성 중",rejected:"반려",weekday:"평일",friday:"금요일",saturday:"토요일",sunday:"일요일",registered:"등록",not_registered:"미등록",unknown:"확인 필요",verification_pending:"확인 중" };
export function changeValue(value: unknown): string {
  if (value == null || value === "") return "미설정";
  if (value === true) return "예";
  if (value === false) return "아니요";
  if (typeof value === "string") return values[value] ?? value;
  return typeof value === "object" ? JSON.stringify(value, null, 2) : String(value);
}
