import { messages } from "@fumineko/i18n";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Dialog, dialogStyles } from "./Dialog";

const ko = messages.ko.account.otherAccount;
const ja = messages.ja.account.otherAccount;

/** 확인 창의 대표 상태. 문구와 버튼 순서는 실제 계정 창(이 기기에만 있는 기록)과 같다 */
function Choices({ replace, signOut, busy = false }: { replace: string; signOut: string; busy?: boolean }) {
  return (
    <>
      <button type="button" className={dialogStyles.secondary} disabled={busy}>
        {replace}
      </button>
      <button type="button" className={dialogStyles.primary} disabled={busy}>
        {signOut}
      </button>
    </>
  );
}

const meta = {
  title: "공용/Dialog",
  component: Dialog,
  args: { title: ko.title, lead: ko.lead, children: <Choices replace={ko.replace} signOut={ko.signOut} /> },
} satisfies Meta<typeof Dialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** 일본어 긴 문구를 320 폭에서. 제목과 버튼이 줄을 바꿔도 창 안에 있어야 한다 */
export const LongTextNarrow: Story = {
  args: { title: ja.title, lead: ja.lead, children: <Choices replace={ja.replace} signOut={ja.signOut} /> },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** 고르는 중(버튼이 막힘)에 실패해 오류 한 줄이 보이는 때 */
export const BusyWithError: Story = {
  args: { error: messages.ko.account.failedAction, children: <Choices replace={ko.replace} signOut={ko.signOut} busy /> },
};
