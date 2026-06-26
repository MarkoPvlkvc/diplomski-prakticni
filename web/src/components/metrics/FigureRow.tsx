import type { ReactNode } from "react";

interface Props {
  cols?: 1 | 3;
  children: ReactNode;
}

export function FigureRow({ cols = 3, children }: Props) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: cols === 1 ? "1fr" : "repeat(3, 1fr)",
        gap: 14,
      }}
    >
      {children}
    </div>
  );
}
