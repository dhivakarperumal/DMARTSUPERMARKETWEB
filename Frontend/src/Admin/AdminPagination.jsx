import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

/**
 * Shared pagination bar matching the /admin/products/category pagination design.
 */
const AdminPagination = ({
    currentPage,
    totalPages,
    totalItems,
    itemsPerPage = 10,
    onPageChange,
    itemLabel = "items",
    className = "mt-6",
}) => {
    if (totalPages <= 1 || totalItems <= 0) return null;

    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const start = (safePage - 1) * itemsPerPage + 1;
    const end = Math.min(safePage * itemsPerPage, totalItems);

    return (
        <div className={`flex flex-wrap items-center justify-between gap-4 bg-white px-6 py-4 rounded-2xl border border-gray-100 shadow-sm ${className}`}>
            <span className="text-sm font-medium text-gray-500">
                Showing <span className="text-slate-800 font-bold">{start}</span> to{" "}
                <span className="text-slate-800 font-bold">{end}</span> of{" "}
                <span className="text-slate-800 font-bold">{totalItems}</span> {itemLabel}
            </span>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => onPageChange(Math.max(safePage - 1, 1))}
                    disabled={safePage === 1}
                    aria-label="Previous page"
                    className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                    <FiChevronLeft />
                </button>
                <span className="text-sm font-bold text-slate-800 px-4">
                    Page {safePage} of {totalPages}
                </span>
                <button
                    type="button"
                    onClick={() => onPageChange(Math.min(safePage + 1, totalPages))}
                    disabled={safePage === totalPages}
                    aria-label="Next page"
                    className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                    <FiChevronRight />
                </button>
            </div>
        </div>
    );
};

export default AdminPagination;
