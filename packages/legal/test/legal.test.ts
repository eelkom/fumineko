import { describe, expect, it } from "vitest";
import { LEGAL_SOURCES } from "../generated/sources";
import { LEGAL_DOCS, LEGAL_LOCALES, LEGAL_VERSIONS, OPERATOR, legalMarkdown, parseLegal } from "../src";

const all = LEGAL_DOCS.flatMap((doc) => LEGAL_LOCALES.map((locale) => [doc, locale] as const));
const headings = (markdown: string) => parseLegal(markdown).filter((b) => b.kind === "heading");

describe("원문", () => {
  it.each(all)("AC-1 %s의 %s 원문이 있다", (doc, locale) => {
    expect(LEGAL_SOURCES[doc][locale].trim()).not.toBe("");
  });

  it.each(LEGAL_DOCS)("AC-1 %s는 판과 시행일이 상수 하나에 있다", (doc) => {
    expect(LEGAL_VERSIONS[doc].version).toMatch(/^\d+\.\d+$/);
    expect(LEGAL_VERSIONS[doc].effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each(all)("AC-2 %s의 %s는 자리표시자를 모두 채운다", (doc, locale) => {
    expect(legalMarkdown(doc, locale)).not.toMatch(/\{\{|\}\}/);
  });

  it("AC-2 운영자는 이름 없이 운영자와 문의 메일로만 드러나고, 보호책임자는 담당으로 적는다", () => {
    expect(OPERATOR.contact).toBe("contact@fumineko.com");
    // 결제가 없는 웹에는 어느 문서에도, 앱에서도 이용약관 밖에는 사업자 정보를 내보이지 않는다
    const hidden = [OPERATOR.businessNumber, ...LEGAL_LOCALES.flatMap((l) => [OPERATOR.tradeName[l], OPERATOR.representative[l], OPERATOR.address[l]])];
    const shown = [...all.map(([doc, locale]) => [doc, locale, false] as const), ...all.filter(([doc]) => doc !== "terms").map(([doc, locale]) => [doc, locale, true] as const)];
    for (const [doc, locale, withOperator] of shown) {
      const text = legalMarkdown(doc, locale, { withOperator });
      for (const value of hidden) expect(text, `${doc} ${locale}`).not.toContain(value);
      expect(text, `${doc} ${locale}`).not.toMatch(/통신판매|Mail-order|通信販売|사업자등록번호|Business registration|事業者登録番号|사업자 등록 뒤|after business registration|事業者登録後/);
    }
    expect(legalMarkdown("privacy", "ko")).toContain("| 보호책임자 | 개인정보 보호 담당 |");
    expect(legalMarkdown("privacy", "en")).toContain("| Privacy officer | Privacy team |");
    expect(legalMarkdown("privacy", "ja")).toContain("| 保護責任者 | 個人情報保護担当 |");
    for (const doc of LEGAL_DOCS) expect(legalMarkdown(doc, "ko")).toContain("[contact@fumineko.com](mailto:contact@fumineko.com)");
  });

  it.each([
    ["ko", "운영자 정보", ["| 상호 | 싱크런 랩스 |", "| 대표자 | 이창목 |", "| 사업자등록번호 | 656-09-03142 |", "| 주소 | 경상북도 경산시 대학로8길 32 |", "| 문의 | [contact@fumineko.com](mailto:contact@fumineko.com) |"]],
    ["en", "Operator information", ["| Business name | SyncRun Labs |", "| Representative | Changmok Lee |", "| Business registration number | 656-09-03142 |", "| Address | 32 Daehak-ro 8-gil, Gyeongsan-si, Gyeongsangbuk-do, Republic of Korea |", "| Contact | [contact@fumineko.com](mailto:contact@fumineko.com) |"]],
    ["ja", "運営者情報", ["| 商号 | SyncRun Labs |", "| 代表者 | Changmok Lee |", "| 事業者登録番号 | 656-09-03142 |", "| 住所 | 大韓民国 慶尚北道 慶山市 大学路8キル 32 |", "| お問い合わせ | [contact@fumineko.com](mailto:contact@fumineko.com) |"]],
  ] as const)("운영자 정보 AC-1 AC-2 AC-4 앱의 %s 이용약관은 웹 약관 맨 끝에 운영자 정보 표만 더하고, 주소는 건물번호까지다", (locale, title, rows) => {
    const web = legalMarkdown("terms", locale);
    const app = legalMarkdown("terms", locale, { withOperator: true });
    expect(app.startsWith(web)).toBe(true);
    const added = app.slice(web.length);
    expect(parseLegal(added).map((b) => b.kind)).toEqual(["heading", "table"]);
    expect(added.trim().split("\n")).toEqual([`## ${title}`, "", expect.stringMatching(/^\|/), "| --- | --- |", ...rows]);
  });

  it.each(LEGAL_DOCS)("AC-1 %s의 번역은 정본과 같은 제목 구조다", (doc) => {
    const base = headings(LEGAL_SOURCES[doc].ko).map((h) => h.kind === "heading" && h.level);
    for (const locale of LEGAL_LOCALES) expect(headings(LEGAL_SOURCES[doc][locale]).map((h) => h.kind === "heading" && h.level), locale).toEqual(base);
  });

  it("처리를 맡은 곳의 문의처에 나중에 적는다는 빈칸이 없다", () => {
    for (const locale of ["ko", "en", "ja"] as const) {
      expect(LEGAL_SOURCES.privacy[locale]).toContain("PostHog privacy@posthog.com");
      expect(LEGAL_SOURCES.privacy[locale]).not.toMatch(/확인 뒤 적습니다|to be added|確認後に記載/);
    }
  });

  it("AC-3 처리방침이 법이 정한 항목을 모두 담는다", () => {
    const titles = headings(LEGAL_SOURCES.privacy.ko).map((h) => (h.kind === "heading" ? h.text : "")).join("\n");
    const required = ["목적", "항목", "보유 기간", "파기", "제3자 제공", "위탁", "국외 이전", "권리", "만 14세 미만", "안전성 확보", "자동 수집", "보호책임자", "변경"];
    for (const word of required) expect(titles, word).toContain(word);
    // 위탁과 국외 이전 표는 이전 항목, 국가, 보관 위치, 보유 기간을 칸으로 가진다
    const transfer = parseLegal(LEGAL_SOURCES.privacy.ko).find((b) => b.kind === "table" && JSON.stringify(b.head).includes("처리를 맡은 곳"));
    expect(JSON.stringify(transfer?.kind === "table" && transfer.head)).toMatch(/처리를 맡은 곳\(국가\).*이전 항목.*보관 위치.*보유 기간/);
    // 국외 이전의 시기와 방법, 근거, 거부 방법과 효과, 파기 절차, 열람 청구를 받는 곳
    for (const phrase of ["이전 시기와 방법", "제28조의8", "거부 방법과 그 효과", "파기 절차", "열람 청구"]) expect(LEGAL_SOURCES.privacy.ko, phrase).toContain(phrase);
    for (const vendor of ["Supabase", "Vercel", "PostHog", "Sentry", "Google", "Cloudflare"]) expect(LEGAL_SOURCES.privacy.ko, vendor).toContain(vendor);
  });

  it("AC-1 처리방침의 부칙에 판과 시행일이 상수에서 채워진다", () => {
    expect(legalMarkdown("privacy", "ko")).toContain("| 1.0 | 2026-12-01 | 처음 만듦 |");
    expect(legalMarkdown("privacy", "en")).toContain("| 1.0 | 2026-12-01 | First version |");
  });

  it("AC-3 세 문서는 1.0이고 처음 시행일을 쓰며, 약관과 처리방침의 부칙 판 표는 1.0 한 줄이다", () => {
    for (const doc of ["terms", "privacy", "account-delete"] as const) expect(LEGAL_VERSIONS[doc]).toEqual({ version: "1.0", effectiveDate: "2026-12-01" });
    expect(LEGAL_VERSIONS.tokushoho).toEqual({ version: "1.0", effectiveDate: "2026-12-16" });
    for (const doc of ["terms", "privacy"] as const) {
      for (const locale of LEGAL_LOCALES) {
        const table = parseLegal(legalMarkdown(doc, locale)).filter((b) => b.kind === "table").at(-1);
        expect(table?.kind === "table" && table.rows.length, `${doc} ${locale}`).toBe(1);
      }
    }
  });

  it("AC-8 처리방침이 백업을 맡은 곳과 보관 기간을 위탁 표에 밝힌다", () => {
    const rows = {
      ko: ["| Cloudflare, Inc.(미국) | 암호화한 백업 보관(Cloudflare R2) | 로그인 정보, 동기화한 기록, 동의 기록, 단골 구매 항목 | 아시아 태평양 지역 등 | 백업을 만든 날로부터 30일(지나면 하루 안에 삭제) |", "| GitHub, Inc.(미국) | 백업 작업 실행(GitHub Actions) |"],
      en: ["| Cloudflare, Inc. (USA) | Storing encrypted backups (Cloudflare R2) |", "| 30 days from when the backup was made (then deleted within a day) |", "| GitHub, Inc. (USA) | Running the backup job (GitHub Actions) |"],
      ja: ["| Cloudflare, Inc.（米国） | 暗号化したバックアップの保管（Cloudflare R2） |", "| バックアップを作った日から30日（過ぎると1日以内に削除） |", "| GitHub, Inc.（米国） | バックアップ作業の実行（GitHub Actions） |"],
    } as const;
    for (const locale of LEGAL_LOCALES) for (const row of rows[locale]) expect(LEGAL_SOURCES.privacy[locale], locale).toContain(row);
    // 메일 전달은 그대로 Cloudflare가 맡는다
    expect(LEGAL_SOURCES.privacy.ko).toContain("| Cloudflare, Inc.(미국) | 문의 메일 전달 |");
  });

  it("Apple 로그인 AC-1 AC-2 처리방침이 Apple 로그인으로 받는 정보와 Apple을 위탁 표에 세 언어 모두 적는다", () => {
    const expected = {
      ko: ["Apple 계정 이메일(이용자가 이메일 가리기를 고르면 Apple이 만든 전달용 주소)", "| Google이나 Apple로 로그인할 때 |", "| Apple Inc.(미국) | 로그인 수단 | 로그인 정보 |"],
      en: ["Apple account email (or a relay address made by Apple if you choose Hide My Email)", "| When you sign in with Google or Apple |", "| Apple Inc. (USA) | Sign-in | Sign-in information |"],
      ja: ["Appleアカウントのメールアドレス（「メールを非公開」を選ぶとAppleが作る転送用アドレス）", "| GoogleまたはAppleでログインするとき |", "| Apple Inc.（米国） | ログイン手段 | ログイン情報 |"],
    } as const;
    for (const locale of LEGAL_LOCALES) for (const text of expected[locale]) expect(LEGAL_SOURCES.privacy[locale], locale).toContain(text);
    // 앱은 Apple에 이메일만 요청하므로 Apple이 넘겨주는 이름은 적지 않는다
    expect(LEGAL_SOURCES.privacy.ko).not.toContain("이름(Apple이 넘겨주는 값)");
  });

  it("Vercel 방문 통계 AC-5 처리방침이 방문 통계의 목적, 항목, 1개월 보관, 쿠키 없음을 적는다", () => {
    const says = {
      ko: ["웹 서비스 호스팅, 방문 통계 |", "방문한 화면 주소, 들어온 사이트", "방문 통계 1개월 |", "방문 통계도 쿠키를 쓰지 않고"],
      en: ["Hosting the web service, visit statistics |", "addresses of pages visited, referring site", "visit statistics 1 month |", "Visit statistics also use no cookies"],
      ja: ["ウェブサービスのホスティング、訪問統計 |", "訪問したページのアドレス、流入元のサイト", "訪問統計 1か月 |", "訪問統計もCookieを使わず"],
    } as const;
    for (const locale of LEGAL_LOCALES) for (const text of says[locale]) expect(LEGAL_SOURCES.privacy[locale], locale).toContain(text);
  });

  it("이용 분석 AC-5 처리방침이 이용 분석의 목적, 항목, 보관, 계정 묶기, 끄는 방법, 저장소 식별자를 적고 판은 1.0이다", () => {
    const says = {
      ko: ["| PostHog, Inc.(미국) | 서비스 개선을 위한 이용 통계 분석 | 서비스 이용 기록, 기기 정보, 익명 기기 식별자,", "| 이용 기록 30일, 통계 1년 |", "그대로 보내지 않고 바꾼 값(가명)으로", "설정 화면의 개인정보 묶음에서 끌 수 있고", "익명 기기 식별자를 남겨 다시 방문하면 같은 이용자로 셉니다", "서비스 이용 기록, 익명 기기 식별자 |"],
      en: ["| PostHog, Inc. (USA) | Usage statistics analysis to improve the Service | Service usage records, device information, anonymous device identifier,", "| Usage records 30 days, statistics 1 year |", "a pseudonymous value derived from the account identifier", "turn usage analytics off under Privacy in Settings", "so a return visit counts as the same user", "service usage records, anonymous device identifier |"],
      ja: ["| PostHog, Inc.（米国） | サービス改善のための利用統計の分析 | サービスの利用記録、端末情報、匿名の端末識別子、", "| 利用記録30日、統計1年 |", "変換した値（仮名）", "設定画面の「プライバシー」でオフにでき", "再び訪れたときに同じ利用者として数えます", "サービスの利用記録、匿名の端末識別子 |"],
    } as const;
    for (const locale of LEGAL_LOCALES) {
      for (const text of says[locale]) expect(LEGAL_SOURCES.privacy[locale], locale).toContain(text);
      expect(LEGAL_SOURCES.privacy[locale], locale).not.toMatch(/따로 끄는 설정은 없으며|no separate setting to turn them off|個別にオフにする設定はありません。望まない/);
    }
    expect(LEGAL_VERSIONS.privacy.version).toBe("1.0");
  });

  it("AC-8 계정을 지워도 백업에는 30일 동안 남았다가 지워진다고 처리방침과 회원탈퇴 안내에 적는다", () => {
    const phrases = {
      ko: { privacy: "그 백업을 만든 날로부터 30일이 지나면 늦어도 하루 안에 지워집니다", delete: "백업을 만든 날로부터 30일이 지나면 늦어도 하루 안에 지워집니다" },
      en: { privacy: "deleted within a day once 30 days have passed since that backup was made", delete: "deleted within a day once 30 days have passed since the backup was made" },
      ja: { privacy: "そのバックアップを作った日から30日が過ぎると、遅くとも1日以内に削除されます", delete: "バックアップを作った日から30日が過ぎると、遅くとも1日以内に削除されます" },
    } as const;
    for (const locale of LEGAL_LOCALES) {
      expect(LEGAL_SOURCES.privacy[locale], locale).toContain(phrases[locale].privacy);
      expect(LEGAL_SOURCES["account-delete"][locale], locale).toContain(phrases[locale].delete);
    }
  });

  it("Apple 계정 탈퇴 AC-1 AC-2 회원탈퇴 안내가 설정에서 탈퇴하는 길, Apple 연결 끊기, 이메일 가리기 주소로 요청하는 길을 세 언어로 적는다", () => {
    const says = {
      ko: ["Google이나 Apple로 로그인해 계정을 만들었다면", "오른쪽 위 톱니를 눌러 설정을 엽니다", "3. 계정에서 회원탈퇴를 누릅니다.", "Apple 로그인은 iPhone 앱에만 있습니다", "Apple 확인 창이 한 번 더 뜨고", "로그인 및 보안의 Apple로 로그인 목록에서 후미냥을 지웁니다", "그 전달용 주소를 적어 주세요"],
      en: ["signing in with Google or Apple", "tap the gear at the top right to open Settings", "3. Under Account, tap Delete account.", "Apple sign-in is only in the iPhone app", "an Apple confirmation appears once more", "go to Sign-In & Security, and remove Fumineko from the Sign in with Apple list", "please include that relay address in your email"],
      ja: ["GoogleまたはAppleでログインしてアカウントを作った場合は", "右上の歯車を押して「設定」を開きます", "3. 「アカウント」で「退会」を押します。", "AppleログインはiPhoneアプリだけにあります", "Appleの確認画面がもう一度表示され", "「サインインとセキュリティ」の「Appleでサインイン」の一覧からふみねこを削除します", "メールにその転送用アドレスを書いてください"],
    } as const;
    for (const locale of LEGAL_LOCALES) {
      for (const text of says[locale]) expect(LEGAL_SOURCES["account-delete"][locale], locale).toContain(text);
      // 지금 화면에 없는 자리(기록 지키기)로 안내하지 않는다
      expect(LEGAL_SOURCES["account-delete"][locale], locale).not.toMatch(/기록 지키기|Keep your records|記録のバックアップ/);
    }
  });

  it("두 스토어 AC-1 회원탈퇴 안내가 탈퇴해도 남는 App Store와 Google Play 구독을 각각 어디서 해지하고 다시 쓰는지 세 언어로 적는다", () => {
    const says = {
      ko: ["탈퇴해도 App Store나 Google Play 구독은 해지되지 않습니다", "iPhone은 기기의 설정에서 Apple 계정의 구독으로", "Android는 Google Play 앱의 정기 결제로", "같은 Apple 계정이나 Google Play 계정이면"],
      en: ["does not cancel your App Store or Google Play subscription", "On iPhone, cancel in your device Settings under your Apple Account's Subscriptions", "On Android, cancel under Subscriptions in the Google Play app", "With the same Apple Account or Google Play account"],
      ja: ["退会してもApp StoreやGoogle Playのサブスクリプションは解約されません", "iPhoneは端末の設定でAppleアカウントのサブスクリプションを開き", "AndroidはGoogle Playアプリの定期購入を開き", "同じAppleアカウントまたはGoogle Playアカウントなら"],
    } as const;
    for (const locale of LEGAL_LOCALES) for (const text of says[locale]) expect(LEGAL_SOURCES["account-delete"][locale], locale).toContain(text);
  });

  it("두 스토어 AC-2 앱 마켓의 정의, 결제 수단을 처리하는 곳, 동작 환경이 iPhone과 Android를 함께 적는다", () => {
    const says = {
      ko: { terms: '"앱 마켓"은 App Store나 Google Play처럼', privacy: "결제 수단 정보는 Apple이나 Google이 처리하며", tokushoho: "iOS 16.0 이상의 iPhone, Android 8.0 이상의 휴대폰" },
      en: { terms: "such as the App Store or Google Play where", privacy: "Payment method details are handled by Apple or Google;", tokushoho: "iPhone with iOS 16.0 or later, or a phone with Android 8.0 or later" },
      ja: { terms: "App StoreやGoogle Playのように", privacy: "お支払い方法の情報はAppleまたはGoogleが処理し", tokushoho: "iOS 16.0以上のiPhone、Android 8.0以上のスマートフォン" },
    } as const;
    for (const locale of LEGAL_LOCALES) {
      for (const doc of ["terms", "privacy", "tokushoho"] as const) expect(LEGAL_SOURCES[doc][locale], `${doc} ${locale}`).toContain(says[locale][doc]);
    }
  });

  it("AC-9 원문에 대시와 가운뎃점을 쓰지 않는다", () => {
    expect(JSON.stringify(LEGAL_SOURCES)).not.toMatch(/[–—·]/);
  });
});

describe("일본 특정상거래법 표기", () => {
  /** 목록 한 줄이 "**항목**: 내용"이다 */
  const rowsOf = (locale: (typeof LEGAL_LOCALES)[number]) =>
    parseLegal(LEGAL_SOURCES.tokushoho[locale])
      .flatMap((b) => (b.kind === "list" ? b.items : []))
      .map(([item, ...rest]) => [item?.text, rest.map((p) => p.text).join("")] as const);

  it("AC-1 광고에 꼭 적을 항목이 세 언어에 같은 수로 있다", () => {
    expect(rowsOf("ja").map(([item]) => item)).toEqual(["販売事業者、代表者、所在地、電話番号", "お問い合わせ", "販売価格", "販売価格以外の費用", "支払方法", "支払時期", "提供時期", "自動更新", "解約", "返品と返金", "動作環境"]);
    for (const locale of LEGAL_LOCALES) {
      expect(rowsOf(locale), locale).toHaveLength(11);
      for (const [item, text] of rowsOf(locale)) expect(text.length, `${locale} ${item}`).toBeGreaterThan(5);
    }
  });

  it("AC-1 AC-3 판매자 정보는 청구하면 알리고, 체험 결제와 해지는 약관과 같은 조건을 적는다", () => {
    const says = {
      ko: ["청구하시면 지체 없이 이메일로", "소비세 포함", "체험이 끝날 때 처음 결제", "구독 설정에서 언제든 해지", "이미 결제한 기간이 끝날 때까지"],
      en: ["without delay on request", "consumption tax included", "the first charge is made when the trial ends", "Cancel anytime in the subscription settings", "until the period you paid for ends"],
      ja: ["ご請求があれば遅滞なくメールで", "消費税込み", "体験の終了時に最初の支払い", "サブスクリプション設定からいつでも解約", "支払い済みの期間が終わるまで"],
    };
    for (const locale of LEGAL_LOCALES) {
      for (const text of says[locale]) expect(LEGAL_SOURCES.tokushoho[locale], locale).toContain(text);
      // 약관에 없는 해지 기한을 따로 만들지 않는다
      expect(LEGAL_SOURCES.tokushoho[locale], locale).not.toMatch(/24/);
    }
  });
});

describe("parseLegal", () => {
  it("제목, 문단, 번호 목록, 점 목록, 표, 굵은 글과 링크를 나눈다", () => {
    const blocks = parseLegal("# 제목\n\n첫 줄\n이어진 줄 **굵게** [링크](/privacy)\n\n1. 하나\n2. 둘\n\n- 점\n\n| 가 | 나 |\n| --- | --- |\n| 1 | 2 |\n");
    expect(blocks).toEqual([
      { kind: "heading", level: 1, text: "제목" },
      {
        kind: "paragraph",
        content: [
          { kind: "text", text: "첫 줄 이어진 줄 " },
          { kind: "strong", text: "굵게" },
          { kind: "text", text: " " },
          { kind: "link", text: "링크", href: "/privacy" },
        ],
      },
      { kind: "list", ordered: true, items: [[{ kind: "text", text: "하나" }], [{ kind: "text", text: "둘" }]] },
      { kind: "list", ordered: false, items: [[{ kind: "text", text: "점" }]] },
      { kind: "table", head: [[{ kind: "text", text: "가" }], [{ kind: "text", text: "나" }]], rows: [[[{ kind: "text", text: "1" }], [{ kind: "text", text: "2" }]]] },
    ]);
  });
});

describe("이용약관의 단골과 변경", () => {
  const terms = LEGAL_SOURCES.terms;

  it("AC-1 단골 조항이 결제, 갱신, 해지, 가격, 체험, 환불을 앱 마켓 절차와 법령에 맡긴다", () => {
    for (const title of ["제8조 단골", "제9조 결제, 갱신과 해지", "제10조 무료 체험", "제11조 청약철회와 환불", "제12조 단골이 끝난 뒤"]) expect(terms.ko).toContain(`## ${title}`);
    expect(terms.ko).toContain("결제, 자동 갱신, 해지는 앱 마켓의 정책과 절차를 따릅니다.");
    expect(terms.ko).toContain("청약철회와 환불은 관련 법령과 앱 마켓의 환불 정책을 따르며");
    expect(terms.ko).toContain("평생 단골은 운영자가 서비스를 운영하는 동안 단골 기능을 쓸 수 있습니다.");
    expect(terms.ko).toContain("유료 전환의 안내와 동의는 관련 법령과 앱 마켓의 절차를 따릅니다.");
    expect(terms.ko).toContain("법령이 정한 청약철회 권리는 이 조로 제한되지 않고");
    expect(terms.ko).not.toContain("바뀌는 것(바뀌는 때, 가격, 결제 방법)에 동의한 것으로 봅니다");
    expect(terms.en).not.toContain("deemed to agree that, as shown");
    expect(terms.ja).not.toContain("同意したものとみなします。\n3. 体験中");
  });

  it("AC-2 AC-3 약관 변경과 서비스 종료에 고정된 일수가 없고, 불리하지 않은 변경은 바로 시행할 수 있다", () => {
    for (const locale of LEGAL_LOCALES) expect(terms[locale], locale).not.toMatch(/\d+\s*(일 전|days? (before|in advance)|日前)/);
    expect(terms.ko).toContain("이용자에게 불리하지 않은 변경은 실은 때부터 시행할 수 있습니다.");
    expect(terms.ko).toContain("이용자에게 불리한 변경은 시행 전에 상당한 기간을 두고");
    expect(terms.ko).toContain("서비스를 끝내려면 미리 알리고");
  });

  it("AC-4 계정과 로그인 수단은 Google과 Apple이다", () => {
    expect(terms.ko).toContain("Google이나 Apple 로그인으로");
    expect(terms.en).toContain("signing in with Google or Apple");
    expect(terms.ja).toContain("GoogleまたはAppleのログイン");
  });
});
