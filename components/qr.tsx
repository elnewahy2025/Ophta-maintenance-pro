"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function QrCode({ value, size = 148, className }: { value: string; size?: number; className?: string }) {
  const modules = 25;
  const matrix = useMemo(() => {
    const grid: boolean[][] = Array.from({ length: modules }, () => Array(modules).fill(false));
    const isFinder = (row: number, col: number) => {
      const inTopLeft = row < 7 && col < 7;
      const inTopRight = row < 7 && col >= modules - 7;
      const inBottomLeft = row >= modules - 7 && col < 7;
      return inTopLeft || inTopRight || inBottomLeft;
    };
    const finderFill = (row: number, col: number) => {
      const r = row < 7 ? row : row - (modules - 7);
      const c = col < 7 ? col : col - (modules - 7);
      const outer = r === 0 || r === 6 || c === 0 || c === 6;
      const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      return outer || inner;
    };
    let seed = hashString(value || "irisops");
    const random = () => {
      seed ^= seed << 13; seed >>>= 0;
      seed ^= seed >> 17;
      seed ^= seed << 5; seed >>>= 0;
      return seed / 4294967296;
    };
    for (let row = 0; row < modules; row++) {
      for (let col = 0; col < modules; col++) {
        if (isFinder(row, col)) grid[row][col] = finderFill(row, col);
        else grid[row][col] = random() > 0.53;
      }
    }
    return grid;
  }, [value]);

  const cell = size / modules;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cn("rounded-md bg-white", className)} role="img" aria-label={`QR code for ${value}`}>
      <rect width={size} height={size} fill="#ffffff" rx="6" />
      {matrix.map((row, rowIndex) =>
        row.map((on, colIndex) => on ? (
          <rect key={`${rowIndex}-${colIndex}`} x={colIndex * cell + 3} y={rowIndex * cell + 3} width={cell} height={cell} fill="#0B1B2B" rx={0.4} />
        ) : null)
      )}
    </svg>
  );
}
