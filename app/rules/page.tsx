import DocSection from '@/app/DocSection';
import { LEAGUE_DOCS } from '@/lib/docs';

export const revalidate = 3600;
export const metadata = { title: 'Rules' };

export default function Rules() {
  return <DocSection doc={LEAGUE_DOCS.find((d) => d.key === 'rules')!} />;
}
