"use client";

import React, { useEffect, useState } from "react";
import { DEFAULT_ROWS_PER_PAGE } from "../lib/tableStyles";

type MobileCardListProps<T> = {
  items: T[];
  getKey: (item: T, index: number) => string | number;
  renderCard: (item: T, index: number) => React.ReactNode;
  emptyMessage?: string;
  perPage?: number;
  resetKey?: string | number | boolean;
};

export default function MobileCardList<T>({
  items,
  getKey,
  renderCard,
  emptyMessage = "No hay registros para mostrar.",
  perPage = DEFAULT_ROWS_PER_PAGE,
  resetKey,
}: MobileCardListProps<T>) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, totalItems);
  const visibleItems = items.slice(startIndex, endIndex);

  if (totalItems === 0) {
    return (
      <div className="md:hidden py-10 px-4 text-center text-sm text-gray-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="md:hidden bg-slate-50/70">
      <div className="p-3 space-y-3">
        {visibleItems.map((item, idx) => (
          <React.Fragment key={getKey(item, startIndex + idx)}>
            {renderCard(item, startIndex + idx)}
          </React.Fragment>
        ))}
      </div>

      {/* Compact thumb-friendly pagination bar */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 bg-white border-t border-gray-200/80 text-xs text-gray-600">
        <span className="font-medium">
          {startIndex + 1}–{endIndex} de {totalItems}
        </span>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(Math.max(1, safePage - 1))}
              aria-label="Página anterior"
              className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50 active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              ‹ Ant.
            </button>
            <span className="px-2 font-semibold text-gray-800">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(Math.min(totalPages, safePage + 1))}
              aria-label="Página siguiente"
              className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50 active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Sig. ›
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
