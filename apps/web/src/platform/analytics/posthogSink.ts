import type { AnalyticsEvent, Sink } from "@fumineko/analytics";

/** 키만 있고 주소가 없을 때 쓰는 곳(US Cloud) */
export const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";

/** 불러오는 동안 모아 둘 일의 수. 넘치면 오래된 것부터 버린다 */
const MAX_PENDING = 50;

/** 켠 PostHog에서 쓰는 것 */
export interface PostHogClient {
  capture(name: string, props: Record<string, unknown>): unknown;
  /** 익명 기기 식별자를 계정의 익명 분석 식별자에 잇는다 */
  identify(distinctId: string): unknown;
  /** 새 익명 식별자로 바꾼다. 참이면 기기 식별자($device_id)까지 바꾼다 */
  reset(resetDeviceId?: boolean): unknown;
}

/** SDK와 설정을 따로 받아 켠다. 첫 진입 JS에 실리지 않는다 */
export type LoadPostHog = (key: string, host: string) => Promise<PostHogClient>;

export const loadPostHog: LoadPostHog = (key, host) => import("./posthog").then((m) => m.startPostHog(key, host));

interface PostHogSinkOptions {
  key: string;
  host: string;
  load: LoadPostHog;
  onError: (error: unknown) => void;
  /** 버린 뒤 늦게 불러온 SDK가 저장소에 식별자를 다시 썼을 때 그것을 지운다 */
  onDiscarded?: () => void;
  /** 모든 이벤트에 붙일 속성. 보내는 때에 읽는다 */
  commonProps?: () => Record<string, unknown>;
}

export type PostHogSink = Sink & {
  identify(distinctId: string): void;
  reset(): void;
  /** 모아 둔 일을 버리고, 불러온 SDK는 기기 식별자까지 새로 바꾼다(SDK를 새로 불러오지 않는다). 불러오는 중이면 다 불러온 뒤 같은 일을 한다 */
  discardPending(): void;
};

type Op = (client: PostHogClient) => void;

/**
 * PostHog로 보내는 곳. 첫 일(이벤트, 계정 잇기, 새 식별자)에서 SDK를 불러오고, 불러오는 동안의 일은 모았다가 순서대로 한다.
 * 불러오지 못하면 모은 것을 버리고 그 뒤로는 보내지 않는다(다시 시도하지 않는다).
 */
export function createPostHogSink({ key, host, load, onError, onDiscarded, commonProps }: PostHogSinkOptions): PostHogSink {
  let client: PostHogClient | null = null;
  let pending: Op[] | null = null;
  let failed = false;
  let discarded = false;

  const wipe = (target: PostHogClient) => {
    run(target, (c) => c.reset(true));
    onDiscarded?.();
  };

  const run = (target: PostHogClient, op: Op) => {
    try {
      op(target);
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
        if (discarded) return wipe(loaded);
        for (const op of queued) run(loaded, op);
      },
      (error: unknown) => {
        failed = true;
        pending = null;
        onError(error);
      },
    );
  };

  const enqueue = (op: Op) => {
    discarded = false;
    if (client) return run(client, op);
    if (failed) return;
    if (pending) {
      pending.push(op);
      if (pending.length > MAX_PENDING) pending.shift();
      return;
    }
    pending = [op];
    start();
  };

  const sink = ({ name, props }: AnalyticsEvent) => enqueue((c) => c.capture(name, { ...props, ...commonProps?.() }));
  return Object.assign(sink, {
    identify: (distinctId: string) => enqueue((c) => c.identify(distinctId)),
    reset: () => enqueue((c) => c.reset(true)),
    discardPending: () => {
      if (client) return wipe(client);
      if (pending) {
        pending.length = 0;
        discarded = true;
      }
    },
  });
}
