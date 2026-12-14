/**
 * App Store가 서명한 JWS(거래, 서버 알림 V2)를 검증한다.
 * 신뢰의 근거는 심어 둔 Apple Root CA - G3 한 장이다. 헤더의 x5c 체인을 leaf, 중간 CA, 루트로 이어 검증하고,
 * 마지막 장이 심어 둔 루트와 바이트 단위로 같아야 통과한다. 필요한 것이 모두 토큰 안에 있어 네트워크 없이 끝난다.
 */
import { Buffer } from "node:buffer";
import { verify as verifySignature, X509Certificate } from "node:crypto";
import { APPLE_ROOT_CA_G3 } from "./appleRootCaG3.ts";

/** leaf에 실리는 App Store 영수증 서명 마커 */
const LEAF_MARKER_OID = "1.2.840.113635.100.6.11.1";
/** 중간 CA에 실리는 WWDR 마커 */
const INTERMEDIATE_MARKER_OID = "1.2.840.113635.100.6.2.1";
/** Apple이 싣는 체인은 leaf, WWDR 중간 CA, 루트 세 장이다 */
const CHAIN_LENGTH = 3;

/** 서명 거래(JWSTransactionDecodedPayload) 중 읽는 것. 시각은 epoch ms */
export type AppStoreTransaction = {
  bundleId?: string;
  environment?: string;
  productId?: string;
  transactionId?: string;
  originalTransactionId?: string;
  purchaseDate?: number;
  expiresDate?: number;
  revocationDate?: number;
  signedDate?: number;
  /** 구매할 때 앱이 실은 계정 토큰(로그인한 사람의 id) */
  appAccountToken?: string;
  /** 1 소개 혜택, 2 프로모션, 3 오퍼 코드, 4 윈백 */
  offerType?: number;
  /** FREE_TRIAL, PAY_AS_YOU_GO, PAY_UP_FRONT */
  offerDiscountType?: string;
};

/** 서버 알림 V2(responseBodyV2DecodedPayload) 중 읽는 것 */
export type AppStoreNotification = {
  notificationType?: string;
  subtype?: string;
  notificationUUID?: string;
  signedDate?: number;
  data?: { bundleId?: string; environment?: string; signedTransactionInfo?: string; signedRenewalInfo?: string };
};

/** 검증 실패. 이유는 로그에만 쓰고 응답에는 싣지 않는다 */
export class JwsError extends Error {}

type Tlv = { tag: number; start: number; end: number; next: number };

/** DER TLV 하나. 무한 길이, 범위 초과는 읽기 실패다 */
function readTlv(der: Uint8Array, offset: number): Tlv | null {
  if (offset + 2 > der.length) return null;
  const tag = der[offset]!;
  let cursor = offset + 1;
  let length = der[cursor]!;
  cursor += 1;
  if (length === 0x80) return null;
  if (length > 0x80) {
    const count = length & 0x7f;
    if (count > 4 || cursor + count > der.length) return null;
    length = 0;
    for (let i = 0; i < count; i++) {
      length = length * 256 + der[cursor]!;
      cursor += 1;
    }
  }
  const end = cursor + length;
  if (end > der.length) return null;
  return { tag, start: cursor, end, next: end };
}

function decodeOid(der: Uint8Array, start: number, end: number): string | null {
  const arcs: number[] = [];
  let value = 0;
  let pending = false;
  for (let i = start; i < end; i++) {
    const byte = der[i]!;
    value = value * 128 + (byte & 0x7f);
    pending = true;
    if ((byte & 0x80) === 0) {
      arcs.push(value);
      value = 0;
      pending = false;
    }
  }
  if (pending || arcs.length === 0) return null;
  const first = arcs[0]!;
  const head = first < 80 ? [Math.floor(first / 40), first % 40] : [2, first - 80];
  return [...head, ...arcs.slice(1)].join(".");
}

/**
 * 인증서에 실린 확장의 OID 목록. X509Certificate가 임의 확장을 보여 주지 않아 DER을 직접 걷는다:
 * Certificate, TBSCertificate, [3] extensions, 각 Extension의 첫 필드(extnID). 모양이 어긋나면 빈 배열이라 검증이 실패한다
 */
export function certificateExtensionOids(certificate: X509Certificate): string[] {
  const der = new Uint8Array(certificate.raw);
  const outer = readTlv(der, 0);
  if (!outer || outer.tag !== 0x30) return [];
  const tbs = readTlv(der, outer.start);
  if (!tbs || tbs.tag !== 0x30) return [];
  let cursor = tbs.start;
  while (cursor < tbs.end) {
    const field = readTlv(der, cursor);
    if (!field) return [];
    if (field.tag === 0xa3) {
      const list = readTlv(der, field.start);
      if (!list || list.tag !== 0x30) return [];
      const oids: string[] = [];
      let item = list.start;
      while (item < list.end) {
        const extension = readTlv(der, item);
        if (!extension || extension.tag !== 0x30) return oids;
        const extnId = readTlv(der, extension.start);
        if (extnId && extnId.tag === 0x06) {
          const oid = decodeOid(der, extnId.start, extnId.end);
          if (oid) oids.push(oid);
        }
        item = extension.next;
      }
      return oids;
    }
    cursor = field.next;
  }
  return [];
}

function decodeSegment(segment: string, what: string): Buffer {
  const decoded = Buffer.from(segment, "base64url");
  if (decoded.length === 0) throw new JwsError(`malformed ${what}`);
  return decoded;
}

function parseJson<T>(raw: Buffer, what: string): T {
  try {
    return JSON.parse(raw.toString("utf8")) as T;
  } catch {
    throw new JwsError(`malformed ${what}`);
  }
}

function certificateAt(x5c: string[], index: number): X509Certificate {
  try {
    return new X509Certificate(Buffer.from(x5c[index]!, "base64"));
  } catch {
    throw new JwsError(`malformed certificate at x5c[${index}]`);
  }
}

/** 검증기. roots를 바꾸는 것은 테스트뿐이고, 운영은 언제나 Apple Root CA - G3 한 장이다 */
export function createAppStoreJws(roots: string[] = [APPLE_ROOT_CA_G3], clock: () => number = () => Date.now()) {
  const trusted = roots.map((pem) => new X509Certificate(pem));

  /**
   * 유효기간을 볼 시점. 서명 시각이 과거면 그 시점으로 본다(인증서는 몇 년마다 바뀌는데 거래는 그대로 남는다).
   * 시각이 없거나 미래면 지금으로 본다. 그래서 시각을 늘려 만료를 피할 수 없다
   */
  function validationInstant(payload: unknown): number {
    const now = clock();
    const signedDate = (payload as { signedDate?: unknown } | null)?.signedDate;
    return typeof signedDate === "number" && Number.isFinite(signedDate) && signedDate < now ? signedDate : now;
  }

  function assertChain(chain: X509Certificate[], instant: number) {
    const root = chain[chain.length - 1]!;
    if (!trusted.some((t) => Buffer.from(t.raw).equals(Buffer.from(root.raw)))) throw new JwsError("untrusted root");
    for (let i = 0; i < chain.length - 1; i++) {
      const child = chain[i]!;
      const issuer = chain[i + 1]!;
      if (!child.checkIssued(issuer) || !child.verify(issuer.publicKey)) throw new JwsError("broken chain");
    }
    // 이 루트 아래에는 개발자 인증서도 있다. 영수증 서명 leaf와 WWDR 중간 CA만 가진 확장을 요구한다
    if (!certificateExtensionOids(chain[0]!).includes(LEAF_MARKER_OID)) throw new JwsError("leaf is not an App Store signer");
    if (!certificateExtensionOids(chain[1]!).includes(INTERMEDIATE_MARKER_OID)) throw new JwsError("intermediate is not WWDR");
    // 헤더의 alg만 믿지 않는다. RSA 키 leaf에 ES256을 적는 길을 끊는다
    const key = chain[0]!.publicKey;
    if (key.asymmetricKeyType !== "ec" || key.asymmetricKeyDetails?.namedCurve !== "prime256v1") throw new JwsError("leaf key is not P-256");
    for (const certificate of chain) {
      const from = Date.parse(certificate.validFrom);
      const to = Date.parse(certificate.validTo);
      if (Number.isNaN(from) || Number.isNaN(to) || instant < from || instant > to) throw new JwsError("certificate outside validity");
    }
  }

  /** 검증을 통과한 페이로드. 어느 단계든 실패하면 JwsError */
  function verify<T>(jws: string): T {
    const parts = jws.split(".");
    if (parts.length !== 3) throw new JwsError("malformed jws");
    const [encodedHeader, encodedPayload, encodedSignature] = parts as [string, string, string];
    const header = parseJson<{ alg?: unknown; x5c?: unknown }>(decodeSegment(encodedHeader, "header"), "header");
    if (header.alg !== "ES256") throw new JwsError("unsupported alg");
    const x5c = header.x5c;
    if (!Array.isArray(x5c) || !x5c.every((item): item is string => typeof item === "string")) throw new JwsError("missing chain");
    if (x5c.length !== CHAIN_LENGTH) throw new JwsError("unexpected chain length");
    // 서명 전에 여는 것은 유효기간을 볼 시점 하나뿐이다. 못 믿어도 "지금"으로 돌아갈 뿐이다
    const payload = parseJson<T>(decodeSegment(encodedPayload, "payload"), "payload");
    const chain = x5c.map((_, index) => certificateAt(x5c, index));
    assertChain(chain, validationInstant(payload));
    // App Store 서명은 raw R||S다. dsaEncoding을 빼면 DER로 읽어 늘 실패한다
    const ok = verifySignature(
      "sha256",
      Buffer.from(`${encodedHeader}.${encodedPayload}`, "utf8"),
      { key: chain[0]!.publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(encodedSignature, "base64url"),
    );
    if (!ok) throw new JwsError("signature mismatch");
    return payload;
  }

  return { verify };
}

export type AppStoreJws = ReturnType<typeof createAppStoreJws>;

/** 거래가 소개 혜택 무료 체험으로 시작됐는가 */
export function isTrial(transaction: AppStoreTransaction): boolean {
  return transaction.offerType === 1 && (transaction.offerDiscountType === undefined || transaction.offerDiscountType === "FREE_TRIAL");
}
