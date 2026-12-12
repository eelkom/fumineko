import { messages } from "@fumineko/i18n";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

/** 테스트에서 실제 문구로 그린다. 기본은 한국어 */
export const renderWithIntl = (ui: ReactNode, locale: keyof typeof messages = "ko") =>
  render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Seoul">
      {ui}
    </NextIntlClientProvider>,
  );
