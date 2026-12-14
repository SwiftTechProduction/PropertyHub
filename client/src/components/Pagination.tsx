import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';

const Pagination = ({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (page: number) => void }) => {
    if (pageCount <= 1) return null;
    const pages = Array.from(new Set([1, page - 1, page, page + 1, pageCount]))
        .filter((value) => value >= 1 && value <= pageCount)
        .sort((first, second) => first - second);

    return <nav className="catalog-pagination pagination-compact" aria-label="Halaman hasil">
        <button type="button" aria-label="Halaman sebelumnya" title="Sebelumnya" disabled={page <= 1} onClick={() => onChange(page - 1)}><FaChevronLeft /></button>
        {pages.map((value, index) => <span className="pagination-item" key={value}>
            {index > 0 && value - pages[index - 1] > 1 && <span className="pagination-gap">...</span>}
            <button type="button" aria-label={`Halaman ${value}`} aria-current={value === page ? 'page' : undefined} onClick={() => onChange(value)}>{value}</button>
        </span>)}
        <button type="button" aria-label="Halaman berikutnya" title="Berikutnya" disabled={page >= pageCount} onClick={() => onChange(page + 1)}><FaChevronRight /></button>
    </nav>;
};

export default Pagination;