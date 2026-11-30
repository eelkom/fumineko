import { LegalDocument, legalMetadata } from "@/features/legal/LegalDocument";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) => legalMetadata("account-delete", params);

/** 앱 스토어에 내는 계정 삭제 주소 */
export default function Page({ params }: Props) {
  return <LegalDocument doc="account-delete" params={params} />;
}
