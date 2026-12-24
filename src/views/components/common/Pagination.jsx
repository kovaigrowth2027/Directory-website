import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Builds a bounded sequence of page numbers and ellipsis markers so
 * pagination stays crisp whether there are 3 pages or 5,000 pages.
 */
function buildPageTokens(currentPage, totalPages, siblingCount = 1) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const tokens = [1];
  const leftSibling = Math.max(2, currentPage - siblingCount);
  const rightSibling = Math.min(totalPages - 1, currentPage + siblingCount);

  if (leftSibling > 2) {
    tokens.push('ellipsis-left');
  } else {
    for (let i = 2; i < leftSibling; i += 1) {
      tokens.push(i);
    }
  }

  for (let i = leftSibling; i <= rightSibling; i += 1) {
    tokens.push(i);
  }

  if (rightSibling < totalPages - 1) {
    tokens.push('ellipsis-right');
  } else {
    for (let i = rightSibling + 1; i < totalPages; i += 1) {
      tokens.push(i);
    }
  }

  tokens.push(totalPages);
  return tokens;
}

export function Pagination({
  page = 1,
  totalPages = 1,
  totalCount = null,
  pageSize = null,
  itemLabel = 'results',
  onPageChange,
  onPageSizeChange = null,
  pageSizeOptions = [6, 12, 24, 48],
  compact = false
}) {
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safeTotalPages);
  const hasCount = typeof totalCount === 'number' && !Number.isNaN(totalCount);

  if (safeTotalPages <= 1 && !hasCount && !onPageSizeChange) {
    return null;
  }

  if (safeTotalPages <= 1 && hasCount && totalCount === 0 && !onPageSizeChange) {
    return null;
  }

  const tokens = buildPageTokens(safePage, safeTotalPages, compact ? 0 : 1);
  const safeSize = Number(pageSize) || 0;
  const startItem =
    hasCount && totalCount > 0 && safeSize > 0
      ? (safePage - 1) * safeSize + 1
      : null;
  const endItem =
    startItem !== null
      ? Math.min(totalCount, safePage * safeSize)
      : null;

  return (
    <nav className="pagination-bar" aria-label="Pagination">
      <div className="pagination-meta">
        {hasCount ? (
          startItem !== null ? (
            <span>
              Showing <strong>{startItem}</strong>–<strong>{endItem}</strong> of{' '}
              <strong>{totalCount.toLocaleString()}</strong> {itemLabel} (Page{' '}
              <strong>{safePage}</strong> of <strong>{safeTotalPages}</strong>)
            </span>
          ) : (
            <span>
              Page <strong>{safePage}</strong> of <strong>{safeTotalPages}</strong> (
              <strong>{totalCount.toLocaleString()}</strong> {itemLabel})
            </span>
          )
        ) : (
          <span>
            Page <strong>{safePage}</strong> of <strong>{safeTotalPages}</strong>
          </span>
        )}
      </div>

      <div className="pagination-actions">
        {typeof onPageSizeChange === 'function' && safeSize > 0 && (
          <label className="pagination-size-label">
            <span>Show</span>
            <select
              className="form-control pagination-size-select"
              value={safeSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label={`Items per page (${itemLabel})`}
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}

        {safeTotalPages > 1 && (
          <div className="pagination-buttons" role="group" aria-label="Page navigation">
            <button
              type="button"
              className="btn btn-outline btn-sm pagination-nav-btn"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={15} aria-hidden="true" />
              <span>Prev</span>
            </button>

            {tokens.map((token) =>
              typeof token === 'string' ? (
                <span key={token} className="pagination-ellipsis" aria-hidden="true">
                  ...
                </span>
              ) : (
                <button
                  key={token}
                  type="button"
                  className={`btn btn-sm pagination-num-btn ${token === safePage ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    if (token !== safePage) onPageChange(token);
                  }}
                  aria-label={`Page ${token}`}
                  aria-current={token === safePage ? 'page' : undefined}
                >
                  {token}
                </button>
              )
            )}

            <button
              type="button"
              className="btn btn-outline btn-sm pagination-nav-btn"
              disabled={safePage >= safeTotalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
