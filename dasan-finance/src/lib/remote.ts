/** 서버(Supabase)에 저장하고 성공 여부를 반환한다. 실패하면 사용자에게 알린다. */
export async function saveRemote(
  url: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown,
): Promise<boolean> {
  let reason = "서버에 연결할 수 없습니다.";
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.ok) return true;
    const data = await res.json().catch(() => ({}));
    reason =
      res.status === 401
        ? "로그인이 만료되었습니다. 새로고침 후 다시 로그인해주세요."
        : data.error || `오류 코드 ${res.status}`;
  } catch {
    // 네트워크 오류: 기본 메시지 사용
  }
  alert(`Supabase에 저장하지 못했습니다.\n${reason}`);
  return false;
}

/** 이전 버전이 브라우저에 남긴 자료를 읽는다. */
export function readLocal<T>(key: string): T | null {
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null;
  }
}
