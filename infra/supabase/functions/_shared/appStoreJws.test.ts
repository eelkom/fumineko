import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { X509Certificate } from "node:crypto";
import { certificateExtensionOids, createAppStoreJws, isTrial, JwsError } from "./appStoreJws.ts";
import { CERT, signTestJws, testX5c } from "./testChain.ts";

const NOW = Date.parse("2026-12-14T00:00:00Z");
const verifier = createAppStoreJws([CERT.root], () => NOW);
const payload = { bundleId: "com.fumineko.app", originalTransactionId: "1", signedDate: NOW - 1000 };
const rejects = (jws: string, v = verifier) => assertThrows(() => v.verify(jws), JwsError);

Deno.test("체인이 맞으면 페이로드를 그대로 돌려준다", () => {
  assertEquals(verifier.verify(signTestJws(payload)), payload);
});

Deno.test("기본 검증기는 Apple 루트만 믿어 시험 체인을 거부한다", () => {
  rejects(signTestJws(payload), createAppStoreJws(undefined, () => NOW));
});

Deno.test("마지막 장이 믿는 루트가 아니면 거부한다", () => {
  const [leaf, intermediate] = testX5c(signTestJws(payload));
  rejects(signTestJws(payload, { x5c: [leaf!, intermediate!, intermediate!] }));
});

Deno.test("체인은 정확히 세 장이다", () => {
  const x5c = testX5c(signTestJws(payload));
  rejects(signTestJws(payload, { x5c: [x5c[0]!, x5c[2]!] }));
  rejects(signTestJws(payload, { x5c: [...x5c, x5c[2]!] }));
});

Deno.test("마커 없는 leaf와 마커 없는 중간 CA를 거부한다", () => {
  rejects(signTestJws(payload, { variant: "unmarked" }));
  rejects(signTestJws(payload, { variant: "viaUnmarked" }));
});

Deno.test("RSA 키 leaf는 alg가 ES256이어도 거부한다", () => {
  rejects(signTestJws(payload, { variant: "rsa" }));
});

Deno.test("마커 OID를 인증서 DER에서 직접 뽑는다", () => {
  assertEquals(certificateExtensionOids(new X509Certificate(CERT.leaf)).includes("1.2.840.113635.100.6.11.1"), true);
  assertEquals(certificateExtensionOids(new X509Certificate(CERT.leafUnmarked)).includes("1.2.840.113635.100.6.11.1"), false);
});

Deno.test("만료된 leaf는 지금 서명된 것이면 거부하고, 유효기간 안에 서명된 것이면 받는다", () => {
  rejects(signTestJws({ ...payload, signedDate: NOW - 1000 }, { variant: "expired" }));
  const old = { ...payload, signedDate: Date.parse("2020-06-01T00:00:00Z") };
  assertEquals(verifier.verify(signTestJws(old, { variant: "expired" })), old);
});

Deno.test("서명 시각이 미래면 지금으로 본다", () => {
  rejects(signTestJws({ ...payload, signedDate: NOW + 365 * 86_400_000 * 100 }, { variant: "expired" }));
});

Deno.test("서명이나 페이로드가 바뀌면 거부한다", () => {
  rejects(signTestJws(payload, { tamper: true }));
  const [header, , signature] = signTestJws(payload).split(".");
  const forged = btoa(JSON.stringify({ ...payload, originalTransactionId: "2" })).replaceAll("=", "");
  rejects(`${header}.${forged}.${signature}`);
});

Deno.test("ES256이 아니거나 x5c가 없거나 JWS 모양이 아니면 거부한다", () => {
  rejects(signTestJws(payload, { alg: "HS256" }));
  rejects(signTestJws(payload, { x5c: [] }));
  rejects("not-a-jws");
  rejects("a.b");
});

Deno.test("소개 혜택 무료 체험만 체험이다", () => {
  assertEquals(isTrial({ offerType: 1, offerDiscountType: "FREE_TRIAL" }), true);
  assertEquals(isTrial({ offerType: 1 }), true);
  assertEquals(isTrial({ offerType: 1, offerDiscountType: "PAY_AS_YOU_GO" }), false);
  assertEquals(isTrial({ offerType: 2, offerDiscountType: "FREE_TRIAL" }), false);
  assertEquals(isTrial({}), false);
});
