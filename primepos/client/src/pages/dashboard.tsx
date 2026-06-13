import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Users, FileText, Stethoscope, Pill,
  Calendar, DollarSign, Activity,
  ArrowUpRight, ArrowDownRight, Clock, Heart,
  Banknote, BarChart3, PieChart as PieChartIcon,
  Clipboard, ShieldCheck, Sparkles, TrendingUp, TrendingDown,
  Zap, Star
} from "lucide-react";
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Area, AreaChart, Legend
} from "recharts";
import { useLocation } from "wouter";
import { useTranslation } from "@/i18n";
import { DateFilterBar, useDateFilter, isDateInRange } from "@/components/date-filter";

const CHART_COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#8b5cf6",
];

const GRADIENT_STOPS = [
  { from: "#6366f1", to: "#8b5cf6" },
  { from: "#10b981", to: "#06b6d4" },
  { from: "#f59e0b", to: "#f97316" },
  { from: "#ec4899", to: "#f43f5e" },
];

function StatCard({
  title, value, icon: Icon, trend, trendUp, gradient, delay = 0
}: {
  title: string; value: string | number; icon: any;
  trend?: string; trendUp?: boolean; gradient: { from: string; to: string }; delay?: number;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-5 text-white shadow-lg"
      style={{
        background: `linear-gradient(135deg, ${gradient.from} 0%, ${gradient.to} 100%)`,
        animationDelay: `${delay}ms`,
      }}
    >
      <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full opacity-20"
        style={{ background: "rgba(255,255,255,0.3)" }} />
      <div className="absolute -right-1 -bottom-6 h-20 w-20 rounded-full opacity-10"
        style={{ background: "rgba(255,255,255,0.5)" }} />
      <div className="relative z-10 flex items-start justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-white/75 uppercase tracking-widest">{title}</p>
          <p className="text-3xl font-bold tracking-tight">{value}</p>
          {trend && (
            <div className="flex items-center gap-1 pt-1">
              {trendUp
                ? <TrendingUp className="h-3 w-3 text-white/80" />
                : <TrendingDown className="h-3 w-3 text-white/80" />}
              <span className="text-[11px] text-white/80 font-medium">{trend}</span>
            </div>
          )}
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm shadow-inner">
          <Icon className="h-6 w-6 text-white" />
        </div>
      </div>
    </div>
  );
}

function QuickActionCard({ label, icon: Icon, path, gradient, navigate }: any) {
  return (
    <button
      onClick={() => navigate(path)}
      className="group relative overflow-hidden rounded-2xl p-4 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-xl border border-white/10"
      style={{ background: "hsl(var(--card))" }}
    >
      <div
        className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110"
        style={{ background: `linear-gradient(135deg, ${gradient.from}22, ${gradient.to}33)` }}
      >
        <Icon className="h-5 w-5" style={{ color: gradient.from }} />
      </div>
      <p className="text-xs font-semibold text-foreground/80 leading-tight">{label}</p>
      <div
        className="absolute inset-x-0 bottom-0 h-0.5 scale-x-0 transition-transform duration-300 group-hover:scale-x-100 origin-left"
        style={{ background: `linear-gradient(90deg, ${gradient.from}, ${gradient.to})` }}
      />
    </button>
  );
}

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const { datePeriod, setDatePeriod, customFromDate, setCustomFromDate, customToDate, setCustomToDate, monthYear, setMonthYear, dateRange } = useDateFilter();

  const { data: stats, isLoading } = useQuery<any>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: recentVisits } = useQuery<any[]>({
    queryKey: ["/api/dashboard/recent-visits"],
  });

  const { data: revenueData } = useQuery<any[]>({
    queryKey: ["/api/dashboard/revenue-chart"],
  });

  const { data: serviceBreakdown } = useQuery<any[]>({
    queryKey: ["/api/dashboard/service-breakdown"],
  });

  const filteredVisits = (recentVisits || []).filter((v: any) => isDateInRange(v.date || v.visitDate, dateRange));
  const filteredRevenue = (revenueData || []).filter((r: any) => isDateInRange(r.date, dateRange));

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return t("dashboard.greeting.morning");
    if (hour < 17) return t("dashboard.greeting.afternoon");
    return t("dashboard.greeting.evening");
  })();

  const quickActions = [
    { label: t("dashboard.newPatient"), icon: Users, path: "/register-patient", gradient: GRADIENT_STOPS[0] },
    { label: t("dashboard.createBill"), icon: FileText, path: "/billing", gradient: GRADIENT_STOPS[1] },
    { label: t("dashboard.opdVisit"), icon: Stethoscope, path: "/opd", gradient: GRADIENT_STOPS[3] },
    { label: t("sidebar.appointments"), icon: Calendar, path: "/appointments", gradient: GRADIENT_STOPS[2] },
    { label: t("sidebar.labTests"), icon: Clipboard, path: "/lab-tests", gradient: { from: "#ec4899", to: "#a855f7" } },
    { label: t("sidebar.medicines"), icon: Pill, path: "/medicines", gradient: { from: "#06b6d4", to: "#3b82f6" } },
  ];

  const statCards = [
    {
      title: t("dashboard.stats.todayPatients"),
      value: stats?.todayPatients ?? 0,
      icon: Users,
      trend: `${stats?.patientTrend ?? 0}% vs yesterday`,
      trendUp: (stats?.patientTrend ?? 0) >= 0,
      gradient: GRADIENT_STOPS[0],
    },
    {
      title: t("dashboard.stats.todayRevenue"),
      value: `$${stats?.todayRevenue ?? "0.00"}`,
      icon: DollarSign,
      trend: `${stats?.revenueTrend ?? 0}% vs yesterday`,
      trendUp: (stats?.revenueTrend ?? 0) >= 0,
      gradient: GRADIENT_STOPS[1],
    },
    {
      title: t("dashboard.stats.activeOpd"),
      value: stats?.activeOpd ?? 0,
      icon: Stethoscope,
      gradient: GRADIENT_STOPS[3],
    },
    {
      title: t("dashboard.stats.totalBills"),
      value: stats?.totalBills ?? 0,
      icon: FileText,
      gradient: GRADIENT_STOPS[2],
    },
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-xl text-xs">
          <p className="font-semibold text-foreground mb-1">{label}</p>
          <p className="text-indigo-500 font-bold text-sm">${payload[0].value?.toFixed(2)}</p>
        </div>
      );
    }
    return null;
  };

  const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
    active:    { label: "Active",    color: "#10b981", bg: "rgba(16,185,129,0.12)" },
    completed: { label: "Completed", color: "#6366f1", bg: "rgba(99,102,241,0.12)" },
    cancelled: { label: "Cancelled", color: "#f43f5e", bg: "rgba(244,63,94,0.12)" },
  };

  return (
    <div className="flex flex-col h-full">
      <PageHeader title={t("dashboard.title")} description={t("dashboard.subtitle")} />

      <div className="flex-1 overflow-auto p-4 md:p-6 space-y-6">

        {/* ── Hero Banner ─────────────────────────────────────────── */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 md:p-8 shadow-lg"
          data-testid="dashboard-welcome-banner"
          style={{ background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 30%, #4c1d95 60%, #6d28d9 100%)" }}
        >
          {/* decorative blobs */}
          <div className="absolute -top-16 -right-16 h-56 w-56 rounded-full opacity-20" style={{ background: "radial-gradient(circle, #818cf8, transparent)" }} />
          <div className="absolute -bottom-12 -left-8 h-40 w-40 rounded-full opacity-15" style={{ background: "radial-gradient(circle, #34d399, transparent)" }} />
          <div className="absolute top-4 left-1/3 h-24 w-24 rounded-full opacity-10" style={{ background: "radial-gradient(circle, #f472b6, transparent)" }} />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/20">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                </div>
                <p className="text-indigo-300 text-sm font-medium tracking-wide">Welcome back 👋</p>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-white" data-testid="text-greeting">{greeting}</h2>
              <p className="text-indigo-200/80 text-sm max-w-md">Here's what's happening at your clinic today. Have a productive day!</p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-2.5">
                <Clock className="h-4 w-4 text-indigo-300" />
                <span className="text-sm text-white font-medium">
                  {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                </span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-emerald-500/20 backdrop-blur-sm border border-emerald-400/25 px-4 py-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-300" />
                <span className="text-sm text-emerald-200 font-medium">System Active</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl bg-amber-500/20 backdrop-blur-sm border border-amber-400/25 px-4 py-2.5">
                <Star className="h-4 w-4 text-amber-300" />
                <span className="text-sm text-amber-200 font-medium">PrimePOS</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Date Filter ─────────────────────────────────────────── */}
        <DateFilterBar
          datePeriod={datePeriod}
          setDatePeriod={setDatePeriod}
          customFromDate={customFromDate}
          setCustomFromDate={setCustomFromDate}
          customToDate={customToDate}
          setCustomToDate={setCustomToDate}
          monthYear={monthYear}
          setMonthYear={setMonthYear}
          dateRange={dateRange}
        />

        {/* ── Stats Cards ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-testid="dashboard-stats-grid">
          {isLoading
            ? [...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)
            : statCards.map((card, i) => (
                <StatCard key={card.title} {...card} delay={i * 60} />
              ))}
        </div>

        {/* ── Quick Actions ────────────────────────────────────────── */}
        <div data-testid="dashboard-quick-actions">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
              <Zap className="h-3.5 w-3.5 text-white" />
            </div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">{t("dashboard.quickActions")}</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {quickActions.map((action) => (
              <QuickActionCard key={action.label} {...action} navigate={navigate} />
            ))}
          </div>
        </div>

        {/* ── Charts Row ──────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Revenue Chart */}
          <Card className="lg:col-span-2 rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg, #6366f133, #8b5cf633)" }}>
                  <BarChart3 className="h-4 w-4 text-indigo-500" />
                </div>
                <CardTitle className="text-sm font-semibold">{t("dashboard.revenueChart")}</CardTitle>
              </div>
              <span className="text-[11px] text-muted-foreground font-medium px-3 py-1 rounded-full bg-muted">Last 7 days</span>
            </CardHeader>
            <CardContent className="px-4 pb-5 pt-4">
              {filteredRevenue && filteredRevenue.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={filteredRevenue} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.4} />
                        <stop offset="60%" stopColor="#8b5cf6" stopOpacity={0.1} />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.4} vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      tickLine={false} axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      tickLine={false} axisLine={false}
                      tickFormatter={(v) => `$${v}`}
                      width={48}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone" dataKey="revenue"
                      stroke="#6366f1" strokeWidth={2.5}
                      fill="url(#revenueGrad)"
                      dot={{ fill: "#6366f1", strokeWidth: 0, r: 4 }}
                      activeDot={{ fill: "#fff", stroke: "#6366f1", strokeWidth: 2.5, r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-60 gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: "linear-gradient(135deg, #6366f122, #8b5cf622)" }}>
                    <BarChart3 className="h-8 w-8 text-indigo-400" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">No revenue data yet</p>
                  <p className="text-xs text-muted-foreground/60">Revenue will appear once bills are created</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Service Breakdown */}
          <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg, #10b98133, #06b6d433)" }}>
                  <PieChartIcon className="h-4 w-4 text-emerald-500" />
                </div>
                <CardTitle className="text-sm font-semibold">{t("dashboard.serviceBreakdown")}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-4">
              {serviceBreakdown && serviceBreakdown.length > 0 ? (
                <div className="space-y-4">
                  <ResponsiveContainer width="100%" height={170}>
                    <PieChart>
                      <Pie
                        data={serviceBreakdown} cx="50%" cy="50%"
                        innerRadius={42} outerRadius={68}
                        paddingAngle={4} dataKey="count"
                        strokeWidth={3} stroke="hsl(var(--card))"
                      >
                        {serviceBreakdown.map((_: any, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "10px",
                          fontSize: "12px",
                          boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2.5">
                    {serviceBreakdown.map((item: any, i: number) => (
                      <div key={item.name} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                          <span className="text-xs text-muted-foreground truncate">{item.name}</span>
                        </div>
                        <span className="text-xs font-bold tabular-nums shrink-0">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-60 gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: "linear-gradient(135deg, #10b98122, #06b6d422)" }}>
                    <PieChartIcon className="h-8 w-8 text-emerald-400" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">No services yet</p>
                  <p className="text-xs text-muted-foreground/60">Add services to see the breakdown</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ── Bottom Row ──────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Recent Visits */}
          <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg, #ec489933, #f43f5e33)" }}>
                  <Heart className="h-4 w-4 text-pink-500" />
                </div>
                <CardTitle className="text-sm font-semibold">{t("dashboard.recentVisits")}</CardTitle>
              </div>
              <Button
                variant="ghost" size="sm"
                onClick={() => navigate("/opd")}
                data-testid="button-view-all-visits"
                className="text-xs font-medium text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 h-7 px-3"
              >
                {t("dashboard.viewAll")} →
              </Button>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-4">
              {filteredVisits && filteredVisits.length > 0 ? (
                <div className="space-y-2.5">
                  {filteredVisits.slice(0, 5).map((visit: any, idx: number) => {
                    const avatarGrads = [
                      "linear-gradient(135deg, #6366f1, #8b5cf6)",
                      "linear-gradient(135deg, #10b981, #06b6d4)",
                      "linear-gradient(135deg, #f59e0b, #f97316)",
                      "linear-gradient(135deg, #ec4899, #f43f5e)",
                      "linear-gradient(135deg, #06b6d4, #3b82f6)",
                    ];
                    const sc = statusConfig[visit.status] || statusConfig.active;
                    const initials = (visit.patientName || "?")
                      .split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();
                    return (
                      <div
                        key={visit.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border/60 hover:border-border transition-all duration-200 hover:shadow-sm cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-sm"
                            style={{ background: avatarGrads[idx % avatarGrads.length] }}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{visit.patientName}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {visit.visitId}{visit.doctorName ? ` · Dr. ${visit.doctorName}` : ""}
                            </p>
                          </div>
                        </div>
                        <span
                          className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full"
                          style={{ color: sc.color, background: sc.bg }}
                        >
                          {sc.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-52 gap-3">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: "linear-gradient(135deg, #ec489922, #f43f5e22)" }}>
                    <Stethoscope className="h-8 w-8 text-pink-400" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">{t("dashboard.noRecentVisits")}</p>
                  <p className="text-xs text-muted-foreground/60">OPD visits will appear here</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Financial Summary */}
          <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-6 pt-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "linear-gradient(135deg, #f59e0b33, #f9731633)" }}>
                  <Banknote className="h-4 w-4 text-amber-500" />
                </div>
                <CardTitle className="text-sm font-semibold">Financial Summary</CardTitle>
              </div>
              <Button
                variant="ghost" size="sm"
                onClick={() => navigate("/reports")}
                data-testid="button-view-reports"
                className="text-xs font-medium text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 h-7 px-3"
              >
                {t("sidebar.reports")} →
              </Button>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-4">
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    label: t("dashboard.stats.totalPatients"),
                    value: stats?.totalPatients ?? 0,
                    icon: Users,
                    gradient: GRADIENT_STOPS[0],
                    testId: "text-total-patients",
                    prefix: "",
                  },
                  {
                    label: t("dashboard.stats.totalMedicines"),
                    value: stats?.totalMedicines ?? 0,
                    icon: Pill,
                    gradient: GRADIENT_STOPS[1],
                    testId: "text-total-medicines",
                    prefix: "",
                  },
                  {
                    label: t("dashboard.stats.monthRevenue"),
                    value: stats?.monthRevenue ?? "0",
                    icon: ArrowUpRight,
                    gradient: GRADIENT_STOPS[3],
                    testId: "text-month-revenue",
                    prefix: "$",
                  },
                  {
                    label: t("dashboard.stats.monthExpenses"),
                    value: stats?.monthExpenses ?? "0",
                    icon: ArrowDownRight,
                    gradient: GRADIENT_STOPS[2],
                    testId: "text-month-expenses",
                    prefix: "$",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="relative overflow-hidden rounded-xl p-4 border border-border/50"
                    style={{ background: `linear-gradient(135deg, ${item.gradient.from}0d, ${item.gradient.to}08)` }}
                  >
                    <div className="flex items-center gap-2 mb-3">
                      <div
                        className="flex h-7 w-7 items-center justify-center rounded-lg"
                        style={{ background: `linear-gradient(135deg, ${item.gradient.from}33, ${item.gradient.to}33)` }}
                      >
                        <item.icon className="h-3.5 w-3.5" style={{ color: item.gradient.from }} />
                      </div>
                      <span className="text-[11px] text-muted-foreground font-medium leading-tight">{item.label}</span>
                    </div>
                    <p
                      className="text-2xl font-bold tabular-nums"
                      style={{ color: item.gradient.from }}
                      data-testid={item.testId}
                    >
                      {item.prefix}{item.value}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
