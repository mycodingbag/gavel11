"use client";
import { Icon } from "./Icon";

export function ThemeToggle({ light }: { light?: boolean }) {
  const toggle = () => {
    const root = document.documentElement;
    const current = root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("gx-theme", next); } catch {}
  };
  return (
    <button className={`btn btn-icon ${light ? "btn-ghost-light" : ""}`} onClick={toggle} aria-label="Switch colour theme" title="Switch colour theme">
      <Icon name="moon" size={18} />
    </button>
  );
}
