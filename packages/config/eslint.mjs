// 깨지면 큰 사고가 나는 경계만 막는다. 취향이나 스타일 규칙은 더하지 않는다.
const restricted = (extra = []) => ({
  patterns: [
    ...extra,
    { group: ["**/apps/*", "@nobinobi/web", "@nobinobi/mobile", "@nobinobi/server"], message: "앱끼리, 패키지에서 앱을 가져오지 않는다." },
    { group: ["@nobinobi/*/src/*", "@nobinobi/*/generated/*"], message: "패키지는 진입점으로만 가져온다." },
  ],
});

const supabase = { group: ["@supabase/*"], message: "Supabase SDK는 src/platform/supabase/ 안에서만 쓴다. AuthService·SyncRepository로 묻는다." };
const billing = { group: ["react-native-purchases*"], message: "결제 SDK는 src/billing/ 안에서만 쓴다. BillingService로 묻는다." };

const dateKeyFromIso = {
  selector: "CallExpression[callee.property.name='slice'][callee.object.callee.property.name='toISOString']",
  message: "UTC 날짜를 잘라 쓰지 않는다. 날짜 판정은 @nobinobi/domain의 toLocalDate를 쓴다.",
};

/** @type {import("eslint").Linter.Config[]} */
export const boundaries = [
  {
    rules: {
      "no-restricted-imports": ["error", restricted([supabase, billing])],
      "no-restricted-syntax": ["error", dateKeyFromIso],
    },
  },
  { files: ["src/platform/supabase/**"], rules: { "no-restricted-imports": ["error", restricted([billing])] } },
  { files: ["src/billing/**"], rules: { "no-restricted-imports": ["error", restricted([supabase])] } },
];
