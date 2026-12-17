import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DangolStatus } from "@/platform/billing/types";
import { ResetAppIcon } from "./ResetAppIcon";

const FREE: DangolStatus = { active: false, plan: null, source: null, trialEndsAt: null, willRenew: false, periodEndsAt: null };
const YEARLY: DangolStatus = { active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: null };
const state = vi.hoisted(() => ({
  /** 스토어가 답한 상태. null이면 스토어에 묻지 못했다(모름), undefined면 답이 오지 않는다 */
  store: null as unknown as DangolStatus | null | undefined,
  current: "night",
  set: [] as string[],
  listeners: [] as ((status: unknown) => void)[],
}));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    available: true,
    storeStatus: () => (state.store === undefined ? new Promise(() => undefined) : Promise.resolve(state.store)),
    subscribe: (listener: (status: unknown) => void) => {
      state.listeners.push(listener);
      return () => undefined;
    },
  },
}));
vi.mock("@/platform/appIcon/appIconBridge", () => ({
  appIconBridge: {
    available: true,
    current: async () => state.current,
    set: async (id: string) => {
      state.set.push(id);
      state.current = id;
    },
  },
}));

beforeEach(() => {
  state.current = "night";
  state.set = [];
  state.listeners = [];
});
afterEach(cleanup);

/** 효과가 돌 틈을 준다 */
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("단골이 끝나면 앱 아이콘이 기본으로 돌아온다", () => {
  it("AC-6 앱을 열 때 스토어가 단골이 아니라고 답하면 단골 아이콘을 기본으로 바꾼다", async () => {
    state.store = FREE;
    render(<ResetAppIcon />);
    await waitFor(() => expect(state.set).toEqual(["basic"]));
  });

  it("AC-6 이미 기본 아이콘이면 바꾸지 않는다(iOS 알림이 뜨지 않는다)", async () => {
    state.store = FREE;
    state.current = "basic";
    render(<ResetAppIcon />);
    await settle();
    await settle();
    expect(state.set).toEqual([]);
  });

  it("AC-6 단골이면 고른 아이콘을 그대로 둔다", async () => {
    state.store = YEARLY;
    render(<ResetAppIcon />);
    await settle();
    await settle();
    expect(state.set).toEqual([]);
  });

  it("AC-6 스토어 답이 오기 전에는 손대지 않는다", async () => {
    state.store = undefined;
    render(<ResetAppIcon />);
    await settle();
    expect(state.set).toEqual([]);
  });

  it("AC-6 스토어에 묻지 못하면 단골인지 모르는 것이라 아이콘을 그대로 둔다", async () => {
    state.store = null;
    render(<ResetAppIcon />);
    await settle();
    await settle();
    expect(state.set).toEqual([]);
  });

  it("AC-6 쓰는 동안 단골이 끝났다는 알림이 와도 바로 바꾸지 않고 다음에 열 때 바꾼다", async () => {
    state.store = YEARLY;
    render(<ResetAppIcon />);
    await settle();
    for (const listener of state.listeners) listener(FREE);
    await settle();
    await settle();
    expect(state.set).toEqual([]);
  });
});
