import EditorialDetail, { editorialMetadata } from "@/app/components/EditorialDetail";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return editorialMetadata("offer", (await params).slug);
}

export default async function OfferPage({ params }: Props) {
  return <EditorialDetail type="offer" slug={(await params).slug} />;
}
