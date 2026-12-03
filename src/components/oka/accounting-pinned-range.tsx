import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Keep the full filter row in place and repeat it inside the shared bar only after scrolling. */
export function AccountingPinnedRange({ children }: { children: ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    const target = document.getElementById("oa-sticky-extra");
    const row = rowRef.current;
    if (!row || !target) return;
    setSlot(target);
    const check = () => {
      // Compare with the section tabs themselves, not the extra row's height,
      // so showing a compact row cannot change its own visibility threshold.
      const tabs = target.parentElement;
      const firstTab = tabs?.querySelector<HTMLElement>("[role=tab]");
      const boundary = firstTab?.getBoundingClientRect().bottom ?? 0;
      setPinned(row.getBoundingClientRect().bottom < boundary);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    const observer = new ResizeObserver(check);
    observer.observe(row);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  const returnToContent = () => {
    const anchor = document.querySelector<HTMLElement>("[data-tabs-anchor]");
    if (!anchor) return;
    const offset = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--oa-tabs-top")) || 0;
    window.scrollTo({ top: anchor.getBoundingClientRect().top + window.scrollY - offset });
  };

  return (
    <>
      <div ref={rowRef}>{children}</div>
      {pinned && slot && createPortal(
        <div
          className="mt-2 min-w-0 [&_button]:h-7 [&_button]:border-transparent [&_button]:px-3 [&_button]:py-0 [&_button]:text-xs"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("button")) returnToContent();
          }}
        >
          {children}
        </div>,
        slot,
      )}
    </>
  );
}