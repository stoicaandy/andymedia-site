import EditorialDetail, { editorialMetadata } from "@/app/components/EditorialDetail";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return editorialMetadata("news", (await params).slug);
}

export default async function NewsPage({ params }: Props) {
  return <EditorialDetail type="news" slug={(await params).slug} />;
}
