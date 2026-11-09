// 태도 섹션에서 상태별로 표시되는 칸(0–63, 행 우선). 로고의 글자 칸(M, A, TR, I, X)은 피해 배치했습니다.
// 3D 장면·대체 화면·Trust 섹션이 함께 씁니다. 3D 코드와 분리해 두어야 three.js가 지연 로딩됩니다.
export type TileStatus = 'verified' | 'provided' | 'unknown';

export const statusCells: Record<Exclude<TileStatus, 'verified'>, number[]> = {
  unknown: [6, 15, 23, 29, 36, 39, 53, 60, 62],
  provided: [4, 13, 28, 30, 44, 46, 52, 63],
};
