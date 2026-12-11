import { type LucideIcon, MoreVertical } from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDismiss, useMenuKeys } from '../../../use-menu';

export interface MenuItem {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
}

const ITEM =
  'flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] hover:bg-kiwi-hover focus-visible:bg-kiwi-hover focus-visible:outline-none';
const WIDTH = 184;

/** The old explorer's ⋮ menu on each test (ExplorerKebabMenu.tsx). */
export function KebabMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useDismiss(pos !== null, [menu, trigger], () => setPos(null), { onEscape: false });
  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={pos !== null}
        onClick={(e) => {
          e.stopPropagation();
          if (pos) return setPos(null);
          const r = e.currentTarget.getBoundingClientRect();
          const up = window.innerHeight - r.bottom < items.length * 30 + 16;
          setPos({ top: up ? r.top - 4 : r.bottom + 4, left: Math.max(8, r.right - WIDTH), up });
        }}
        className="inline-flex size-7 items-center justify-center rounded-md text-kiwi-muted hover:bg-kiwi-hover hover:text-kiwi-text"
      >
        <MoreVertical aria-hidden="true" className="size-4" />
      </button>
      {pos &&
        createPortal(
          <Menu
            refEl={menu}
            trigger={trigger}
            pos={pos}
            label={label}
            items={items}
            onClose={() => setPos(null)}
          />,
          document.body,
        )}
    </>
  );
}

function Menu({
  refEl,
  trigger,
  pos,
  label,
  items,
  onClose,
}: {
  refEl: RefObject<HTMLDivElement | null>;
  trigger: RefObject<HTMLButtonElement | null>;
  pos: { top: number; left: number; up: boolean };
  label: string;
  items: MenuItem[];
  onClose: () => void;
}) {
  const keys = useMenuKeys({ onClose, trigger: () => trigger.current });
  return (
    <div
      ref={(el) => {
        keys.ref.current = el;
        refEl.current = el;
      }}
      role="menu"
      aria-label={label}
      onKeyDown={keys.onKeyDown}
      className="kiwi-pop-in fixed z-[120] overflow-hidden rounded-xl border border-kiwi-border bg-kiwi-surface py-1 text-kiwi-text shadow-lg"
      style={{
        width: WIDTH,
        left: pos.left,
        top: pos.up ? undefined : pos.top,
        bottom: pos.up ? Math.max(8, window.innerHeight - pos.top) : undefined,
      }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={`${ITEM} ${item.danger ? 'text-kiwi-danger' : ''}`}
            onClick={() => {
              onClose();
              item.onClick();
            }}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
