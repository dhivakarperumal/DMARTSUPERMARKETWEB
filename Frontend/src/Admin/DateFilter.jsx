const DATE_RANGE_OPTIONS = [
    ["all", "All"],
    ["today", "Today"],
    ["yesterday", "Yesterday"],
    ["tomorrow", "Tomorrow"],
    ["last7Days", "Last 7 Days"],
    ["last15Days", "Last 15 Days"],
    ["last30Days", "Last 30 Days"],
    ["last60Days", "Last 60 Days"],
    ["last90Days", "Last 90 Days"],
    ["thisWeek", "This Week"],
    ["lastWeek", "Last Week"],
    ["thisMonth", "This Month"],
    ["lastMonth", "Last Month"],
    ["thisQuarter", "This Quarter"],
    ["lastQuarter", "Last Quarter"],
    ["thisYear", "This Year"],
    ["lastYear", "Last Year"],
    ["custom", "Custom Date Range"]
];

const DateFilter = ({
    value = "all",
    onChange,
    startDate = "",
    endDate = "",
    onStartDateChange,
    onEndDateChange,
    className = "",
    size = "large"
}) => {
    const heightClass = size === "large" ? "h-14" : "h-11";
    const selectWidthClass = size === "large" ? "min-w-56" : "min-w-40";

    return (
        <div className={`flex flex-wrap items-center gap-2 ${className}`}>
            <select
                value={value}
                onChange={(event) => onChange(event.target.value)}
                aria-label="Filter by date range"
                className={`${heightClass} ${selectWidthClass} rounded-xl border border-gray-100 bg-gray-50 px-3 text-sm font-semibold text-slate-600 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50`}
            >
                {DATE_RANGE_OPTIONS.map(([option, label]) => (
                    <option key={option} value={option}>{label}</option>
                ))}
            </select>

            {value === "custom" && (
                <>
                    <input
                        type="date"
                        value={startDate}
                        onChange={(event) => onStartDateChange(event.target.value)}
                        aria-label="Start date"
                        title="Start date"
                        className={`${heightClass} w-40 rounded-xl border border-gray-100 bg-gray-50 px-3 text-sm text-slate-600 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50`}
                    />
                    <input
                        type="date"
                        value={endDate}
                        onChange={(event) => onEndDateChange(event.target.value)}
                        aria-label="End date"
                        title="End date"
                        className={`${heightClass} w-40 rounded-xl border border-gray-100 bg-gray-50 px-3 text-sm text-slate-600 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50`}
                    />
                </>
            )}
        </div>
    );
};

export default DateFilter;
