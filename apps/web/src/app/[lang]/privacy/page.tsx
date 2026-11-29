import { LegalDocument, legalMetadata } from "@/features/legal/LegalDocument";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) => legalMetadata("privacy", params);

export default function Page({ params }: Props) {
  return <LegalDocument doc="privacy" params={params} />;
}
