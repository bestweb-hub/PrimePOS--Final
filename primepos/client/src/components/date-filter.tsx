import { useState, useMemo, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarDays, CalendarRange, ChevronRight, X, Check } from "lucide-react";

export type DatePeriod =
  | "all" | "today" | "yesterday"
  | "this_week" | "last_week"
  | "this_month" | "last_month"
  | "month_year" | "custom";

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

function generateMonthYearOptions(): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`,
    });
  }
  return out;
}

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getDateRange(
  period: DatePeriod,
  customFrom: string,
  customTo: string,
  monthYear?: string,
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

export function isDateInRange(
  dateStr: string | null | undefined,
  range: { from: string; to: string } | null,
): boolean {
  if (!range) return true;
  if (!dateStr) return false;
  const d = dateStr.slice(0, 10);
  return d >= range.from && d <= range.to;
}

export function useDateFilter() {
  const [datePeriod, setDatePeriod]         = useState<DatePeriod>("all");
  const [customFromDate, setCustomFromDate] = useState("");
  const [customToDate, setCustomToDate]     = useState("");
  const now = new Date();
  const [monthYear, setMonthYear] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
  );
  const dateRange = useMemo(
    () => getDateRange(datePeriod, customFromDate, customToDate, monthYear),
    [datePeriod, customFromDate, customToDate, monthYear],
  );
  return {
    datePeriod, setDatePeriod,
    customFromDate, setCustomFromDate,
    customToDate, setCustomToDate,
    monthYear, setMonthYear,
    dateRange,
  };
}

/* ─── props ────────────────────────────────────── */
interface DateFilterBarProps {
  datePeriod:        DatePeriod;
  setDatePeriod:     (p: DatePeriod) => void;
  customFromDate:    string;
  setCustomFromDate: (v: string) => void;
  customToDate:      string;
  setCustomToDate:   (v: string) => void;
  monthYear?:        string;
  setMonthYear?:     (v: string) => void;
  dateRange:         { from: string; to: string } | null;
}

/* ─── pill config ───────────────────────────────── */
type PillDef = { id: DatePeriod; label: string; short?: string };
const QUICK: PillDef[] = [
  { id: "all",        label: "All Time",   short: "All"   },
  { id: "today",      label: "Today"                      },
  { id: "yesterday",  label: "Yesterday",  short: "Yest." },
  { id: "this_week",  label: "This Week",  short: "Week"  },
  { id: "last_week",  label: "Last Week",  short: "LWeek" },
  { id: "this_month", label: "This Month", short: "Month" },
  { id: "last_month", label: "Last Month", short: "LMon." },
];

/* ─── component ─────────────────────────────────── */
export function DateFilterBar({
  datePeriod, setDatePeriod,
  customFromDate, setCustomFromDate,
  customToDate,  setCustomToDate,
  monthYear,     setMonthYear,
  dateRange,
}: DateFilterBarProps) {
  const monthYearOptions = useMemo(() => generateMonthYearOptions(), []);

  /* sliding indicator */
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs  = useRef<Record<string, HTMLButtonElement | null>>({});
  const [ind, setInd] = useState<{ left: number; width: number } | null>(null);

  const isQuick = QUICK.some(p => p.id === datePeriod);

  useEffect(() => {
    if (!isQuick) { setInd(null); return; }
    const btn = btnRefs.current[datePeriod];
    const track = trackRef.current;
    if (!btn || !track) return;
    const br = btn.getBoundingClientRect();
    const tr = track.getBoundingClientRect();
    setInd({ left: br.left - tr.left, width: br.width });
  }, [datePeriod, isQuick]);

  const rangeLabel = dateRange
    ? dateRange.from === dateRange.to
      ? dateRange.from
      : `${dateRange.from} → ${dateRange.to}`
    : null;

  return (
    <div
      className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden"
    >
      {/* ── top bar ─────────────────────────────── */}
      <div className="flex items-center gap-2 px-4 py-3 flex-wrap">

        {/* icon */}
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
          style={{ background: "linear-gradient(135deg,#6366f122,#8b5cf633)" }}>
          <CalendarDays className="h-4 w-4 text-indigo-500" />
        </div>

        {/* quick-select pill track */}
        <div
          ref={trackRef}
          className="relative flex items-center rounded-xl bg-muted/60 p-1 gap-0 flex-shrink-0"
        >
          {/* sliding highlight */}
          {ind && isQuick && (
            <span
              className="absolute top-1 bottom-1 rounded-lg shadow-sm pointer-events-none transition-all duration-250 ease-out"
              style={{
                left: ind.left,
                width: ind.width,
                background: "linear-gradient(135deg,#6366f1,#8b5cf6)",
              }}
            />
          )}
          {QUICK.map(p => (
            <button
              key={p.id}
              ref={el => { btnRefs.current[p.id] = el; }}
              onClick={() => setDatePeriod(p.id)}
              data-testid={`button-period-${p.id}`}
              className={[
                "relative z-10 px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap select-none transition-colors duration-150",
                datePeriod === p.id
                  ? "text-white"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <span className="hidden sm:inline">{p.label}</span>
              <span className="inline sm:hidden">{p.short ?? p.label}</span>
            </button>
          ))}
        </div>

        {/* divider */}
        <div className="h-5 w-px bg-border/50 shrink-0 hidden sm:block" />

        {/* Month button */}
        <button
          ref={el => { btnRefs.current["month_year"] = el; }}
          onClick={() => setDatePeriod("month_year")}
          data-testid="button-period-month_year"
          className={[
            "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition-all duration-200 select-none",
            datePeriod === "month_year"
              ? "border-indigo-500 bg-indigo-500 text-white shadow-sm"
              : "border-border/60 bg-muted/40 text-muted-foreground hover:border-indigo-300 hover:text-foreground",
          ].join(" ")}
        >
          <CalendarRange className="h-3.5 w-3.5" />
          Month
          <ChevronRight className={`h-3 w-3 transition-transform duration-200 ${datePeriod === "month_year" ? "rotate-90" : ""}`} />
        </button>

        {/* Custom button */}
        <button
          ref={el => { btnRefs.current["custom"] = el; }}
          onClick={() => setDatePeriod("custom")}
          data-testid="button-period-custom"
          className={[
            "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold border transition-all duration-200 select-none",
            datePeriod === "custom"
              ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
              : "border-border/60 bg-muted/40 text-muted-foreground hover:border-emerald-300 hover:text-foreground",
          ].join(" ")}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          Custom Range
          <ChevronRight className={`h-3 w-3 transition-transform duration-200 ${datePeriod === "custom" ? "rotate-90" : ""}`} />
        </button>

        {/* active range badge */}
        {rangeLabel && (
          <div className="ml-auto flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 px-2.5 py-1 shrink-0">
            <Check className="h-3 w-3 text-indigo-500 shrink-0" />
            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">{rangeLabel}</span>
            <button
              onClick={() => setDatePeriod("all")}
              className="rounded-full text-indigo-400 hover:text-indigo-600 transition-colors ml-0.5"
              title="Clear filter"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* ── expansion panel ──────────────────────── */}
      {(datePeriod === "month_year" || datePeriod === "custom") && (
        <div
          className="border-t border-border/40 px-4 py-3"
          style={{ background: "linear-gradient(135deg,hsl(var(--muted)/0.4),hsl(var(--muted)/0.2))" }}
        >
          {datePeriod === "month_year" && setMonthYear && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                <span className="text-xs font-semibold text-muted-foreground">Select Month</span>
              </div>
              <Select value={monthYear || ""} onValueChange={setMonthYear}>
                <SelectTrigger
                  className="h-8 w-52 text-xs rounded-xl border-indigo-200 dark:border-indigo-500/30 bg-card focus:ring-indigo-500"
                  data-testid="select-month-year"
                >
                  <SelectValue placeholder="Pick a month…" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {monthYearOptions.map(opt => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs rounded-lg">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {datePeriod === "custom" && (
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-muted-foreground">Date Range</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-muted-foreground font-medium pl-0.5">From</span>
                  <Input
                    type="date"
                    value={customFromDate}
                    onChange={e => setCustomFromDate(e.target.value)}
                    className="h-8 w-40 text-xs rounded-xl border-emerald-200 dark:border-emerald-500/30 bg-card focus-visible:ring-emerald-500"
                    data-testid="input-date-from"
                  />
                </div>
                <div className="flex items-center self-end pb-2 gap-1 text-muted-foreground">
                  <div className="h-px w-4 bg-current opacity-30" />
                  <ChevronRight className="h-3.5 w-3.5 opacity-50" />
                  <div className="h-px w-4 bg-current opacity-30" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-muted-foreground font-medium pl-0.5">To</span>
                  <Input
                    type="date"
                    value={customToDate}
                    onChange={e => setCustomToDate(e.target.value)}
                    className="h-8 w-40 text-xs rounded-xl border-emerald-200 dark:border-emerald-500/30 bg-card focus-visible:ring-emerald-500"
                    data-testid="input-date-to"
                  />
                </div>
                {customFromDate && customToDate && (
                  <div className="self-end pb-1.5 flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-2.5 py-1">
                    <Check className="h-3 w-3 text-emerald-500" />
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Applied</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
