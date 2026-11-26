import type { AnalyticsEvent, Sink } from "@fumineko/analytics";

/** 키만 있고 주소가 없을 때 쓰는 곳(US Cloud) */
export const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";

/** 불러오는 동안 모아 둘 이벤트 수. 넘치면 오래된 것부터 버린다 */
const MAX_PENDING = 50;

/** 켠 PostHog에서 쓰는 것 */
export interface PostHogClient {
  capture(name: string, props: Record<string, unknown>): unknown;
}

/** SDK와 설정을 따로 받아 켠다. 첫 진입 JS에 실리지 않는다 */
export type LoadPostHog = (key: string, host: string) => Promise<PostHogClient>;

export const loadPostHog: LoadPostHog = (key, host) => import("./posthog").then((m) => m.startPostHog(key, host));

interface PostHogSinkOptions {
  key: string;
  host: string;
  load: LoadPostHog;
  onError: (error: unknown) => void;
}

/**
 * PostHog로 보내는 곳. 첫 이벤트에서 SDK를 불러오고, 불러오는 동안의 이벤트는 모았다가 순서대로 보낸다.
 * 불러오지 못하면 모은 것을 버리고 그 뒤로는 보내지 않는다(다시 시도하지 않는다).
 */
export function createPostHogSink({ key, host, load, onError }: PostHogSinkOptions): Sink {
  let client: PostHogClient | null = null;
  let pending: AnalyticsEvent[] | null = null;
  let failed = false;

  const send = (target: PostHogClient, { name, props }: AnalyticsEvent) => {
    try {
      target.capture(name, props);
    } catch (error) {
      onError(error);
    }
  };

  const start = () => {
    load(key, host).then(
      (loaded) => {
        client = loaded;
        const queued = pending ?? [];
        pending = null;
        for (const event of queued) send(loaded, event);
      },
      (error: unknown) => {
        failed = true;
        pending = null;
        onError(error);
      },
    );
  };

  return (event) => {
    if (client) return send(client, event);
    if (failed) return;
    if (pending) {
      pending.push(event);
      if (pending.length > MAX_PENDING) pending.shift();
      return;
    }
    pending = [event];
    start();
  };
}
