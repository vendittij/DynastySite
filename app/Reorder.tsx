'use client';

/** Ranked lists that slide into a new order the first time a viewer sees it.
 *  The server renders the current order (so SSR, no-JS and first visits are
 *  plain); after hydration ReorderGroup compares it with the order this browser
 *  last saw and, if it changed, swaps the old order in before first paint, then
 *  lets motion's layout animation carry each item to its new slot.
 *
 *  Usage (from a server component):
 *    <ReorderGroup storageKey="draft-2027" as="tbody">
 *      {rows.map((r) => <ReorderItem key={r.id} id={r.id} as="tr">…<Position prefix="1." pad={2} /></ReorderItem>)}
 *    </ReorderGroup> */
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useLayoutEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { motion } from 'motion/react';
import { priorOrder, readOrder, writeOrder } from '@/lib/reorder';

const SPRING = { type: 'spring', stiffness: 170, damping: 26, mass: 1 } as const;
// Each slot starts its slide a little after the one above, so a reshuffle
// cascades instead of every row moving at once (capped to keep the tail short).
const STAGGER_S = 0.035;
const STAGGER_MAX = 11;
// Long enough to read "who moved", short enough not to hold the page hostage.
const START_DELAY_MS = 350;

const groupTags = { tbody: 'tbody', ol: 'ol', ul: 'ul', div: 'div' } as const;
const itemTags = { tr: motion.tr, li: motion.li, div: motion.div } as const;

const PositionContext = createContext(0);

interface ItemProps {
  id: string;
  as?: keyof typeof itemTags;
  className?: string;
  children: ReactNode;
}

export function ReorderGroup({
  storageKey,
  as = 'tbody',
  className,
  children,
}: {
  storageKey: string;
  as?: keyof typeof groupTags;
  className?: string;
  children: ReactNode;
}) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<ItemProps>[];
  const ids = items.map((el) => el.props.id);
  const idsKey = ids.join('\u0000');
  const [shown, setShown] = useState<string[] | null>(null);
  // Motion measures layout only when this changes, so the instant pre-paint
  // swap to the old order isn't animated — only the slide that follows it.
  const [slide, setSlide] = useState(0);

  useLayoutEffect(() => {
    const current = idsKey.split('\u0000');
    const prior = priorOrder(current, readOrder(storageKey));
    if (!prior || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      writeOrder(storageKey, current);
      return;
    }
    // Before paint: show what they saw last time. The store is written only
    // once the slide starts, so a StrictMode re-run still finds the old order.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- must run pre-paint, after hydration
    setShown(prior);
    const t = window.setTimeout(() => {
      setShown(null);
      setSlide((n) => n + 1);
      writeOrder(storageKey, current);
    }, START_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [storageKey, idsKey]);

  const byId = new Map(items.map((el) => [el.props.id, el.props]));
  const order = shown ?? ids;
  const Tag = groupTags[as];
  // The motion elements are created here rather than by ReorderItem: the item
  // elements arrive as props and never change identity, so React would skip
  // re-rendering them on reorder — and motion only measures a layout change
  // when its own component re-renders.
  return (
    <Tag className={className}>
      {order.map((id, i) => {
        const item = byId.get(id)!;
        return (
          <PositionContext.Provider key={id} value={i}>
            <MotionItem {...item} dep={slide} />
          </PositionContext.Provider>
        );
      })}
    </Tag>
  );
}

function MotionItem({ id, as = 'tr', className, children, dep }: ItemProps & { dep?: number }) {
  const Comp = itemTags[as];
  const slot = useContext(PositionContext);
  return (
    <Comp
      layout="position"
      layoutDependency={dep ?? 0}
      transition={{ ...SPRING, delay: Math.min(slot, STAGGER_MAX) * STAGGER_S }}
      className={className}
      data-reorder-id={id}
    >
      {children}
    </Comp>
  );
}

/** Marker for one entry of a ReorderGroup; the group reads its props and
 *  renders it. */
export function ReorderItem(props: ItemProps) {
  return <MotionItem {...props} />;
}

/** The item's current 1-based rank, so rank/pick labels stay put while teams
 *  slide past them. */
export function Position({ prefix = '', pad = 0 }: { prefix?: string; pad?: number }) {
  const i = useContext(PositionContext);
  return (
    <>
      {prefix}
      {String(i + 1).padStart(pad, '0')}
    </>
  );
}
