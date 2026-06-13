import { useState, useMemo, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarDays, CalendarRange, ChevronDown, X } from "lucide-react";

export type DatePeriod = "all" | "today" | "yesterday" | "this_week" | "last_week" | "this_month" | "last_month" | "month_year" | "custom";

const PERIOD_LABELS: Record<DatePeriod, string> = {
  all:        "All Time",
  today:      "Today",
  yesterday:  "Yesterday",
  this_week:  "This Week",
  last_week:  "Last Week",
  this_month: "This Month",
  last_month: "Last Month",
  month_year: "Month",
  custom:     "Custom",
};

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function generateMonthYearOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    options.push({ value: val, label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` });
  }
  return options;
}

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getDateRange(
  period: DatePeriod,
  customFrom: string,
  customTo: string,
  monthYear?: string
): { from: string; to: string } | null {
  if (period === "all") return null;
  if (period === "month_year") {
    if (!monthYear) return null;
    const [y, m] = monthYear.split("-").map(Number);
    return { from: fmt(new Date(y, m - 1, 1)), to: fmt(new Date(y, m, 0)) };
  }
  if (period === "custom") {
    if (customFrom && customTo) return { from: customFrom, to: customTo };
    if (customFrom) return { from: customFrom, to: customFrom };
    return null;
  }
  const today = new Date();
  const todayStr = fmt(today);
  if (period === "today") return { from: todayStr, to: todayStr };
  if (period === "yesterday") {
    const y = new Date(today); y.setDate(today.getDate() - 1);
    const s = fmt(y); return { from: s, to: s };
  }
  if (period === "this_week") {
    const dow = today.getDay(); const off = dow === 0 ? 6 : dow - 1;
    const mon = new Date(today); mon.setDate(today.getDate() - off);
    const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    return { from: fmt(mon), to: fmt(sun) };
  }
  if (period === "last_week") {
    const dow = today.getDay(); const off = dow === 0 ? 6 : dow - 1;
    const thisMon = new Date(today); thisMon.setDate(today.getDate() - off);
    const lastMon = new Date(thisMon); lastMon.setDate(thisMon.getDate() - 7);
    const lastSun = new Date(lastMon); lastSun.setDate(lastMon.getDate() + 6);
    return { from: fmt(lastMon), to: fmt(lastSun) };
  }
  if (period === "this_month") {
    const y = today.getFullYear(), m = today.getMonth();
    return { from: fmt(new Date(y, m, 1)), to: fmt(new Date(y, m + 1, 0)) };
  }
  if (period === "last_month") {
    const y = today.getFullYear(), m = today.getMonth();
    return { from: fmt(new Date(y, m - 1, 1)), to: fmt(new Date(y, m, 0)) };
  }
  return null;
}

export function isDateInRange(dateStr: string | null | undefined, range: { from: string; to: string } | null): boolean {
  if (!range) return true;
  if (!dateStr) return false;
  const d = dateStr.slice(0, 10);
  return d >= range.from && d <= range.to;
}

export function useDateFilter() {
  const [datePeriod, setDatePeriod]       = useState<DatePeriod>("all");
  const [customFromDate, setCustomFromDate] = useState("");
  const [customToDate, setCustomToDate]   = useState("");
  const now = new Date();
  const [monthYear, setMonthYear] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const dateRange = useMemo(
    () => getDateRange(datePeriod, customFromDate, customToDate, monthYear),
    [datePeriod, customFromDate, customToDate, monthYear]
  );
  return { datePeriod, setDatePeriod, customFromDate, setCustomFromDate, customToDate, setCustomToDate, monthYear, setMonthYear, dateRange };
}

interface DateFilterBarProps {
  datePeriod:       DatePeriod;
  setDatePeriod:    (p: DatePeriod) => void;
  customFromDate:   string;
  setCustomFromDate:(v: string) => void;
  customToDate:     string;
  setCustomToDate:  (v: string) => void;
  monthYear?:       string;
  setMonthYear?:    (v: string) => void;
  dateRange:        { from: string; to: string } | null;
}

const PRIMARY: DatePeriod[] = ["all","today","yesterday","this_week","last_week","this_month","last_month"];
const SECONDARY: DatePeriod[] = ["month_year","custom"];

export function DateFilterBar({
  datePeriod, setDatePeriod,
  customFromDate, setCustomFromDate,
  customToDate,  setCustomToDate,
  monthYear,     setMonthYear,
  dateRange,
}: DateFilterBarProps) {
  const monthYearOptions = useMemo(() => generateMonthYearOptions(), []);
  const [indicatorStyle, setIndicatorStyle] = useState<React.CSSProperties>({});
  const pillsRef = useRef<HTMLDivElement>(null);
  const btnRefs  = useRef<Record<string, HTMLButtonElement | null>>({});

  /* sliding indicator */
  useEffect(() => {
    const btn = btnRefs.current[datePeriod];
    const container = pillsRef.current;
    if (!btn || !container) return;
    const br = btn.getBoundingClientRect();
    const cr = container.getBoundingClientRect();
    setIndicatorStyle({ left: br.left - cr.left, width: br.width });
  }, [datePeriod]);

  const isSpecial = SECONDARY.includes(datePeriod);

  const rangeLabel = (() => {
    if (!dateRange) return null;
    if (dateRange.from === dateRange.to) return dateRange.from;
    return `${dateRange.from} → ${dateRange.to}`;
  })();

  return (
    <div className="flex flex-col gap-2">
      {/* ── Pill bar ─────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">

        {/* Calendar icon */}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10">
          <CalendarDays className="h-4 w-4 text-indigo-500" />
        </div>

        {/* Primary pills */}
        <div
          ref={pillsRef}
          className="relative flex items-center gap-0 rounded-xl border border-border/60 bg-muted/50 p-1"
        >
          {/* Sliding active indicator */}
          <div
            className="absolute top-1 bottom-1 rounded-lg shadow-sm transition-all duration-300 ease-out pointer-events-none"
            style={{
              ...indicatorStyle,
              background: isSpecial ? undefined : "linear-gradient(135deg,#6366f1,#8b5cf6)",
              opacity: isSpecial ? 0 : 1,
            }}
          />

          {PRIMARY.map((p) => (
            <button
              key={p}
              ref={(el) => { btnRefs.current[p] = el; }}
              onClick={() => setDatePeriod(p)}
              data-testid={`button-period-${p}`}
              className={[
                "relative z-10 px-3 py-1 rounded-lg text-xs font-medium transition-colors duration-200 whitespace-nowrap select-none",
                datePeriod === p
                  ? "text-white"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="h-5 w-px bg-border/60 shrink-0" />

        {/* Month-Year button */}
        <button
          ref={(el) => { btnRefs.current["month_year"] = el; }}
          onClick={() => setDatePeriod("month_year")}
          data-testid="button-period-month_year"
          className={[
            "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all duration-200 select-none",
            datePeriod === "month_year"
              ? "border-indigo-500 bg-indigo-500 text-white shadow-sm"
              : "border-border/60 bg-muted/50 text-muted-foreground hover:border-indigo-300 hover:text-foreground hover:bg-muted",
          ].join(" ")}
        >
          <CalendarRange className="h-3.5 w-3.5" />
          Month
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>

        {/* Custom Date button */}
        <button
          ref={(el) => { btnRefs.current["custom"] = el; }}
          onClick={() => setDatePeriod("custom")}
          data-testid="button-period-custom"
          className={[
            "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all duration-200 select-none",
            datePeriod === "custom"
              ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
              : "border-border/60 bg-muted/50 text-muted-foreground hover:border-emerald-300 hover:text-foreground hover:bg-muted",
          ].join(" ")}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          Custom
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>

        {/* Active range badge */}
        {rangeLabel && (
          <div className="ml-auto flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-500/10 dark:border-indigo-500/30 px-2.5 py-1">
            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">{rangeLabel}</span>
            <button
              onClick={() => setDatePeriod("all")}
              className="rounded-full text-indigo-400 hover:text-indigo-600 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* ── Expansion rows ───────────────────────────── */}

      {/* Month-Year picker */}
      {datePeriod === "month_year" && setMonthYear && (
        <div className="flex items-center gap-2 animate-in slide-in-from-top-1 duration-200 pl-10">
          <span className="text-xs text-muted-foreground font-medium shrink-0">Select month:</span>
          <Select value={monthYear || ""} onValueChange={setMonthYear}>
            <SelectTrigger
              className="w-[200px] h-8 text-xs rounded-xl border-indigo-200 dark:border-indigo-500/30 focus:ring-indigo-500"
              data-testid="select-month-year"
            >
              <SelectValue placeholder="Pick a month" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {monthYearOptions.map(opt => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Custom date range inputs */}
      {datePeriod === "custom" && (
        <div className="flex items-center gap-2 animate-in slide-in-from-top-1 duration-200 pl-10 flex-wrap">
          <span className="text-xs text-muted-foreground font-medium shrink-0">From:</span>
          <Input
            type="date"
            value={customFromDate}
            onChange={(e) => setCustomFromDate(e.target.value)}
            className="h-8 w-36 text-xs rounded-xl border-emerald-200 dark:border-emerald-500/30 focus-visible:ring-emerald-500"
            data-testid="input-date-from"
          />
          <div className="flex items-center gap-1 text-muted-foreground">
            <div className="h-px w-3 bg-current opacity-40" />
            <span className="text-xs font-medium">to</span>
            <div className="h-px w-3 bg-current opacity-40" />
          </div>
          <Input
            type="date"
            value={customToDate}
            onChange={(e) => setCustomToDate(e.target.value)}
            className="h-8 w-36 text-xs rounded-xl border-emerald-200 dark:border-emerald-500/30 focus-visible:ring-emerald-500"
            data-testid="input-date-to"
          />
        </div>
      )}
    </div>
  );
}
