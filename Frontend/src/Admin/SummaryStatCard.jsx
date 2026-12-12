import { FiTrendingUp } from "react-icons/fi";

const DEFAULT_BARS = [42, 58, 38, 72, 54, 80, 92];

const SummaryStatCard = ({
    label,
    value,
    icon,
    gradient,
    shadow,
    badge,
    bars = DEFAULT_BARS,
    darkText = false,
    onClick,
    active = false
}) => {
    const Card = onClick ? "button" : "div";
    const interactiveProps = onClick
        ? { type: "button", onClick, "aria-pressed": active }
        : {};
    const textColor = darkText ? "text-slate-900" : "text-white";
    const circleColor = darkText ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.2)";
    const barColor = darkText ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.6)";

    return (
        <Card
            {...interactiveProps}
            className={`relative flex min-h-[220px] w-full flex-col overflow-hidden rounded-[20px] p-5 text-left transition-transform duration-300 hover:-translate-y-1 ${textColor} ${active ? "outline outline-2 outline-offset-2 outline-emerald-500" : ""} ${onClick ? "cursor-pointer" : ""}`}
            style={{ background: gradient, boxShadow: shadow }}
        >
            <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-7 -top-8 h-[120px] w-[120px] rounded-full"
                style={{ background: circleColor }}
            />
            <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-3 -left-3 h-[60px] w-[60px] rounded-full"
                style={{ background: circleColor }}
            />
            <div className="relative z-10 flex flex-1 flex-col">
                <div className="mb-1 flex items-start justify-between gap-3">
                    <p className={`pt-1 text-sm font-bold uppercase tracking-wide ${darkText ? "text-slate-900/80" : "text-white/85"}`}>
                        {label}
                    </p>
                    <span
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border backdrop-blur-sm"
                        style={{
                            background: darkText ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.22)",
                            borderColor: darkText ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.35)"
                        }}
                    >
                        {icon}
                    </span>
                </div>
                <p className="mt-1 text-4xl font-black leading-tight tabular-nums">{value}</p>
                <div aria-hidden="true" className="mt-auto flex h-7 items-end gap-1.5 pt-2">
                    {bars.map((height, index) => (
                        <span
                            key={index}
                            className="flex-1 rounded-t-sm"
                            style={{ height: `${height}%`, background: barColor }}
                        />
                    ))}
                </div>
                <span
                    className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold backdrop-blur-sm ${darkText ? "border-black/15 bg-black/10 text-slate-900/80" : "border-white/30 bg-white/20 text-white"}`}
                >
                    <FiTrendingUp className="h-3 w-3 shrink-0" />
                    {badge}
                </span>
            </div>
        </Card>
    );
};

export default SummaryStatCard;
