import { LicensesDocument, licensesMetadata } from "@/features/legal/LicensesDocument";

type Props = { params: Promise<{ lang: string }> };

export const generateMetadata = ({ params }: Props) => licensesMetadata(params);

export default function Page({ params }: Props) {
  return <LicensesDocument params={params} />;
}
