import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Users, FileText, Stethoscope, Pill,
  Calendar, DollarSign,
  ArrowUpRight, ArrowDownRight, Clock, Heart,
  Banknote, BarChart3, PieChart as PieChartIcon,
  Clipboard, ShieldCheck, Sparkles, TrendingUp, TrendingDown,
  Zap, Star, Package, ShoppingCart, Wallet, CreditCard,
  Building2, Smartphone, Coins, Receipt
} from "lucide-react";
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Area, AreaChart,
  BarChart, Bar
} from "recharts";
import { useLocation } from "wouter";
import { useTranslation } from "@/i18n";
import { DateFilterBar, useDateFilter, isDateInRange } from "@/components/date-filter";

const CHART_COLORS = ["#6366f1","#10b981","#f59e0b","#ec4899","#06b6d4","#8b5cf6","#f97316"];

const PAYMENT_METHOD_ICONS: Record<string, any> = {
  cash: Coins,
  aba: Building2,
  acleda: Building2,
  other_bank: Building2,
  card: CreditCard,
  wechat: Smartphone,
  gpay: Smartphone,
};
const PAYMENT_METHOD_COLORS: Record<string, string> = {
  cash:       "#10b981",
  aba:        "#3b82f6",
  acleda:     "#f59e0b",
  other_bank: "#6b7280",
  card:       "#8b5cf6",
  wechat:     "#22c55e",
  gpay:       "#06b6d4",
};

function StatCard({ title, value, icon: Icon, trend, trendUp, gradient, testId }: {
  title: string; value: string | number; icon: any;
  trend?: string; trendUp?: boolean;
  gradient: { from: string; to: string };
  testId?: string;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-5 text-white shadow-lg"
      style={{ background: `linear-gradient(135deg, ${gradient.from} 0%, ${gradient.to} 100%)` }}
    >
      <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full" style={{ background: "rgba(255,255,255,0.15)" }} />
      <div className="absolute -right-1 -bottom-6 h-20 w-20 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
      <div className="relative z-10 flex items-start justify-between">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">{title}</p>
          <p className="text-3xl font-bold tracking-tight" data-testid={testId}>{value}</p>
          {trend && (
            <div className="flex items-center gap-1 pt-0.5">
              {trendUp ? <TrendingUp className="h-3 w-3 text-white/75" /> : <TrendingDown className="h-3 w-3 text-white/75" />}
              <span className="text-[11px] text-white/75 font-medium">{trend}</span>
            </div>
          )}
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
          <Icon className="h-6 w-6 text-white" />
        </div>
      </div>
    </div>
  );
}

function MiniStatBox({ label, value, icon: Icon, color, bg, testId }: {
  label: string; value: string | number; icon: any; color: string; bg: string; testId?: string;
}) {
  return (
    <div className="flex flex-col gap-2 p-4 rounded-xl border border-border/50" style={{ background: bg }}>
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: `${color}22` }}>
          <Icon className="h-3.5 w-3.5" style={{ color }} />
        </div>
        <span className="text-[11px] text-muted-foreground font-medium leading-tight">{label}</span>
      </div>
      <p className="text-2xl font-bold tabular-nums" style={{ color }} data-testid={testId}>{value}</p>
    </div>
  );
}

function QuickActionCard({ label, icon: Icon, path, gradient, navigate }: any) {
  return (
    <button
      onClick={() => navigate(path)}
      className="group relative overflow-hidden rounded-2xl p-4 text-left bg-card border border-border/60 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-border"
    >
      <div
        className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
        style={{ background: `linear-gradient(135deg, ${gradient.from}22, ${gradient.to}33)` }}
      >
        <Icon className="h-5 w-5" style={{ color: gradient.from }} />
      </div>
      <p className="text-xs font-semibold text-foreground/80 leading-tight">{label}</p>
      <div
        className="absolute inset-x-0 bottom-0 h-0.5 scale-x-0 transition-transform duration-300 group-hover:scale-x-100 origin-left rounded-b-2xl"
        style={{ background: `linear-gradient(90deg, ${gradient.from}, ${gradient.to})` }}
      />
    </button>
  );
}

const G = [
  { from: "#6366f1", to: "#8b5cf6" },
  { from: "#10b981", to: "#06b6d4" },
  { from: "#f59e0b", to: "#f97316" },
  { from: "#ec4899", to: "#f43f5e" },
];

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const {
    datePeriod, setDatePeriod,
    customFromDate, setCustomFromDate,
    customToDate, setCustomToDate,
    monthYear, setMonthYear, dateRange,
  } = useDateFilter();

  const { data: stats, isLoading } = useQuery<any>({ queryKey: ["/api/dashboard/stats"] });
  const { data: recentVisits } = useQuery<any[]>({ queryKey: ["/api/dashboard/recent-visits"] });
  const { data: revenueData } = useQuery<any[]>({ queryKey: ["/api/dashboard/revenue-chart"] });
  const { data: serviceBreakdown } = useQuery<any[]>({ queryKey: ["/api/dashboard/service-breakdown"] });
  const { data: financial } = useQuery<any>({ queryKey: ["/api/dashboard/financial-breakdown"] });

  const filteredVisits = (recentVisits || []).filter((v: any) => isDateInRange(v.date || v.visitDate, dateRange));
  const filteredRevenue = (revenueData || []).filter((r: any) => isDateInRange(r.date, dateRange));

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return t("dashboard.greeting.morning");
    if (h < 17) return t("dashboard.greeting.afternoon");
    return t("dashboard.greeting.evening");
  })();

  const quickActions = [
    { label: t("dashboard.newPatient"),  icon: Users,       path: "/register-patient", gradient: G[0] },
    { label: t("dashboard.createBill"),  icon: FileText,    path: "/billing",          gradient: G[1] },
    { label: t("dashboard.opdVisit"),    icon: Stethoscope, path: "/opd",              gradient: G[3] },
    { label: t("sidebar.appointments"), icon: Calendar,    path: "/appointments",     gradient: G[2] },
    { label: t("sidebar.labTests"),     icon: Clipboard,   path: "/lab-tests",        gradient: { from: "#ec4899", to: "#a855f7" } },
    { label: t("sidebar.medicines"),    icon: Pill,        path: "/medicines",        gradient: { from: "#06b6d4", to: "#3b82f6" } },
  ];

  const RevenueTooltip = ({ active, payload, label }: any) =>
    active && payload?.length ? (
      <div className="rounded-xl border bg-card px-4 py-3 shadow-xl text-xs">
        <p className="font-semibold mb-1">{label}</p>
        <p className="text-indigo-500 font-bold text-sm">${payload[0].value?.toFixed(2)}</p>
      </div>
    ) : null;

  const PaymentTooltip = ({ active, payload }: any) =>
    active && payload?.length ? (
      <div className="rounded-xl border bg-card px-4 py-3 shadow-xl text-xs">
        <p className="font-semibold mb-1">{payload[0].payload.label}</p>
        <p className="font-bold text-sm" style={{ color: payload[0].fill }}>${payload[0].value?.toFixed(2)}</p>
      </div>
    ) : null;

  const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
    active:    { label: "Active",    color: "#10b981", bg: "rgba(16,185,129,0.12)" },
    completed: { label: "Completed", color: "#6366f1", bg: "rgba(99,102,241,0.12)" },
    cancelled: { label: "Cancelled", color: "#f43f5e", bg: "rgba(244,63,94,0.12)" },
  };

  const avatarGrads = [
    "linear-gradient(135deg,#6366f1,#8b5cf6)",
    "linear-gradient(135deg,#10b981,#06b6d4)",
    "linear-gradient(135deg,#f59e0b,#f97316)",
    "linear-gradient(135deg,#ec4899,#f43f5e)",
    "linear-gradient(135deg,#06b6d4,#3b82f6)",
  ];

  // bar chart data for payment breakdown
  const paymentBarData = (financial?.paymentBreakdown || []).map((p: any) => ({
    ...p,
    fill: PAYMENT_METHOD_COLORS[p.method] || "#6366f1",
  }));

  // profit is positive or negative
  const profitNum = Number(financial?.profit || 0);
  const profitPositive = profitNum >= 0;

  return (
    <div className="flex flex-col h-full">
      <PageHeader title={t("dashboard.title")} description={t("dashboard.subtitle")} />

      <div className="flex-1 overflow-auto p-4 md:p-6 space-y-6">

        {/* ── Hero Banner ─────────────────────────────── */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 md:p-8 shadow-lg"
          data-testid="dashboard-welcome-banner"
          style={{ background: "linear-gradient(135deg,#1e1b4b 0%,#312e81 30%,#4c1d95 60%,#6d28d9 100%)" }}
        >
          <div className="absolute -top-16 -right-16 h-56 w-56 rounded-full opacity-20" style={{ background: "radial-gradient(circle,#818cf8,transparent)" }} />
          <div className="absolute -bottom-12 -left-8 h-40 w-40 rounded-full opacity-15" style={{ background: "radial-gradient(circle,#34d399,transparent)" }} />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/20">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                </div>
                <p className="text-indigo-300 text-sm font-medium">Welcome back 👋</p>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-white" data-testid="text-greeting">{greeting}</h2>
              <p className="text-indigo-200/80 text-sm">Here's what's happening at your clinic today.</p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 border border-white/15 px-4 py-2.5">
                <Clock className="h-4 w-4 text-indigo-300" />
                <span className="text-sm text-white font-medium">{new Date().toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/25 px-4 py-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                <span className="text-sm text-emerald-200 font-medium">System Active</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-amber-500/20 border border-amber-400/25 px-4 py-2.5">
                <Star className="h-4 w-4 text-amber-300" />
                <span className="text-sm text-amber-200 font-medium">PrimePOS</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Date Filter ──────────────────────────────── */}
        <DateFilterBar
          datePeriod={datePeriod} setDatePeriod={setDatePeriod}
          customFromDate={customFromDate} setCustomFromDate={setCustomFromDate}
          customToDate={customToDate} setCustomToDate={setCustomToDate}
          monthYear={monthYear} setMonthYear={setMonthYear}
          dateRange={dateRange}
        />

        {/* ── Top Stat Cards ───────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="dashboard-stats-grid">
          {isLoading ? [...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />) : (
            <>
              <StatCard title={t("dashboard.stats.todayPatients")} value={stats?.todayPatients ?? 0} icon={Users}
                trend={`${stats?.patientTrend ?? 0}% vs yesterday`} trendUp={(stats?.patientTrend ?? 0) >= 0} gradient={G[0]} />
              <StatCard title={t("dashboard.stats.todayRevenue")} value={`$${stats?.todayRevenue ?? "0.00"}`} icon={DollarSign}
                trend={`${stats?.revenueTrend ?? 0}% vs yesterday`} trendUp={(stats?.revenueTrend ?? 0) >= 0} gradient={G[1]} />
              <StatCard title={t("dashboard.stats.activeOpd")} value={stats?.activeOpd ?? 0} icon={Stethoscope} gradient={G[3]} />
              <StatCard title={t("dashboard.stats.totalBills")} value={stats?.totalBills ?? 0} icon={FileText} gradient={G[2]} />
            </>
          )}
        </div>

        {/* ── Quick Actions ────────────────────────────── */}
        <div data-testid="dashboard-quick-actions">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)" }}>
              <Zap className="h-3.5 w-3.5 text-white" />
            </div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">{t("dashboard.quickActions")}</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {quickActions.map(a => <QuickActionCard key={a.label} {...a} navigate={navigate} />)}
          </div>
        </div>

        {/* ── Sales & Payment Breakdown ─────────────────── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#10b981,#06b6d4)" }}>
              <Wallet className="h-3.5 w-3.5 text-white" />
            </div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Sales & Financial Overview</h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

            {/* Key Financial Metrics */}
            <div className="grid grid-cols-2 gap-3 content-start">
              {/* Total Sales */}
              <div
                className="col-span-2 relative overflow-hidden rounded-2xl p-5 text-white shadow-lg"
                style={{ background: "linear-gradient(135deg,#059669 0%,#0891b2 100%)" }}
              >
                <div className="absolute -right-4 -top-4 h-20 w-20 rounded-full" style={{ background: "rgba(255,255,255,0.15)" }} />
                <div className="flex items-start justify-between relative z-10">
                  <div>
                    <p className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">Total Sales</p>
                    <p className="text-3xl font-bold mt-1">${financial?.totalSales ?? "0.00"}</p>
                    <p className="text-xs text-white/70 mt-1">All time revenue from bills</p>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20">
                    <Receipt className="h-6 w-6 text-white" />
                  </div>
                </div>
              </div>

              {/* Profit */}
              <div
                className="relative overflow-hidden rounded-2xl p-4 text-white shadow-md"
                style={{ background: profitPositive ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : "linear-gradient(135deg,#f43f5e,#ec4899)" }}
              >
                <div className="absolute -right-3 -top-3 h-16 w-16 rounded-full" style={{ background: "rgba(255,255,255,0.15)" }} />
                <div className="relative z-10">
                  <p className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">Net Profit</p>
                  <p className="text-2xl font-bold mt-1">{profitPositive ? "+" : ""}${financial?.profit ?? "0.00"}</p>
                  <p className="text-[11px] text-white/65 mt-0.5">Sales - Expenses</p>
                </div>
              </div>

              {/* Expenses */}
              <div
                className="relative overflow-hidden rounded-2xl p-4 text-white shadow-md"
                style={{ background: "linear-gradient(135deg,#f59e0b,#ef4444)" }}
              >
                <div className="absolute -right-3 -top-3 h-16 w-16 rounded-full" style={{ background: "rgba(255,255,255,0.15)" }} />
                <div className="relative z-10">
                  <p className="text-[11px] font-semibold text-white/70 uppercase tracking-widest">Expenses</p>
                  <p className="text-2xl font-bold mt-1">${financial?.totalExpenses ?? "0.00"}</p>
                  <p className="text-[11px] text-white/65 mt-0.5">Total outflows</p>
                </div>
              </div>
            </div>

            {/* Payment Method Breakdown */}
            <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-5 pt-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#6366f133,#8b5cf633)" }}>
                    <CreditCard className="h-4 w-4 text-indigo-500" />
                  </div>
                  <CardTitle className="text-sm font-semibold">Payment Breakdown</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="px-5 pb-5 pt-3">
                {paymentBarData.length > 0 ? (
                  <div className="space-y-2.5">
                    {paymentBarData.map((p: any) => {
                      const Icon = PAYMENT_METHOD_ICONS[p.method] || Wallet;
                      const maxAmt = Math.max(...paymentBarData.map((x: any) => x.amount), 1);
                      const pct = Math.round((p.amount / maxAmt) * 100);
                      return (
                        <div key={p.method} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <div className="flex h-6 w-6 items-center justify-center rounded-md" style={{ background: `${p.fill}22` }}>
                                <Icon className="h-3.5 w-3.5" style={{ color: p.fill }} />
                              </div>
                              <span className="font-medium">{p.label}</span>
                            </div>
                            <span className="font-bold tabular-nums" style={{ color: p.fill }}>${p.amount.toFixed(2)}</span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${p.fill}cc, ${p.fill})` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-40 gap-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: "linear-gradient(135deg,#6366f122,#8b5cf622)" }}>
                      <CreditCard className="h-7 w-7 text-indigo-400" />
                    </div>
                    <p className="text-sm text-muted-foreground">No payment data yet</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Medicine & Stock */}
            <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-5 pt-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#f59e0b33,#f9731633)" }}>
                    <Package className="h-4 w-4 text-amber-500" />
                  </div>
                  <CardTitle className="text-sm font-semibold">Medicine & Stock</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="px-5 pb-5 pt-3 space-y-3">
                {[
                  { label: "Medicine Purchase Cost",  value: `$${financial?.medicineCost ?? "0.00"}`,   color: "#f59e0b", icon: ShoppingCart },
                  { label: "Stock Cost (Current)",    value: `$${financial?.stockCost ?? "0.00"}`,      color: "#8b5cf6", icon: Package },
                  { label: "Stock Units Available",   value: financial?.stockUnits ?? 0,                color: "#06b6d4", icon: Pill },
                  { label: "Medicine Units Sold",     value: financial?.medicineSalesQty ?? 0,          color: "#10b981", icon: ArrowUpRight },
                ].map(({ label, value, color, icon: Icon }) => (
                  <div key={label} className="flex items-center justify-between p-3 rounded-xl border border-border/50" style={{ background: `${color}08` }}>
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: `${color}22` }}>
                        <Icon className="h-4 w-4" style={{ color }} />
                      </div>
                      <span className="text-xs text-muted-foreground font-medium">{label}</span>
                    </div>
                    <span className="text-sm font-bold tabular-nums" style={{ color }}>{value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* ── Charts Row ───────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Revenue Chart */}
          <Card className="lg:col-span-2 rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#6366f133,#8b5cf633)" }}>
                  <BarChart3 className="h-4 w-4 text-indigo-500" />
                </div>
                <CardTitle className="text-sm font-semibold">{t("dashboard.revenueChart")}</CardTitle>
              </div>
              <span className="text-[11px] text-muted-foreground font-medium px-3 py-1 rounded-full bg-muted">Last 7 days</span>
            </CardHeader>
            <CardContent className="px-4 pb-5 pt-4">
              {filteredRevenue?.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={filteredRevenue} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.4} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} width={48} />
                    <Tooltip content={<RevenueTooltip />} />
                    <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2.5} fill="url(#rg)"
                      dot={{ fill: "#6366f1", strokeWidth: 0, r: 4 }}
                      activeDot={{ fill: "#fff", stroke: "#6366f1", strokeWidth: 2.5, r: 5 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-56 gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: "linear-gradient(135deg,#6366f122,#8b5cf622)" }}>
                    <BarChart3 className="h-8 w-8 text-indigo-400" />
                  </div>
                  <p className="text-sm text-muted-foreground">No revenue data yet</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Service Breakdown */}
          <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#10b98133,#06b6d433)" }}>
                  <PieChartIcon className="h-4 w-4 text-emerald-500" />
                </div>
                <CardTitle className="text-sm font-semibold">{t("dashboard.serviceBreakdown")}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-4">
              {serviceBreakdown?.length > 0 ? (
                <div className="space-y-4">
                  <ResponsiveContainer width="100%" height={160}>
                    <PieChart>
                      <Pie data={serviceBreakdown} cx="50%" cy="50%" innerRadius={40} outerRadius={65}
                        paddingAngle={4} dataKey="count" strokeWidth={3} stroke="hsl(var(--card))">
                        {serviceBreakdown.map((_: any, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "10px", fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2">
                    {serviceBreakdown.map((item: any, i: number) => (
                      <div key={item.name} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                          <span className="text-xs text-muted-foreground truncate">{item.name}</span>
                        </div>
                        <span className="text-xs font-bold tabular-nums">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-52 gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: "linear-gradient(135deg,#10b98122,#06b6d422)" }}>
                    <PieChartIcon className="h-8 w-8 text-emerald-400" />
                  </div>
                  <p className="text-sm text-muted-foreground">No services yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ── Bottom Row ───────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Recent Visits */}
          <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#ec489933,#f43f5e33)" }}>
                  <Heart className="h-4 w-4 text-pink-500" />
                </div>
                <CardTitle className="text-sm font-semibold">{t("dashboard.recentVisits")}</CardTitle>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/opd")}
                data-testid="button-view-all-visits"
                className="text-xs font-medium text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 h-7 px-3">
                {t("dashboard.viewAll")} →
              </Button>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-4">
              {filteredVisits?.length > 0 ? (
                <div className="space-y-2.5">
                  {filteredVisits.slice(0, 5).map((visit: any, idx: number) => {
                    const sc = statusConfig[visit.status] || statusConfig.active;
                    const initials = (visit.patientName || "?").split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();
                    return (
                      <div key={visit.id} className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border/60 hover:border-border hover:shadow-sm transition-all cursor-pointer group">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-sm"
                            style={{ background: avatarGrads[idx % avatarGrads.length] }}>
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{visit.patientName}</p>
                            <p className="text-xs text-muted-foreground truncate">{visit.visitId}{visit.doctorName ? ` · Dr. ${visit.doctorName}` : ""}</p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ color: sc.color, background: sc.bg }}>
                          {sc.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-52 gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: "linear-gradient(135deg,#ec489922,#f43f5e22)" }}>
                    <Stethoscope className="h-8 w-8 text-pink-400" />
                  </div>
                  <p className="text-sm text-muted-foreground">{t("dashboard.noRecentVisits")}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Full Financial Summary */}
          <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg,#f59e0b33,#f9731633)" }}>
                  <Banknote className="h-4 w-4 text-amber-500" />
                </div>
                <CardTitle className="text-sm font-semibold">Financial Summary</CardTitle>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/reports")}
                data-testid="button-view-reports"
                className="text-xs font-medium text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 h-7 px-3">
                {t("sidebar.reports")} →
              </Button>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-4">
              <div className="grid grid-cols-2 gap-3">
                <MiniStatBox label={t("dashboard.stats.totalPatients")} value={stats?.totalPatients ?? 0} icon={Users}
                  color="#6366f1" bg="linear-gradient(135deg,#6366f10d,#8b5cf608)" testId="text-total-patients" />
                <MiniStatBox label={t("dashboard.stats.totalMedicines")} value={stats?.totalMedicines ?? 0} icon={Pill}
                  color="#10b981" bg="linear-gradient(135deg,#10b9810d,#06b6d408)" testId="text-total-medicines" />
                <MiniStatBox label={t("dashboard.stats.monthRevenue")} value={`$${stats?.monthRevenue ?? "0"}`} icon={ArrowUpRight}
                  color="#ec4899" bg="linear-gradient(135deg,#ec48990d,#f43f5e08)" testId="text-month-revenue" />
                <MiniStatBox label={t("dashboard.stats.monthExpenses")} value={`$${stats?.monthExpenses ?? "0"}`} icon={ArrowDownRight}
                  color="#f59e0b" bg="linear-gradient(135deg,#f59e0b0d,#f9731608)" testId="text-month-expenses" />
              </div>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
