import { messages } from "@fumineko/i18n";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { dialogStyles } from "./Dialog";
import { Sheet } from "./Sheet";

const ko = messages.ko;
const ja = messages.ja;

/** 시트 아래 고정 버튼. 저장 중이면 막히고 문구가 바뀐다 */
const save = (label: string, busy = false) => (
  <button type="button" className={dialogStyles.primary} disabled={busy}>
    {label}
  </button>
);

/** 화면 아래에 붙는 종이 시트의 대표 상태. 문구는 실제 봉투 고치기 시트에서 가져온다 */
const meta = {
  title: "공용/Sheet",
  component: Sheet,
  args: {
    title: ko.today.editTitle,
    subtitle: "12월 3일",
    closeLabel: ko.app.close,
    onClose: () => {},
    children: <p>{ko.app.browserOnly}</p>,
    footer: save(ko.today.save),
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Sheet>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** 일본어 긴 문구를 320 폭에서. 제목 줄과 본문이 줄을 바꿔도 X와 겹치지 않아야 한다 */
export const LongTextNarrow: Story = {
  args: {
    title: ja.today.editTitle,
    subtitle: "12月3日",
    closeLabel: ja.app.close,
    children: (
      <>
        <p>{ja.app.browserOnly}</p>
        <p>{ja.account.otherAccount.lead}</p>
      </>
    ),
    footer: save(ja.today.save),
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** 저장하는 중(버튼이 막힘), 그리고 저장하지 못해 입력을 두고 알리는 때 */
export const Saving: Story = { args: { footer: save(ko.today.saving, true) } };
export const SaveFailed: Story = {
  args: {
    children: (
      <p className={dialogStyles.error} role="alert">
        {ko.today.saveFailed}
      </p>
    ),
  },
};
