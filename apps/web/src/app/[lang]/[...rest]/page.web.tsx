import { notFound } from "next/navigation";

/** 없는 경로도 언어 레이아웃 안의 not-found로 보낸다. */
export default function CatchAll() {
  notFound();
}
