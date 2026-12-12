const pad = (value) => String(value).padStart(2, "0");

const toDateKey = (date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const parseDateKey = (value) => {
    if (!value) return null;

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : toDateKey(value);
    }

    const valueString = String(value).trim();
    const dateOnly = valueString.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) {
        const [, year, month, day] = dateOnly;
        const parsedDate = new Date(Number(year), Number(month) - 1, Number(day));
        if (
            parsedDate.getFullYear() === Number(year) &&
            parsedDate.getMonth() === Number(month) - 1 &&
            parsedDate.getDate() === Number(day)
        ) {
            return valueString;
        }
        return null;
    }

    const date = new Date(valueString);
    return Number.isNaN(date.getTime()) ? null : toDateKey(date);
};

const addDays = (date, amount) => {
    const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    result.setDate(result.getDate() + amount);
    return result;
};

const weekStart = (date) => addDays(date, -((date.getDay() + 6) % 7));

const dateKeyFromInput = (value) => {
    if (!value) return null;
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;

    const [, year, month, day] = match;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return date.getFullYear() === Number(year) &&
        date.getMonth() === Number(month) - 1 &&
        date.getDate() === Number(day)
        ? value
        : null;
};

export const getDateRangeBounds = (range, customStart = "", customEnd = "", now = new Date()) => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let start;
    let end;

    switch (range) {
        case "today":
            start = end = today;
            break;
        case "yesterday":
            start = end = addDays(today, -1);
            break;
        case "tomorrow":
            start = end = addDays(today, 1);
            break;
        case "last7Days":
            start = addDays(today, -6);
            end = today;
            break;
        case "last15Days":
            start = addDays(today, -14);
            end = today;
            break;
        case "last30Days":
            start = addDays(today, -29);
            end = today;
            break;
        case "last60Days":
            start = addDays(today, -59);
            end = today;
            break;
        case "last90Days":
            start = addDays(today, -89);
            end = today;
            break;
        case "thisWeek":
            start = weekStart(today);
            end = addDays(start, 6);
            break;
        case "lastWeek":
            end = addDays(weekStart(today), -1);
            start = addDays(end, -6);
            break;
        case "thisMonth":
            start = new Date(today.getFullYear(), today.getMonth(), 1);
            end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
            break;
        case "lastMonth":
            start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
            end = new Date(today.getFullYear(), today.getMonth(), 0);
            break;
        case "thisQuarter": {
            const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3;
            start = new Date(today.getFullYear(), quarterStartMonth, 1);
            end = new Date(today.getFullYear(), quarterStartMonth + 3, 0);
            break;
        }
        case "lastQuarter": {
            const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3 - 3;
            start = new Date(today.getFullYear(), quarterStartMonth, 1);
            end = new Date(today.getFullYear(), quarterStartMonth + 3, 0);
            break;
        }
        case "thisYear":
            start = new Date(today.getFullYear(), 0, 1);
            end = new Date(today.getFullYear(), 11, 31);
            break;
        case "lastYear":
            start = new Date(today.getFullYear() - 1, 0, 1);
            end = new Date(today.getFullYear() - 1, 11, 31);
            break;
        case "custom":
            return {
                start: dateKeyFromInput(customStart),
                end: dateKeyFromInput(customEnd)
            };
        default:
            return { start: null, end: null };
    }

    return { start: toDateKey(start), end: toDateKey(end) };
};

export const isDateWithinRange = (value, bounds) => {
    if (!bounds || (!bounds.start && !bounds.end)) return true;

    const dateKey = parseDateKey(value);
    if (!dateKey) return false;
    if (bounds.start && dateKey < bounds.start) return false;
    if (bounds.end && dateKey > bounds.end) return false;
    return true;
};
