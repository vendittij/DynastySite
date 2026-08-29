import { ANCHOR_LEAGUE_ID } from '@/lib/data';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6">
        <span>Smalbany Dynasty · Est. 2022</span>
        <span>12-Team Superflex Dynasty</span>
        <a
          href={`https://sleeper.com/leagues/${ANCHOR_LEAGUE_ID}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-gold-400"
        >
          Sleeper League →
        </a>
      </div>
    </footer>
  );
}
