import { LegalDocument, legalMetadata } from "@/features/legal/LegalDocument";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) => legalMetadata("tokushoho", params);

export default function Page({ params }: Props) {
  return <LegalDocument doc="tokushoho" params={params} />;
}
