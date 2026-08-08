import type { ReactNode } from "react";

type SidebarProps = {
  heading?: string;
  children?: ReactNode;
  slot?: ReactNode;
  className?: string;
};

export default function Sidebar({ heading, children, slot, className }: SidebarProps) {
  return (
    <aside className={className} aria-label={heading ?? "Sidebar"}>
      {heading ? <h2>{heading}</h2> : null}

      <div>{children}</div>

      {slot ? <div>{slot}</div> : null}
    </aside>
  );
}
