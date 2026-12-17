/** 요청의 세션 토큰으로 Supabase Auth에 물어 로그인한 사람의 id를 읽는다. 로그인하지 않았거나 설정이 없으면 null */
export function restUserId(url: string | undefined, publishableKey: string | undefined, fetcher: typeof fetch = fetch): (authorization: string) => Promise<string | null> {
  return async (authorization) => {
    if (!url || !publishableKey) return null;
    const res = await fetcher(`${url}/auth/v1/user`, { headers: { Authorization: authorization, apikey: publishableKey } });
    if (!res.ok) return null;
    const user = await res.json();
    return typeof user?.id === "string" ? user.id : null;
  };
}
