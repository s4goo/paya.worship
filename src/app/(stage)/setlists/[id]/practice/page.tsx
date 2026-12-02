import { SetlistStage } from "../stage";

export const metadata = { title: "연습" };

export default function PracticePage({ params }: { params: Promise<{ id: string }> }) {
  return <SetlistStage params={params} mode="practice" />;
}
