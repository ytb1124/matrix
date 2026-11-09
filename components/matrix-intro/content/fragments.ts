// 문제 장면에서 흩어진 64개 조각. 각 조각은 실제 공연 준비 자료처럼 그려집니다(scene/atlas.ts).
// [종류, 제목, 날짜 표기] — 날짜가 '?'이면 '확인일 ?' 표시가 붙습니다.
// 출처 순서는 장면의 클러스터와 정렬 후 격자의 행 순서를 결정합니다.

export const sources = ['홈페이지', '뮬·SNS', 'PDF·도면', '프로그램', 'DM·전화'] as const;
export type Source = (typeof sources)[number];

export type FragmentKind =
  | 'web' | 'plan' | 'circuit'
  | 'mule' | 'sns'
  | 'rider' | 'io' | 'plot' | 'gear'
  | 'sim' | 'rta' | 'console' | 'cad' | 'daw'
  | 'dm' | 'memo';

const items: Record<Source, [FragmentKind, string, string][]> = {
  홈페이지: [
    ['web', '대관 안내', '2024.11'], ['plan', '평면도 1F', '2021.10'], ['web', '시설 소개', '2023.04'],
    ['web', '공지사항', '2022.08'], ['plan', '무대 단면도', '?'], ['web', '대관료 · 문의 바람', '?'],
    ['circuit', '전원 계통도', '?'], ['web', '보유 장비', '2019'], ['plan', '객석 배치도', '2023.12'],
    ['web', '자주 묻는 질문', '?'], ['web', '반입구 안내', '?'], ['plan', '로드인 동선', '2025.02'], ['web', '갤러리', '?'],
  ],
  '뮬·SNS': [
    ['mule', '[대관] 홍대 라이브클럽', '2024.05'], ['sns', '드럼 새로 들임', '2022.03'], ['mule', '장비 사진 올립니다', '2022.03'],
    ['sns', '콘솔 교체 완료', '2021.09'], ['mule', '모니터 몇 대인가요?', '?'], ['sns', '공연 사진', '2023.07'],
    ['mule', '리허설 시간 질문', '?'], ['sns', '조명 업그레이드', '2023.02'], ['mule', '백라인 대여 가능?', '?'],
    ['sns', '라인어레이?', '2020'], ['mule', '엔지니어 구합니다', '2024.10'], ['sns', '이번 주 대관 마감', '2024.05'], ['mule', '공연장 후기', '?'],
  ],
  'PDF·도면': [
    ['rider', 'TECHNICAL RIDER', '2022'], ['io', 'INPUT LIST', '2022'], ['plot', 'STAGE PLOT', '2021'],
    ['gear', 'EQUIPMENT LIST', '2022'], ['circuit', 'SIGNAL FLOW', '2020'], ['io', 'PATCH SHEET', '?'],
    ['plot', 'STAGE PLOT v2', '?'], ['gear', 'BACKLINE', '2022'], ['rider', 'HOSPITALITY', '?'],
    ['io', 'MONITOR MIX', '2022'], ['circuit', 'POWER DIST.', '?'], ['gear', 'MIC LIST', '2020'],
    ['plot', 'LIGHT PLOT', '?'], ['rider', '개정판 확인 필요', '?'],
  ],
  프로그램: [
    ['sim', 'SPL 예측', '2024.03'], ['rta', 'RTA 측정', '?'], ['console', '콘솔 씬 파일', '2023.11'],
    ['cad', '3D 공간 모델', '?'], ['sim', '커버리지 시뮬레이션', '?'], ['daw', '멀티트랙 세션', '2024.06'],
    ['rta', '전달함수', '2022.09'], ['console', '모니터 믹스 씬', '?'], ['cad', '스피커 배치', '2021.05'], ['sim', '딜레이 정렬', '?'],
  ],
  'DM·전화': [
    ['dm', '콘솔 모델이 뭔가요?', '?'], ['memo', '서브 2개?', '2025.03'], ['dm', '확인 후 연락드릴게요', '?'],
    ['dm', 'IEM 가능할까요?', '?'], ['memo', '담당자 부재', '?'], ['dm', '장비 리스트 보내주세요', '?'],
    ['memo', 'DI 있다고 함', '2024.10'], ['dm', '리허설 몇 시부터?', '?'], ['memo', '조명은 고정', '2024.10'],
    ['dm', '사진으로 대신할게요', '?'], ['memo', '직접 와서 보라고', '?'], ['dm', '읽음', '?'],
    ['memo', '드럼 셸만', '2025.03'], ['dm', '내일 다시 문의', '?'],
  ],
};

export interface Fragment {
  source: Source;
  sourceIndex: number;
  kind: FragmentKind;
  text: string;
  date: string;
}

export const fragments: Fragment[] = (() => {
  const out: Fragment[] = [];
  sources.forEach((s, si) => items[s].forEach(([kind, text, date]) => out.push({ source: s, sourceIndex: si, kind, text, date })));
  return out.slice(0, 64);
})();
