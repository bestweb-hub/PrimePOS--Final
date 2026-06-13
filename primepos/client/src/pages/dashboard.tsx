import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Users, FileText, Stethoscope, Pill,
  Calendar, DollarSign, Clock, Heart,
  Banknote, BarChart3, PieChart as PieChartIcon,
  Clipboard, ShieldCheck, Sparkles, TrendingUp, TrendingDown,
  Zap, Star, Package, ShoppingCart, Wallet, CreditCard,
  Building2, Smartphone, Coins, Receipt, ArrowUpRight
} from "lucide-react";
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Area, AreaChart,
} from "recharts";
import { useLocation } from "wouter";
import { useTranslation } from "@/i18n";
import { DateFilterBar, useDateFilter, isDateInRange } from "@/components/date-filter";

const CHART_COLORS = ["#6366f1","#10b981","#f59e0b","#ec4899","#06b6d4","#8b5cf6","#f97316"];

const PM_ICON: Record<string,any> = { cash: Coins, aba: Building2, acleda: Building2, other_bank: Building2, card: CreditCard, wechat: Smartphone, gpay: Smartphone, bank_transfer: Building2 };
const PM_COLOR: Record<string,string> = { cash:"#10b981", aba:"#3b82f6", acleda:"#f59e0b", other_bank:"#6b7280", card:"#8b5cf6", wechat:"#22c55e", gpay:"#06b6d4", bank_transfer:"#3b82f6" };
const PM_LABEL: Record<string,string> = { cash:"Cash", aba:"ABA", acleda:"Acleda", other_bank:"Other Bank", card:"Card", wechat:"WeChat Pay", gpay:"GPay", bank_transfer:"Bank Transfer" };

const G = [
  { from:"#6366f1", to:"#8b5cf6" },
  { from:"#10b981", to:"#06b6d4" },
  { from:"#f59e0b", to:"#f97316" },
  { from:"#ec4899", to:"#f43f5e" },
];

/* ── Reusable components ──────────────────────────── */

function GradientCard({ title, value, sub, icon: Icon, gradient, wide = false, testId }: {
  title:string; value:string|number; sub?:string; icon:any;
  gradient:{from:string;to:string}; wide?:boolean; testId?:string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-md ${wide ? "col-span-2" : ""}`}
      style={{ background:`linear-gradient(135deg,${gradient.from} 0%,${gradient.to} 100%)` }}
    >
      <div className="absolute -right-5 -top-5 h-28 w-28 rounded-full opacity-[0.15]" style={{ background:"rgba(255,255,255,0.4)" }} />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-white/65 uppercase tracking-widest mb-1">{title}</p>
          <p className="text-3xl font-bold tracking-tight leading-none" data-testid={testId}>{value}</p>
          {sub && <p className="text-[11px] text-white/60 mt-1.5">{sub}</p>}
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20">
          <Icon className="h-6 w-6 text-white" />
        </div>
      </div>
    </div>
  );
}

function TodayCard({ title, value, icon: Icon, trend, trendUp, gradient }: {
  title:string; value:string|number; icon:any; trend?:string; trendUp?:boolean;
  gradient:{from:string;to:string};
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-4 text-white shadow-md"
      style={{ background:`linear-gradient(135deg,${gradient.from} 0%,${gradient.to} 100%)` }}
    >
      <div className="absolute -right-4 -top-4 h-20 w-20 rounded-full opacity-[0.15]" style={{ background:"rgba(255,255,255,0.4)" }} />
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold text-white/65 uppercase tracking-widest mb-1">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
          {trend && (
            <div className="flex items-center gap-1 mt-1">
              {trendUp ? <TrendingUp className="h-3 w-3 text-white/70" /> : <TrendingDown className="h-3 w-3 text-white/70" />}
              <span className="text-[10px] text-white/70">{trend}</span>
            </div>
          )}
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>
    </div>
  );
}

function QuickBtn({ label, icon: Icon, path, gradient, navigate }: any) {
  return (
    <button
      onClick={() => navigate(path)}
      className="group relative overflow-hidden rounded-xl p-3.5 text-left bg-card border border-border/60 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md hover:border-border"
    >
      <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110"
        style={{ background:`linear-gradient(135deg,${gradient.from}22,${gradient.to}33)` }}>
        <Icon className="h-4.5 w-4.5" style={{ color:gradient.from }} />
      </div>
      <p className="text-[11px] font-semibold text-foreground/75 leading-tight">{label}</p>
      <div className="absolute inset-x-0 bottom-0 h-0.5 scale-x-0 transition-transform duration-300 group-hover:scale-x-100 origin-left"
        style={{ background:`linear-gradient(90deg,${gradient.from},${gradient.to})` }} />
    </button>
  );
}

function SectionHeading({ icon: Icon, label, gradient }: { icon:any; label:string; gradient:{from:string;to:string} }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ background:`linear-gradient(135deg,${gradient.from},${gradient.to})` }}>
        <Icon className="h-3.5 w-3.5 text-white" />
      </div>
      <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{label}</h3>
    </div>
  );
}

/* ── Main Dashboard ───────────────────────────────── */
export default function Dashboard() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const { datePeriod,setDatePeriod,customFromDate,setCustomFromDate,customToDate,setCustomToDate,monthYear,setMonthYear,dateRange } = useDateFilter();

  const { data: stats, isLoading:statsLoading } = useQuery<any>({ queryKey:["/api/dashboard/stats"] });
  const { data: recentVisits } = useQuery<any[]>({ queryKey:["/api/dashboard/recent-visits"] });
  const { data: revenueData } = useQuery<any[]>({ queryKey:["/api/dashboard/revenue-chart"] });
  const { data: serviceBreakdown } = useQuery<any[]>({ queryKey:["/api/dashboard/service-breakdown"] });
  const { data: fin } = useQuery<any>({ queryKey:["/api/dashboard/financial-breakdown"] });

  const filteredVisits = (recentVisits||[]).filter((v:any) => isDateInRange(v.date||v.visitDate, dateRange));
  const filteredRevenue = (revenueData||[]).filter((r:any) => isDateInRange(r.date, dateRange));

  const greeting = (() => {
    const h = new Date().getHours();
    if (h<12) return t("dashboard.greeting.morning");
    if (h<17) return t("dashboard.greeting.afternoon");
    return t("dashboard.greeting.evening");
  })();

  const quickActions = [
    { label:t("dashboard.newPatient"),  icon:Users,       path:"/register-patient", gradient:G[0] },
    { label:t("dashboard.createBill"),  icon:FileText,    path:"/billing",          gradient:G[1] },
    { label:t("dashboard.opdVisit"),    icon:Stethoscope, path:"/opd",              gradient:G[3] },
    { label:t("sidebar.appointments"), icon:Calendar,    path:"/appointments",     gradient:G[2] },
    { label:t("sidebar.labTests"),     icon:Clipboard,   path:"/lab-tests",        gradient:{ from:"#ec4899", to:"#a855f7" } },
    { label:t("sidebar.medicines"),    icon:Pill,        path:"/medicines",        gradient:{ from:"#06b6d4", to:"#3b82f6" } },
  ];

  const profitNum = Number(fin?.profit||0);
  const profitPos = profitNum>=0;
  const payBars = (fin?.paymentBreakdown||[]).map((p:any)=>({ ...p, fill:PM_COLOR[p.method]||"#6366f1" }));
  const maxPay = Math.max(...payBars.map((p:any)=>p.amount),1);

  const RevenueTooltip = ({active,payload,label}:any) =>
    active&&payload?.length ? (
      <div className="rounded-xl border bg-card px-3.5 py-2.5 shadow-xl text-xs">
        <p className="font-semibold mb-0.5">{label}</p>
        <p className="text-indigo-500 font-bold">${payload[0].value?.toFixed(2)}</p>
      </div>
    ) : null;

  const statusCfg:Record<string,{label:string;color:string;bg:string}> = {
    active:    { label:"Active",    color:"#10b981", bg:"rgba(16,185,129,0.12)" },
    completed: { label:"Completed", color:"#6366f1", bg:"rgba(99,102,241,0.12)" },
    cancelled: { label:"Cancelled", color:"#f43f5e", bg:"rgba(244,63,94,0.12)" },
  };

  return (
    <div className="flex flex-col h-full">
      <PageHeader title={t("dashboard.title")} description={t("dashboard.subtitle")} />

      <div className="flex-1 overflow-auto p-4 md:p-6 space-y-5">

        {/* 1 ── Hero Banner ──────────────────────────────── */}
        <div
          className="relative overflow-hidden rounded-2xl px-6 py-5 md:px-8 md:py-6 shadow-lg"
          data-testid="dashboard-welcome-banner"
          style={{ background:"linear-gradient(135deg,#1e1b4b 0%,#312e81 35%,#4c1d95 65%,#6d28d9 100%)" }}
        >
          <div className="absolute -top-14 -right-14 h-52 w-52 rounded-full opacity-20" style={{ background:"radial-gradient(circle,#818cf8,transparent)" }} />
          <div className="absolute -bottom-10 left-1/3 h-36 w-36 rounded-full opacity-10" style={{ background:"radial-gradient(circle,#34d399,transparent)" }} />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                </div>
                <p className="text-indigo-300 text-xs font-medium tracking-wide">Welcome back 👋</p>
              </div>
              <h2 className="text-xl md:text-2xl font-bold text-white" data-testid="text-greeting">{greeting}</h2>
              <p className="text-indigo-200/70 text-xs mt-0.5">Here's your clinic's complete overview</p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2">
                <Clock className="h-3.5 w-3.5 text-indigo-300" />
                <span className="text-xs text-white font-medium">{new Date().toLocaleDateString("en-US",{weekday:"long",month:"short",day:"numeric"})}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-400/25 px-3.5 py-2">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span className="text-xs text-emerald-200 font-medium">System Active</span>
              </div>
            </div>
          </div>
        </div>

        {/* 2 ── Date Filter ──────────────────────────────── */}
        <DateFilterBar
          datePeriod={datePeriod} setDatePeriod={setDatePeriod}
          customFromDate={customFromDate} setCustomFromDate={setCustomFromDate}
          customToDate={customToDate} setCustomToDate={setCustomToDate}
          monthYear={monthYear} setMonthYear={setMonthYear}
          dateRange={dateRange}
        />

        {/* 3 ── Sales & Financial Overview ──────────────── */}
        <div>
          <SectionHeading icon={Wallet} label="Sales & Financial Overview" gradient={{ from:"#059669", to:"#0891b2" }} />

          {/* Row A: key numbers */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-3">
            <GradientCard title="Total Sales" value={`$${fin?.totalSales??"0.00"}`} sub="All-time revenue" icon={Receipt} gradient={{ from:"#059669",to:"#0891b2" }} />
            <GradientCard
              title="Net Profit" value={`${profitPos?"+":"-"}$${Math.abs(profitNum).toFixed(2)}`}
              sub={profitPos?"Surplus":"Loss this period"} icon={TrendingUp}
              gradient={profitPos ? { from:"#6366f1",to:"#8b5cf6" } : { from:"#f43f5e",to:"#ec4899" }}
            />
            <GradientCard title="Total Expenses" value={`$${fin?.totalExpenses??"0.00"}`} sub="Operating costs" icon={Banknote} gradient={{ from:"#f59e0b",to:"#ef4444" }} />
            <GradientCard title="Staff Salary" value={`$${fin?.totalSalary??"0.00"}`} sub="Total salary paid" icon={Users} gradient={{ from:"#0ea5e9",to:"#6366f1" }} />
            <GradientCard title="Medicine Purchase" value={`$${fin?.totalMedicinePurchase??"0.00"}`} sub="Total purchase cost" icon={ShoppingCart} gradient={{ from:"#8b5cf6",to:"#ec4899" }} />
          </div>

          {/* Row B: payment breakdown + stock */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">

            {/* Payment Breakdown */}
            <Card className="rounded-2xl border-0 shadow-sm bg-card">
              <CardHeader className="flex flex-row items-center gap-2.5 pb-0 px-5 pt-4">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background:"linear-gradient(135deg,#6366f133,#8b5cf633)" }}>
                  <CreditCard className="h-3.5 w-3.5 text-indigo-500" />
                </div>
                <CardTitle className="text-sm font-semibold">Payment Method Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5 pt-3">
                {payBars.length > 0 ? (
                  <div className="space-y-3">
                    {payBars.map((p:any) => {
                      const Icon = PM_ICON[p.method]||Wallet;
                      const pct = Math.round((p.amount/maxPay)*100);
                      return (
                        <div key={p.method}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <div className="flex h-6 w-6 items-center justify-center rounded-md" style={{ background:`${p.fill}22` }}>
                                <Icon className="h-3.5 w-3.5" style={{ color:p.fill }} />
                              </div>
                              <span className="text-xs font-medium">{PM_LABEL[p.method]||p.label}</span>
                            </div>
                            <span className="text-xs font-bold tabular-nums" style={{ color:p.fill }}>${p.amount.toFixed(2)}</span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full transition-all duration-700"
                              style={{ width:`${pct}%`, background:`linear-gradient(90deg,${p.fill}99,${p.fill})` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-32 gap-2">
                    <CreditCard className="h-8 w-8 text-muted-foreground/30" />
                    <p className="text-xs text-muted-foreground">No payment data yet</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Stock & Medicine Metrics */}
            <Card className="rounded-2xl border-0 shadow-sm bg-card">
              <CardHeader className="flex flex-row items-center gap-2.5 pb-0 px-5 pt-4">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background:"linear-gradient(135deg,#f59e0b33,#f9731633)" }}>
                  <Package className="h-3.5 w-3.5 text-amber-500" />
                </div>
                <CardTitle className="text-sm font-semibold">Stock & Medicine</CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5 pt-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { label:"Stock Value",          value:`$${fin?.stockCost??"0.00"}`,     color:"#8b5cf6", icon:Package },
                    { label:"Stock Units",          value:fin?.stockUnits??0,               color:"#06b6d4", icon:Pill },
                    { label:"Medicine Units Sold",  value:fin?.medicineSalesQty??0,         color:"#10b981", icon:ArrowUpRight },
                    { label:"Medicine Sales Value", value:`$${fin?.medicineSalesValue??"0.00"}`, color:"#f59e0b", icon:Receipt },
                  ].map(({label,value,color,icon:Icon}) => (
                    <div key={label} className="flex flex-col gap-2 p-3.5 rounded-xl border border-border/50"
                      style={{ background:`${color}09` }}>
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background:`${color}22` }}>
                        <Icon className="h-3.5 w-3.5" style={{ color }} />
                      </div>
                      <p className="text-xl font-bold tabular-nums" style={{ color }}>{value}</p>
                      <p className="text-[11px] text-muted-foreground leading-tight">{label}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* 4 ── Today's Numbers ──────────────────────────── */}
        <div data-testid="dashboard-stats-grid">
          <SectionHeading icon={BarChart3} label="Today's Numbers" gradient={G[0]} />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {statsLoading ? [...Array(4)].map((_,i) => <Skeleton key={i} className="h-28 rounded-2xl" />) : (
              <>
                <TodayCard title={t("dashboard.stats.todayPatients")} value={stats?.todayPatients??0} icon={Users}
                  trend={`${stats?.patientTrend??0}% vs yesterday`} trendUp={(stats?.patientTrend??0)>=0} gradient={G[0]} />
                <TodayCard title={t("dashboard.stats.todayRevenue")} value={`$${stats?.todayRevenue??"0.00"}`} icon={DollarSign}
                  trend={`${stats?.revenueTrend??0}% vs yesterday`} trendUp={(stats?.revenueTrend??0)>=0} gradient={G[1]} />
                <TodayCard title={t("dashboard.stats.activeOpd")} value={stats?.activeOpd??0} icon={Stethoscope} gradient={G[3]} />
                <TodayCard title={t("dashboard.stats.totalBills")} value={stats?.totalBills??0} icon={FileText} gradient={G[2]} />
              </>
            )}
          </div>
        </div>

        {/* 5 ── Quick Actions ────────────────────────────── */}
        <div data-testid="dashboard-quick-actions">
          <SectionHeading icon={Zap} label={t("dashboard.quickActions")} gradient={{ from:"#6366f1", to:"#8b5cf6" }} />
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {quickActions.map(a => <QuickBtn key={a.label} {...a} navigate={navigate} />)}
          </div>
        </div>

        {/* 6 ── Charts ───────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Revenue Area Chart */}
          <Card className="lg:col-span-2 rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-5 pt-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background:"linear-gradient(135deg,#6366f133,#8b5cf633)" }}>
                  <BarChart3 className="h-3.5 w-3.5 text-indigo-500" />
                </div>
                <CardTitle className="text-sm font-semibold">{t("dashboard.revenueChart")}</CardTitle>
              </div>
              <span className="text-[11px] text-muted-foreground px-2.5 py-1 rounded-full bg-muted">Last 7 days</span>
            </CardHeader>
            <CardContent className="px-3 pb-4 pt-3">
              {filteredRevenue?.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={filteredRevenue} margin={{ top:5,right:8,left:0,bottom:0 }}>
                    <defs>
                      <linearGradient id="rg2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%"   stopColor="#6366f1" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize:11,fill:"hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize:11,fill:"hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} tickFormatter={(v)=>`$${v}`} width={44} />
                    <Tooltip content={<RevenueTooltip />} />
                    <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2.5} fill="url(#rg2)"
                      dot={{ fill:"#6366f1",strokeWidth:0,r:3.5 }}
                      activeDot={{ fill:"#fff",stroke:"#6366f1",strokeWidth:2.5,r:5 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-52 gap-2">
                  <BarChart3 className="h-10 w-10 text-muted-foreground/25" />
                  <p className="text-sm text-muted-foreground">No revenue data yet</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Service Pie */}
          <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center gap-2.5 pb-0 px-5 pt-4">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background:"linear-gradient(135deg,#10b98133,#06b6d433)" }}>
                <PieChartIcon className="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <CardTitle className="text-sm font-semibold">{t("dashboard.serviceBreakdown")}</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5 pt-3">
              {serviceBreakdown?.length > 0 ? (
                <div className="space-y-3">
                  <ResponsiveContainer width="100%" height={150}>
                    <PieChart>
                      <Pie data={serviceBreakdown} cx="50%" cy="50%" innerRadius={38} outerRadius={62}
                        paddingAngle={4} dataKey="count" strokeWidth={3} stroke="hsl(var(--card))">
                        {serviceBreakdown.map((_:any,i:number) => <Cell key={i} fill={CHART_COLORS[i%CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background:"hsl(var(--card))",border:"1px solid hsl(var(--border))",borderRadius:"10px",fontSize:"12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2">
                    {serviceBreakdown.map((item:any,i:number) => (
                      <div key={item.name} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor:CHART_COLORS[i%CHART_COLORS.length] }} />
                          <span className="text-xs text-muted-foreground truncate">{item.name}</span>
                        </div>
                        <span className="text-xs font-bold tabular-nums">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-52 gap-2">
                  <PieChartIcon className="h-10 w-10 text-muted-foreground/25" />
                  <p className="text-xs text-muted-foreground">No services yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 7 ── Recent Visits ────────────────────────────── */}
        <Card className="rounded-2xl border-0 shadow-sm bg-card overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-0 px-5 pt-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background:"linear-gradient(135deg,#ec489933,#f43f5e33)" }}>
                <Heart className="h-3.5 w-3.5 text-pink-500" />
              </div>
              <CardTitle className="text-sm font-semibold">{t("dashboard.recentVisits")}</CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/opd")}
              data-testid="button-view-all-visits"
              className="text-xs font-medium text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 h-7 px-3">
              {t("dashboard.viewAll")} →
            </Button>
          </CardHeader>
          <CardContent className="px-5 pb-5 pt-3">
            {filteredVisits?.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredVisits.slice(0,6).map((visit:any, idx:number) => {
                  const sc = statusCfg[visit.status]||statusCfg.active;
                  const initials = (visit.patientName||"?").split(" ").map((n:string)=>n[0]).join("").slice(0,2).toUpperCase();
                  const grads = ["linear-gradient(135deg,#6366f1,#8b5cf6)","linear-gradient(135deg,#10b981,#06b6d4)","linear-gradient(135deg,#f59e0b,#f97316)","linear-gradient(135deg,#ec4899,#f43f5e)","linear-gradient(135deg,#06b6d4,#3b82f6)","linear-gradient(135deg,#8b5cf6,#ec4899)"];
                  return (
                    <div key={visit.id}
                      className="flex items-center gap-3 p-3 rounded-xl border border-border/60 hover:border-border hover:shadow-sm transition-all cursor-pointer group">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-sm"
                        style={{ background:grads[idx%grads.length] }}>
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate group-hover:text-indigo-500 transition-colors">{visit.patientName}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{visit.visitId}{visit.doctorName?` · Dr. ${visit.doctorName}`:""}</p>
                      </div>
                      <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ color:sc.color, background:sc.bg }}>{sc.label}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-36 gap-2">
                <Stethoscope className="h-10 w-10 text-muted-foreground/25" />
                <p className="text-sm text-muted-foreground">{t("dashboard.noRecentVisits")}</p>
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
