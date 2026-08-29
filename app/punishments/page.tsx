import DocSection from '@/app/DocSection';
import { LEAGUE_DOCS } from '@/lib/docs';

export const revalidate = 3600;
export const metadata = { title: 'Punishments' };

export default function Punishments() {
  return <DocSection doc={LEAGUE_DOCS.find((d) => d.key === 'punishments')!} />;
}
