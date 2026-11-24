import { messages } from "@nobinobi/i18n";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

/** 테스트에서 실제 한국어 문구로 그린다 */
export const renderWithIntl = (ui: ReactNode) =>
  render(
    <NextIntlClientProvider locale="ko" messages={messages.ko} timeZone="Asia/Seoul">
      {ui}
    </NextIntlClientProvider>,
  );
