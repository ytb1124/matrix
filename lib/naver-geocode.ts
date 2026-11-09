type GeocodeAddress = {
  x?: string;
  y?: string;
  roadAddress?: string;
  jibunAddress?: string;
};

type GeocodeResponse = {
  v2?: { addresses?: GeocodeAddress[] };
  result?: { items?: Array<{ address?: string; point?: { x?: number; y?: number } }> };
};

type NaverService = {
  Status: { OK: string };
  geocode: (options: { query: string }, callback: (status: string, response: GeocodeResponse) => void) => void;
};

type NaverRoot = { maps?: { Service?: NaverService } };

export type GeocodeResult = {
  latitude: number;
  longitude: number;
  matchedAddress: string;
};

function currentNaver() {
  return (window as typeof window & { naver?: NaverRoot }).naver;
}

function loadGeocoder(clientId: string) {
  return new Promise<NaverService>((resolve, reject) => {
    const available = currentNaver()?.maps?.Service;
    if (available) { resolve(available); return; }

    const existing = document.querySelector<HTMLScriptElement>("script[data-matrix-naver-geocoder]");
    const finish = () => {
      const service = currentNaver()?.maps?.Service;
      if (service) resolve(service);
      else reject(new Error("Naver geocoder를 초기화하지 못했습니다."));
    };
    const fail = () => reject(new Error("Naver geocoder를 불러오지 못했습니다."));
    if (existing) {
      existing.addEventListener("load", finish, { once: true });
      existing.addEventListener("error", fail, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.dataset.matrixNaverGeocoder = "true";
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(clientId)}&submodules=geocoder`;
    script.async = true;
    script.addEventListener("load", finish, { once: true });
    script.addEventListener("error", fail, { once: true });
    document.head.appendChild(script);
  });
}

export async function geocodeNaverAddress(address: string, clientId: string): Promise<GeocodeResult> {
  const query = address.trim();
  if (!query) throw new Error("주소를 입력해 주세요.");
  if (!clientId) throw new Error("Naver Maps Client ID가 설정되지 않았습니다.");
  const service = await loadGeocoder(clientId);

  return new Promise<GeocodeResult>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("주소 좌표 변환 시간이 초과되었습니다.")), 15_000);
    service.geocode({ query }, (status, response) => {
      window.clearTimeout(timeout);
      if (status !== service.Status.OK) { reject(new Error("주소 좌표 변환 요청에 실패했습니다.")); return; }

      const addressResult = response.v2?.addresses?.[0];
      const legacyResult = response.result?.items?.[0];
      const longitude = Number(addressResult?.x ?? legacyResult?.point?.x);
      const latitude = Number(addressResult?.y ?? legacyResult?.point?.y);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) { reject(new Error("입력한 주소에서 좌표를 찾지 못했습니다.")); return; }

      resolve({
        latitude,
        longitude,
        matchedAddress: addressResult?.roadAddress || addressResult?.jibunAddress || legacyResult?.address || query,
      });
    });
  });
}
