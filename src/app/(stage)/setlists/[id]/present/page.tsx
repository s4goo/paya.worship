import { SetlistStage } from "../stage";

export const metadata = { title: "합주" };

export default function PresentPage({ params }: { params: Promise<{ id: string }> }) {
  return <SetlistStage params={params} mode="performance" />;
}
