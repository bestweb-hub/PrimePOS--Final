import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Users, FileText, Stethoscope, Pill, Calendar,
  DollarSign, Clock, ShieldCheck, Sparkles,
  TrendingUp, TrendingDown, Zap, Package, ShoppingCart,
  CreditCard, Building2, Coins, Smartphone, Receipt,
  Wallet, BarChart3, PieChart as PieChartIcon, Heart,
  Clipboard, ArrowUpRight, ChevronRight, Activity,
} from "lucide-react";
import {
  ResponsiveContainer, PieChart, Pie, Cell,
  Area, AreaChart, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { useLocation } from "wouter";
import { useTranslation } from "@/i18n";
import { DateFilterBar, useDateFilter, isDateInRange } from "@/components/date-filter";

/* ─── constants ─────────────────────────────────────────── */
const PIE_COLORS = ["#6366f1","#10b981","#f59e0b","#ec4899","#06b6d4","#8b5cf6","#f97316"];
const PM_COLOR: Record<string,string> = {
  cash:"#10b981", aba:"#3b82f6", acleda:"#f59e0b",
  other_bank:"#64748b", card:"#8b5cf6",
  wechat:"#22c55e", gpay:"#06b6d4", bank_transfer:"#3b82f6",
};
const PM_ICON: Record<string,any> = {
  cash:Coins, aba:Building2, acleda:Building2,
  other_bank:Building2, card:CreditCard,
  wechat:Smartphone, gpay:Smartphone, bank_transfer:Building2,
};
const PM_LABEL: Record<string,string> = {
  cash:"Cash", aba:"ABA", acleda:"Acleda",
  other_bank:"Other Bank", card:"Card",
  wechat:"WeChat Pay", gpay:"GPay", bank_transfer:"Bank Transfer",
};

/* ─── small helpers ─────────────────────────────────────── */
function initials(name: string) {
  return name.split(" ").map(n => n[0]).join("").slice(0,2).toUpperCase();
}
function fmtMoney(v: string|number|undefined) {
  return `$${Number(v||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
}

/* ─── KPI card ──────────────────────────────────────────── */
function KpiCard({
  label, value, sub, icon: Icon,
  from, to, trend, trendUp,
}: {
  label:string; value:string|number; sub?:string; icon:any;
  from:string; to:string; trend?:string; trendUp?:boolean;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-4 text-white shadow-lg group"
      style={{ background:`linear-gradient(135deg,${from} 0%,${to} 100%)` }}
    >
      {/* glow blob */}
      <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full"
        style={{ background:"rgba(255,255,255,0.12)" }} />
      <div className="pointer-events-none absolute -bottom-8 -left-4 h-20 w-20 rounded-full"
        style={{ background:"rgba(255,255,255,0.06)" }} />

      <div className="relative z-10">
        <div className="flex items-start justify-between mb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
            <Icon className="h-4.5 w-4.5 text-white" />
          </div>
          {trend && (
            <div className="flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5">
              {trendUp
                ? <TrendingUp className="h-3 w-3 text-white/90" />
                : <TrendingDown className="h-3 w-3 text-white/90" />}
              <span className="text-[10px] font-bold text-white/90">{trend}</span>
            </div>
          )}
        </div>
        <p className="text-2xl font-bold tracking-tight leading-none mb-1">{value}</p>
        <p className="text-[10px] font-semibold text-white/55 uppercase tracking-widest">{label}</p>
        {sub && <p className="text-[11px] text-white/50 mt-1">{sub}</p>}
      </div>
    </div>
  );
}

/* ─── stat chip (today row) ─────────────────────────────── */
function StatChip({ label, value, icon: Icon, color }: {
  label:string; value:string|number; icon:any; color:string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-card px-4 py-3 shadow-sm">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ background:`${color}18` }}>
        <Icon className="h-4.5 w-4.5" style={{ color }} />
      </div>
      <div>
        <p className="text-lg font-bold leading-none">{value}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
      </div>
    </div>
  );
}

/* ─── section header ─────────────────────────────────────── */
function SH({ icon: Icon, title, color, action, onAction }: {
  icon:any; title:string; color:string; action?:string; onAction?:()=>void;
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-lg"
          style={{ background:`${color}22` }}>
          <Icon className="h-3.5 w-3.5" style={{ color }} />
        </div>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
      </div>
      {action && (
        <button onClick={onAction}
          className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors">
          {action} <ChevronRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

/* ─── custom tooltip ─────────────────────────────────────── */
function RevenueTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-card px-3.5 py-2.5 shadow-xl text-xs">
      <p className="font-semibold text-foreground mb-0.5">{label}</p>
      <p className="font-bold" style={{ color:"#6366f1" }}>
        {fmtMoney(payload[0].value)}
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN DASHBOARD
═══════════════════════════════════════════════════════════ */
export default function Dashboard() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const { datePeriod, setDatePeriod, customFromDate, setCustomFromDate,
    customToDate, setCustomToDate, monthYear, setMonthYear, dateRange } = useDateFilter();

  const { data: stats, isLoading: statsLoading } = useQuery<any>({ queryKey:["/api/dashboard/stats"] });
  const { data: recentVisits } = useQuery<any[]>({ queryKey:["/api/dashboard/recent-visits"] });
  const { data: revenueData } = useQuery<any[]>({ queryKey:["/api/dashboard/revenue-chart"] });
  const { data: serviceBD } = useQuery<any[]>({ queryKey:["/api/dashboard/service-breakdown"] });
  const { data: fin } = useQuery<any>({ queryKey:["/api/dashboard/financial-breakdown"] });

  const filteredVisits  = (recentVisits||[]).filter((v:any) => isDateInRange(v.date||v.visitDate, dateRange));
  const filteredRevenue = (revenueData||[]).filter((r:any) => isDateInRange(r.date, dateRange));

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const emoji    = hour < 12 ? "🌤️" : hour < 17 ? "☀️" : "🌙";

  const profitNum = Number(fin?.profit || 0);
  const profitPos = profitNum >= 0;

  const payBars  = (fin?.paymentBreakdown || []) as Array<{method:string;label:string;amount:number}>;
  const maxPay   = Math.max(...payBars.map(p => p.amount), 1);

  const STATUS_CFG: Record<string,{label:string;bg:string;color:string}> = {
    active:    { label:"Active",    color:"#10b981", bg:"#10b98115" },
    completed: { label:"Done",      color:"#6366f1", bg:"#6366f115" },
    cancelled: { label:"Cancelled", color:"#f43f5e", bg:"#f43f5e15" },
  };

  const QUICK_ACTIONS = [
    { label:"New Patient",   icon:Users,       path:"/register-patient", color:"#6366f1" },
    { label:"Create Bill",   icon:FileText,    path:"/billing",          color:"#10b981" },
    { label:"OPD Visit",     icon:Stethoscope, path:"/opd",              color:"#ec4899" },
    { label:"Appointment",   icon:Calendar,    path:"/appointments",     color:"#f59e0b" },
    { label:"Lab Tests",     icon:Clipboard,   path:"/lab-tests",        color:"#06b6d4" },
    { label:"Medicines",     icon:Pill,        path:"/medicines",        color:"#8b5cf6" },
  ];

  const AVATAR_GRADS = [
    "linear-gradient(135deg,#6366f1,#8b5cf6)",
    "linear-gradient(135deg,#10b981,#06b6d4)",
    "linear-gradient(135deg,#f59e0b,#f97316)",
    "linear-gradient(135deg,#ec4899,#f43f5e)",
    "linear-gradient(135deg,#06b6d4,#3b82f6)",
    "linear-gradient(135deg,#8b5cf6,#ec4899)",
  ];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 overflow-auto bg-muted/30">

        {/* ══ HERO STRIP ════════════════════════════════════ */}
        <div
          className="relative overflow-hidden px-6 py-5"
          style={{ background:"linear-gradient(135deg,#1e1b4b 0%,#312e81 40%,#4c1d95 70%,#5b21b6 100%)" }}
        >
          {/* decorative blobs */}
          <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full opacity-20"
            style={{ background:"radial-gradient(circle,#a78bfa,transparent 70%)" }} />
          <div className="pointer-events-none absolute -bottom-12 left-1/4 h-40 w-40 rounded-full opacity-10"
            style={{ background:"radial-gradient(circle,#34d399,transparent 70%)" }} />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {/* greeting */}
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-sm">{emoji}</span>
                <span className="text-indigo-300 text-xs font-medium">Dashboard Overview</span>
              </div>
              <h1 className="text-2xl font-extrabold text-white tracking-tight"
                data-testid="text-greeting">{greeting}</h1>
              <p className="text-indigo-300/70 text-xs mt-0.5">Here's what's happening at your clinic today</p>
            </div>

            {/* right badges */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* today stats inline */}
              {!statsLoading && stats && (
                <div className="hidden lg:flex items-center gap-2">
                  {[
                    { label:"Patients", value:stats.todayPatients, icon:Users,       color:"#a78bfa" },
                    { label:"Revenue",  value:`$${stats.todayRevenue}`, icon:DollarSign, color:"#34d399" },
                    { label:"OPD",      value:stats.activeOpd,     icon:Stethoscope,  color:"#fb923c" },
                  ].map(({ label, value, icon:Icon, color }) => (
                    <div key={label}
                      className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
                      <Icon className="h-3.5 w-3.5" style={{ color }} />
                      <span className="text-white text-xs font-semibold">{value}</span>
                      <span className="text-white/50 text-[10px]">{label}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
                <Clock className="h-3.5 w-3.5 text-indigo-300" />
                <span className="text-white text-xs font-medium">
                  {new Date().toLocaleDateString("en-US",{ weekday:"short", month:"short", day:"numeric" })}
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/15 px-3 py-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span className="text-emerald-200 text-xs font-medium">Online</span>
              </div>
            </div>
          </div>
        </div>

        {/* ══ BODY ══════════════════════════════════════════ */}
        <div className="p-4 md:p-5 space-y-4">

          {/* date filter */}
          <DateFilterBar
            datePeriod={datePeriod} setDatePeriod={setDatePeriod}
            customFromDate={customFromDate} setCustomFromDate={setCustomFromDate}
            customToDate={customToDate} setCustomToDate={setCustomToDate}
            monthYear={monthYear} setMonthYear={setMonthYear}
            dateRange={dateRange}
          />

          {/* ── KPI ROW ───────────────────────────────────── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" data-testid="dashboard-stats-grid">
            <KpiCard label="Total Sales"       value={fmtMoney(fin?.totalSales)}
              sub="All-time revenue"       icon={Receipt}
              from="#059669" to="#0891b2"
              trend={`${stats?.revenueTrend??0}%`} trendUp={(stats?.revenueTrend??0)>=0} />
            <KpiCard label="Net Profit"
              value={`${profitPos?"+":"-"}${fmtMoney(Math.abs(profitNum))}`}
              sub={profitPos?"Surplus":"Loss period"} icon={TrendingUp}
              from={profitPos?"#6366f1":"#f43f5e"} to={profitPos?"#8b5cf6":"#ec4899"} />
            <KpiCard label="Total Expenses"    value={fmtMoney(fin?.totalExpenses)}
              sub="Operating costs"        icon={Wallet}
              from="#f59e0b" to="#ef4444" />
            <KpiCard label="Staff Salary"      value={fmtMoney(fin?.totalSalary)}
              sub="Total paid out"         icon={Users}
              from="#0ea5e9" to="#6366f1" />
            <KpiCard label="Medicine Purchase" value={fmtMoney(fin?.totalMedicinePurchase)}
              sub="Purchase cost"          icon={ShoppingCart}
              from="#8b5cf6" to="#ec4899" />
          </div>

          {/* ── CHARTS ROW ────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

            {/* Revenue Area Chart */}
            <div className="lg:col-span-2 rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-5 pt-4 pb-1">
                <SH icon={BarChart3} title="Revenue Trend" color="#6366f1" />
                <span className="text-[10px] font-semibold text-muted-foreground bg-muted px-2.5 py-1 rounded-full -mt-3">
                  Last 7 days
                </span>
              </div>
              <div className="px-2 pb-4">
                {filteredRevenue?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={filteredRevenue} margin={{ top:5, right:10, left:0, bottom:0 }}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%"   stopColor="#6366f1" stopOpacity={0.5} />
                          <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))"
                        strokeOpacity={0.3} vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize:11, fill:"hsl(var(--muted-foreground))" }}
                        tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize:11, fill:"hsl(var(--muted-foreground))" }}
                        tickLine={false} axisLine={false}
                        tickFormatter={v => `$${v}`} width={46} />
                      <Tooltip content={<RevenueTooltip />} />
                      <Area type="monotone" dataKey="revenue"
                        stroke="#6366f1" strokeWidth={2.5} fill="url(#revGrad)"
                        dot={{ fill:"#6366f1", strokeWidth:0, r:4 }}
                        activeDot={{ fill:"#fff", stroke:"#6366f1", strokeWidth:2.5, r:5.5 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex flex-col items-center justify-center h-52 gap-2">
                    <BarChart3 className="h-10 w-10 text-muted-foreground/20" />
                    <p className="text-sm text-muted-foreground">No revenue data yet</p>
                  </div>
                )}
              </div>
            </div>

            {/* Service Breakdown Donut */}
            <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
              <div className="px-5 pt-4 pb-1">
                <SH icon={PieChartIcon} title="Service Breakdown" color="#10b981" />
              </div>
              <div className="px-4 pb-4">
                {serviceBD?.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height={165}>
                      <PieChart>
                        <Pie data={serviceBD} cx="50%" cy="50%"
                          innerRadius={42} outerRadius={68}
                          paddingAngle={3} dataKey="count"
                          strokeWidth={3} stroke="hsl(var(--card))">
                          {serviceBD.map((_:any, i:number) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background:"hsl(var(--card))",
                            border:"1px solid hsl(var(--border))",
                            borderRadius:"10px", fontSize:"12px",
                          }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-2 mt-1">
                      {serviceBD.map((item:any, i:number) => (
                        <div key={item.name} className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="h-2 w-2 rounded-full shrink-0"
                              style={{ background:PIE_COLORS[i%PIE_COLORS.length] }} />
                            <span className="text-xs text-muted-foreground truncate">{item.name}</span>
                          </div>
                          <span className="text-xs font-bold tabular-nums ml-2">{item.count}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-52 gap-2">
                    <PieChartIcon className="h-10 w-10 text-muted-foreground/20" />
                    <p className="text-xs text-muted-foreground">No service data yet</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── MIDDLE ROW: Payment + Stock + Today ───────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

            {/* Payment Method Breakdown */}
            <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
              <div className="px-5 pt-4 pb-1">
                <SH icon={CreditCard} title="Payment Methods" color="#8b5cf6" />
              </div>
              <div className="px-5 pb-5">
                {payBars.length > 0 ? (
                  <div className="space-y-3.5">
                    {payBars.map(p => {
                      const Icon = PM_ICON[p.method] || Wallet;
                      const color = PM_COLOR[p.method] || "#6366f1";
                      const pct = Math.round((p.amount / maxPay) * 100);
                      return (
                        <div key={p.method}>
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <div className="flex h-6 w-6 items-center justify-center rounded-md"
                                style={{ background:`${color}20` }}>
                                <Icon className="h-3.5 w-3.5" style={{ color }} />
                              </div>
                              <span className="text-xs font-medium">{PM_LABEL[p.method]||p.label}</span>
                            </div>
                            <span className="text-xs font-bold tabular-nums" style={{ color }}>
                              ${p.amount.toFixed(2)}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full transition-all duration-700"
                              style={{ width:`${pct}%`, background:`linear-gradient(90deg,${color}99,${color})` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-28 gap-2">
                    <CreditCard className="h-8 w-8 text-muted-foreground/20" />
                    <p className="text-xs text-muted-foreground">No payment data yet</p>
                  </div>
                )}
              </div>
            </div>

            {/* Stock & Medicine */}
            <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
              <div className="px-5 pt-4 pb-1">
                <SH icon={Package} title="Stock & Medicine" color="#f59e0b" />
              </div>
              <div className="px-5 pb-5">
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { label:"Stock Value",      value:fmtMoney(fin?.stockCost),         color:"#8b5cf6", icon:Package },
                    { label:"Stock Units",       value:fin?.stockUnits??0,               color:"#06b6d4", icon:Pill },
                    { label:"Units Sold",        value:fin?.medicineSalesQty??0,         color:"#10b981", icon:ArrowUpRight },
                    { label:"Sales Value",       value:fmtMoney(fin?.medicineSalesValue),color:"#f59e0b", icon:Receipt },
                  ].map(({ label, value, color, icon:Icon }) => (
                    <div key={label}
                      className="rounded-xl border border-border/40 p-3"
                      style={{ background:`${color}08` }}>
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg mb-2"
                        style={{ background:`${color}22` }}>
                        <Icon className="h-3.5 w-3.5" style={{ color }} />
                      </div>
                      <p className="text-lg font-bold tabular-nums leading-none" style={{ color }}>{value}</p>
                      <p className="text-[11px] text-muted-foreground mt-1">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Today's Numbers + Quick Actions */}
            <div className="space-y-3">
              {/* today stats */}
              <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
                <div className="px-5 pt-4 pb-1">
                  <SH icon={Activity} title="Today's Numbers" color="#ec4899" />
                </div>
                <div className="grid grid-cols-2 gap-2 px-5 pb-4">
                  {statsLoading ? [...Array(4)].map((_,i)=><Skeleton key={i} className="h-14 rounded-xl" />) : (
                    <>
                      {[
                        { label:"Patients",   value:stats?.todayPatients??0,         color:"#6366f1", icon:Users       },
                        { label:"Revenue",    value:`$${stats?.todayRevenue??"0"}`,  color:"#10b981", icon:DollarSign  },
                        { label:"Active OPD", value:stats?.activeOpd??0,             color:"#ec4899", icon:Stethoscope },
                        { label:"Bills",      value:stats?.totalBills??0,            color:"#f59e0b", icon:FileText    },
                      ].map(({ label, value, color, icon:Icon }) => (
                        <div key={label} className="rounded-xl border border-border/40 p-2.5"
                          style={{ background:`${color}08` }}>
                          <Icon className="h-4 w-4 mb-1.5" style={{ color }} />
                          <p className="text-base font-bold tabular-nums leading-none" style={{ color }}>{value}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>

              {/* quick actions */}
              <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
                <div className="px-5 pt-4 pb-2">
                  <SH icon={Zap} title="Quick Actions" color="#f59e0b" />
                </div>
                <div className="grid grid-cols-3 gap-1.5 px-5 pb-4" data-testid="dashboard-quick-actions">
                  {QUICK_ACTIONS.map(({ label, icon:Icon, path, color }) => (
                    <button key={label} onClick={() => navigate(path)}
                      className="group flex flex-col items-center gap-1.5 rounded-xl border border-border/50 p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-border bg-card">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110"
                        style={{ background:`${color}18` }}>
                        <Icon className="h-4 w-4" style={{ color }} />
                      </div>
                      <p className="text-[10px] font-semibold text-muted-foreground text-center leading-tight">{label}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ── RECENT VISITS ─────────────────────────────── */}
          <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-4 pb-3">
              <SH icon={Heart} title="Recent Visits" color="#ec4899" />
              <button onClick={() => navigate("/opd")}
                data-testid="button-view-all-visits"
                className="flex items-center gap-1 text-[11px] font-semibold text-indigo-500 hover:text-indigo-600 transition-colors -mt-3">
                View All <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            {filteredVisits?.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-t border-border/50 bg-muted/40">
                      <th className="px-5 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Patient</th>
                      <th className="px-3 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-widest hidden sm:table-cell">Visit ID</th>
                      <th className="px-3 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-widest hidden md:table-cell">Doctor</th>
                      <th className="px-3 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-widest hidden lg:table-cell">Diagnosis</th>
                      <th className="px-5 py-2.5 text-right text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVisits.slice(0, 6).map((v:any, idx:number) => {
                      const sc = STATUS_CFG[v.status] || STATUS_CFG.active;
                      return (
                        <tr key={v.id}
                          className="border-t border-border/40 hover:bg-muted/30 transition-colors cursor-pointer">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                                style={{ background:AVATAR_GRADS[idx % AVATAR_GRADS.length] }}>
                                {initials(v.patientName||"?")}
                              </div>
                              <span className="font-semibold text-sm">{v.patientName}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 hidden sm:table-cell">
                            <span className="text-xs text-muted-foreground font-mono">{v.visitId}</span>
                          </td>
                          <td className="px-3 py-3 hidden md:table-cell">
                            <span className="text-xs text-muted-foreground">{v.doctorName ? `Dr. ${v.doctorName.replace("Dr. ","")}` : "—"}</span>
                          </td>
                          <td className="px-3 py-3 hidden lg:table-cell">
                            <span className="text-xs text-muted-foreground truncate max-w-[200px] block">{v.diagnosis||"—"}</span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                              style={{ color:sc.color, background:sc.bg }}>
                              {sc.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-36 gap-2 px-5 pb-5">
                <Stethoscope className="h-10 w-10 text-muted-foreground/20" />
                <p className="text-sm text-muted-foreground">No recent visits</p>
              </div>
            )}
          </div>

        </div>{/* /body */}
      </div>{/* /scroll */}
    </div>
  );
}

/* local constant used in table rows */
const AVATAR_GRADS = [
  "linear-gradient(135deg,#6366f1,#8b5cf6)",
  "linear-gradient(135deg,#10b981,#06b6d4)",
  "linear-gradient(135deg,#f59e0b,#f97316)",
  "linear-gradient(135deg,#ec4899,#f43f5e)",
  "linear-gradient(135deg,#06b6d4,#3b82f6)",
  "linear-gradient(135deg,#8b5cf6,#ec4899)",
];
