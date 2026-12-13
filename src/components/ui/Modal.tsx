"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

/** Accessible dialog: bottom sheet on phones, centred card on larger screens. */
export function Modal({ title, onClose, children, wide }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep the latest onClose without re-running the mount effect. Callers pass inline
  // functions, so depending on onClose would refocus the first field on every re-render.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("input, select, textarea, [data-autofocus]");
    (first ?? ref.current?.querySelector<HTMLElement>("button"))?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6" style={{ background: "rgba(6,14,30,.55)" }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="modal-title"
        className={`w-full ${wide ? "max-w-[860px]" : "max-w-[640px]"} max-h-[92vh] overflow-auto rounded-t-[18px] sm:rounded-[18px]`}
        style={{ background: "var(--surface)", color: "var(--ink)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="sticky top-0 z-10 flex items-center gap-3 px-5 py-4" style={{ background: "var(--surface)", borderBottom: "1px solid var(--line)" }}>
          <h2 id="modal-title" className="panel-title flex-1 flex items-center gap-2">{title}</h2>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
