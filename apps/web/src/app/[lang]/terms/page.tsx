import { LegalDocument, legalMetadata } from "@/features/legal/LegalDocument";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) => legalMetadata("terms", params);

export default function Page({ params }: Props) {
  return <LegalDocument doc="terms" params={params} />;
}
