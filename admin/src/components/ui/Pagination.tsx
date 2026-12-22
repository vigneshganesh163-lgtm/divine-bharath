import { Button } from './Button';

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  itemLabel = 'records',
  onPageChange
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className="ui-pagination">
      <span className="ui-pagination-meta">
        Page <strong>{page}</strong> of <strong>{safeTotalPages}</strong> ·{' '}
        <span className="tabular-nums">{totalItems}</span> {itemLabel}
      </span>
      <div className="ui-pagination-controls">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
