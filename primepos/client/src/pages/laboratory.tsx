import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { getApiUrl } from "@/lib/queryClient";
import {
  TestTubes, FlaskConical, ClipboardList, Barcode,
  Clock, Ruler, AlertTriangle, FileText, Package,
  DollarSign, Search, Plus, CheckCircle2, XCircle,
  AlertCircle, ChevronRight, RefreshCw, Beaker, TrendingUp,
} from "lucide-react";

// ── Feature card data (exact match to image) ───────────────────────────────

const FEATURES = [
  { icon: ClipboardList, title: "Lab test order",          sub: "CBC, LFT, RFT, HbA1c, culture — from doctor or walk-in", color: "#f59e0b", tab: "orders" },
  { icon: Package,       title: "Test package / panel",    sub: 'Select "Full Body Checkup" — 12 tests ordered at once',   color: "#10b981", tab: "orders" },
  { icon: TestTubes,     title: "Sample collection log",   sub: "Sample type, time, collector name — all recorded",        color: "#6366f1", tab: "samples" },
  { icon: Barcode,       title: "Barcode label per sample",sub: "Label on each tube — no sample mix-up possible",          color: "#0ea5e9", tab: "samples" },
  { icon: Clock,         title: "TAT tracking",            sub: "Time from order to result — alert if delayed",            color: "#8b5cf6", tab: "results" },
  { icon: Ruler,         title: "Result entry with reference range", sub: "Normal range shown beside each result automatically", color: "#ec4899", tab: "results" },
  { icon: AlertTriangle, title: "HIGH / LOW / NORMAL auto flag", sub: "Abnormal results flagged automatically by system",  color: "#ef4444", tab: "results" },
  { icon: FileText,      title: "Lab report print — abnormals in red", sub: "Formatted A4 PDF — out-of-range values shown in red", color: "#f97316", tab: "reports" },
  { icon: Beaker,        title: "Lab reagent & supply inventory", sub: "Stock of chemicals and consumables with expiry tracking", color: "#14b8a6", tab: "inventory" },
  { icon: DollarSign,    title: "Lab billing",             sub: "Per test or package pricing, invoice, receipt",           color: "#22c55e", tab: "billing" },
] as const;

const COMMON_TESTS = [
  { name: "CBC (Complete Blood Count)", category: "Hematology", tat: "2h", price: 12 },
  { name: "LFT (Liver Function Test)", category: "Biochemistry", tat: "3h", price: 18 },
  { name: "RFT (Renal Function Test)", category: "Biochemistry", tat: "3h", price: 16 },
  { name: "HbA1c (Glycated Hemoglobin)", category: "Endocrinology", tat: "4h", price: 22 },
  { name: "Blood Culture", category: "Microbiology", tat: "24h", price: 35 },
  { name: "Urine R/M", category: "Urinalysis", tat: "1h", price: 8 },
  { name: "Lipid Profile", category: "Biochemistry", tat: "4h", price: 20 },
  { name: "Thyroid Profile (T3/T4/TSH)", category: "Endocrinology", tat: "4h", price: 28 },
  { name: "Blood Glucose (FBS/RBS)", category: "Biochemistry", tat: "1h", price: 6 },
  { name: "Serum Creatinine", category: "Biochemistry", tat: "2h", price: 10 },
  { name: "Uric Acid", category: "Biochemistry", tat: "2h", price: 10 },
  { name: "Electrolytes (Na/K/Cl)", category: "Biochemistry", tat: "2h", price: 15 },
];

const PANELS = [
  { name: "Full Body Checkup", tests: 12, price: 85, popular: true },
  { name: "Cardiac Panel", tests: 6, price: 55, popular: true },
  { name: "Diabetic Panel", tests: 5, price: 40, popular: false },
  { name: "Liver Panel", tests: 4, price: 38, popular: false },
  { name: "Kidney Panel", tests: 5, price: 42, popular: false },
  { name: "Thyroid Panel", tests: 3, price: 45, popular: true },
];

const REAGENTS = [
  { name: "CBC Reagent Pack", qty: 48, unit: "packs", expiry: "2026-12-31", low: false },
  { name: "HbA1c Calibrator", qty: 3, unit: "kits", expiry: "2026-09-15", low: true },
  { name: "Glucose Reagent", qty: 120, unit: "ml", expiry: "2026-08-01", low: false },
  { name: "Creatinine Reagent", qty: 8, unit: "bottles", expiry: "2026-11-20", low: false },
  { name: "Blood Culture Bottles", qty: 6, unit: "bottles", expiry: "2026-07-10", low: true },
  { name: "Urine Strips (10-par)", qty: 200, unit: "strips", expiry: "2027-01-15", low: false },
];

function statusBadge(status: string) {
  const map: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700 border-amber-200",
    ordered: "bg-blue-100 text-blue-700 border-blue-200",
    in_progress: "bg-indigo-100 text-indigo-700 border-indigo-200",
    completed: "bg-emerald-100 text-emerald-700 border-emerald-200",
    delivered: "bg-green-100 text-green-700 border-green-200",
    cancelled: "bg-red-100 text-red-700 border-red-200",
  };
  return map[status] ?? "bg-muted text-muted-foreground";
}

function flagBadge(flag?: string) {
  if (flag === "HIGH") return "bg-red-100 text-red-700 border border-red-200";
  if (flag === "LOW") return "bg-blue-100 text-blue-700 border border-blue-200";
  return "bg-emerald-100 text-emerald-700 border border-emerald-200";
}

export default function LaboratoryPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [orderForm, setOrderForm] = useState({ patientName: "", testName: "", sampleType: "Blood", priority: "routine" });

  const { data: labData, isLoading } = useQuery<{ items: any[]; total: number }>({
    queryKey: ["/api/lab-tests-paginated", search],
    queryFn: async () => {
      const r = await fetch(getApiUrl(`/api/lab-tests-paginated?limit=30&page=1${search ? `&search=${encodeURIComponent(search)}` : ""}`), { credentials: "include" });
      if (!r.ok) return { items: [], total: 0 };
      return r.json();
    },
  });

  const { data: stats } = useQuery<any>({
    queryKey: ["/api/lab-tests-stats"],
    queryFn: async () => {
      const r = await fetch(getApiUrl("/api/lab-tests-stats"), { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
  });

  const labs = labData?.items ?? [];
  const total = labData?.total ?? 0;

  const pending = labs.filter(l => l.status === "pending" || l.status === "ordered" || l.status === "in_progress").length;
  const completed = labs.filter(l => l.status === "completed" || l.status === "delivered").length;

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Laboratory"
        description="Full test lifecycle management"
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries()}>
              <RefreshCw className="h-4 w-4 mr-1" /> Refresh
            </Button>
            <Button size="sm" onClick={() => setActiveTab("orders")}>
              <Plus className="h-4 w-4 mr-1" /> New Lab Order
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-auto p-4 space-y-4">

        {/* ── Amber Banner ── */}
        <div className="relative overflow-hidden rounded-2xl p-4 md:p-5 text-white shadow-lg"
          style={{ background: "linear-gradient(135deg,#f59e0b 0%,#d97706 50%,#b45309 100%)" }}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="pointer-events-none absolute right-20 bottom-0 h-28 w-28 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 shrink-0">
              <FlaskConical className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">Laboratory</h2>
              <p className="text-white/70 text-xs">Full test lifecycle management</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: "Total Orders",     value: total },
              { label: "Pending / Active", value: pending, highlight: pending > 0 },
              { label: "Completed",        value: completed },
              { label: "Test Types",       value: COMMON_TESTS.length },
              { label: "Panels",           value: PANELS.length },
            ].map(s => (
              <div key={s.label} className={`rounded-xl p-2.5 text-center ${s.highlight ? "bg-red-400/30" : "bg-white/10"}`}>
                <p className="text-xl font-bold">{s.value}</p>
                <p className="text-[10px] text-white/70 leading-tight">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 10 Feature Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {FEATURES.map(({ icon: Icon, title, sub, color, tab }) => (
            <button
              key={title}
              onClick={() => setActiveTab(tab)}
              className="flex items-start gap-3 rounded-xl border border-border/60 p-4 text-left hover:shadow-md transition-all hover:-translate-y-0.5 bg-card"
              style={{ borderLeftColor: color, borderLeftWidth: "3px" }}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                <Icon className="h-4.5 w-4.5" style={{ color }} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">{title}</p>
                <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{sub}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground/40" />
            </button>
          ))}
        </div>

        {/* ── Tabs ── */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="h-9 w-full justify-start gap-0.5 rounded-xl overflow-x-auto">
            <TabsTrigger value="overview"   className="rounded-lg text-xs gap-1.5"><FlaskConical  className="h-3.5 w-3.5" /> Overview</TabsTrigger>
            <TabsTrigger value="orders"     className="rounded-lg text-xs gap-1.5"><ClipboardList className="h-3.5 w-3.5" /> Orders</TabsTrigger>
            <TabsTrigger value="samples"    className="rounded-lg text-xs gap-1.5"><TestTubes     className="h-3.5 w-3.5" /> Samples</TabsTrigger>
            <TabsTrigger value="results"    className="rounded-lg text-xs gap-1.5"><Ruler         className="h-3.5 w-3.5" /> Results</TabsTrigger>
            <TabsTrigger value="reports"    className="rounded-lg text-xs gap-1.5"><FileText      className="h-3.5 w-3.5" /> Reports</TabsTrigger>
            <TabsTrigger value="inventory"  className="rounded-lg text-xs gap-1.5"><Beaker        className="h-3.5 w-3.5" /> Inventory</TabsTrigger>
            <TabsTrigger value="billing"    className="rounded-lg text-xs gap-1.5"><DollarSign    className="h-3.5 w-3.5" /> Billing</TabsTrigger>
          </TabsList>

          {/* ── Overview ── */}
          <TabsContent value="overview" className="mt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {FEATURES.map(({ icon: Icon, title, sub, color, tab }) => (
                <Card key={title} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => setActiveTab(tab)}>
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
                      <Icon className="h-5 w-5" style={{ color }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{sub}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ── Orders ── */}
          <TabsContent value="orders" className="mt-3 space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Quick order form */}
              <Card className="border-amber-200 dark:border-amber-800 lg:col-span-1">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                    <Plus className="h-3.5 w-3.5" /> New Lab Order
                  </p>
                  <div className="space-y-2">
                    <div>
                      <Label className="text-[11px]">Patient Name</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="Search patient…" value={orderForm.patientName}
                        onChange={e => setOrderForm(f => ({ ...f, patientName: e.target.value }))} />
                    </div>
                    <div>
                      <Label className="text-[11px]">Test / Panel</Label>
                      <Select value={orderForm.testName} onValueChange={v => setOrderForm(f => ({ ...f, testName: v }))}>
                        <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select test…" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_panel" disabled className="text-[10px] font-bold text-muted-foreground">── Panels ──</SelectItem>
                          {PANELS.map(p => <SelectItem key={p.name} value={p.name} className="text-xs">{p.name} ({p.tests} tests)</SelectItem>)}
                          <SelectItem value="_test" disabled className="text-[10px] font-bold text-muted-foreground">── Individual Tests ──</SelectItem>
                          {COMMON_TESTS.map(t => <SelectItem key={t.name} value={t.name} className="text-xs">{t.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-[11px]">Sample Type</Label>
                      <Select value={orderForm.sampleType} onValueChange={v => setOrderForm(f => ({ ...f, sampleType: v }))}>
                        <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["Blood", "Urine", "Stool", "Swab", "Sputum", "CSF", "Other"].map(s => (
                            <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-[11px]">Priority</Label>
                      <Select value={orderForm.priority} onValueChange={v => setOrderForm(f => ({ ...f, priority: v }))}>
                        <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="routine" className="text-xs">Routine</SelectItem>
                          <SelectItem value="urgent" className="text-xs">Urgent</SelectItem>
                          <SelectItem value="stat" className="text-xs">STAT (Immediate)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button className="w-full h-8 text-xs bg-amber-500 hover:bg-amber-600 text-white"
                      onClick={() => {
                        if (!orderForm.patientName || !orderForm.testName) {
                          toast({ title: "Fill patient and test", variant: "destructive" }); return;
                        }
                        toast({ title: "Lab order created", description: `${orderForm.testName} for ${orderForm.patientName}` });
                        setOrderForm({ patientName: "", testName: "", sampleType: "Blood", priority: "routine" });
                      }}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Place Order
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Common tests list */}
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Common Tests & Panels</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PANELS.map(p => (
                      <div key={p.name} className="flex items-center justify-between rounded-lg border p-2.5 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 transition-colors">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold">{p.name}</p>
                            {p.popular && <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100">Popular</Badge>}
                          </div>
                          <p className="text-[10px] text-muted-foreground">{p.tests} tests</p>
                        </div>
                        <p className="text-sm font-bold text-amber-600">${p.price}</p>
                      </div>
                    ))}
                  </div>
                  <Separator className="my-3" />
                  <div className="space-y-1.5">
                    {COMMON_TESTS.slice(0, 6).map(t => (
                      <div key={t.name} className="flex items-center gap-2 rounded-lg p-2 hover:bg-muted/30 transition-colors">
                        <FlaskConical className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span className="text-xs flex-1">{t.name}</span>
                        <Badge variant="outline" className="text-[9px]">{t.category}</Badge>
                        <span className="text-[10px] text-muted-foreground">{t.tat}</span>
                        <span className="text-xs font-bold text-amber-600">${t.price}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Existing orders from DB */}
            <div>
              <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                <p className="text-xs font-semibold">Lab Orders ({total})</p>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input className="pl-8 h-7 text-xs w-52" placeholder="Search orders…" value={search} onChange={e => setSearch(e.target.value)} />
                </div>
              </div>
              {isLoading ? (
                <p className="text-xs text-center py-8 text-muted-foreground">Loading…</p>
              ) : labs.length === 0 ? (
                <div className="flex flex-col items-center py-10 border rounded-xl bg-muted/10">
                  <FlaskConical className="h-10 w-10 text-amber-200 mb-2" />
                  <p className="text-sm font-medium">No lab orders yet</p>
                  <p className="text-xs text-muted-foreground">Place your first order using the form above</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {labs.map((l: any) => (
                    <div key={l.id} className="flex items-center gap-3 rounded-xl border p-3 hover:bg-muted/20 transition-colors">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/30">
                        <FlaskConical className="h-4 w-4 text-amber-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{l.testName || l.name}</p>
                        <p className="text-[10px] text-muted-foreground">{l.patientName || "—"} · {l.sampleType || "Blood"}</p>
                      </div>
                      <Badge className={`text-[9px] border ${statusBadge(l.status)}`}>{l.status || "pending"}</Badge>
                      {l.result && (
                        <Badge className={`text-[9px] ${flagBadge(l.resultFlag)}`}>{l.resultFlag || "NORMAL"}</Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── Samples ── */}
          <TabsContent value="samples" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><TestTubes className="h-4 w-4 text-indigo-500" /> Sample Collection Log</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                { id: "SMP-001", patient: "James Wilson",  test: "CBC",         type: "Blood (EDTA)", collector: "Lab Tech A", time: "08:15", barcode: "BC00123", status: "collected" },
                { id: "SMP-002", patient: "Maria Garcia",  test: "Urine R/M",   type: "Urine (Mid-stream)", collector: "Lab Tech B", time: "09:30", barcode: "BC00124", status: "collected" },
                { id: "SMP-003", patient: "Robert Chen",   test: "Blood Culture",type: "Blood (Aerobic)", collector: "Lab Tech A", time: "10:45", barcode: "BC00125", status: "processing" },
                { id: "SMP-004", patient: "Lisa Thompson", test: "HbA1c",       type: "Blood (EDTA)", collector: "Lab Tech C", time: "11:00", barcode: "BC00126", status: "collected" },
                { id: "SMP-005", patient: "Ahmed Hassan",  test: "Lipid Profile",type: "Blood (SST)", collector: "Lab Tech B", time: "11:30", barcode: "BC00127", status: "pending" },
              ].map(s => (
                <Card key={s.id}>
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-muted-foreground">{s.id}</span>
                      <Badge className={`text-[9px] border ${s.status === "collected" ? "bg-emerald-100 text-emerald-700 border-emerald-200" : s.status === "processing" ? "bg-indigo-100 text-indigo-700 border-indigo-200" : "bg-amber-100 text-amber-700 border-amber-200"}`}>
                        {s.status}
                      </Badge>
                    </div>
                    <p className="text-xs font-semibold">{s.patient}</p>
                    <p className="text-[11px] text-amber-600 font-medium">{s.test}</p>
                    <div className="grid grid-cols-2 gap-1 text-[10px] text-muted-foreground">
                      <span>Type: {s.type}</span>
                      <span>Time: {s.time}</span>
                      <span className="col-span-2">Collector: {s.collector}</span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg bg-muted/40 p-1.5">
                      <Barcode className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-mono text-[10px] font-bold">{s.barcode}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ── Results ── */}
          <TabsContent value="results" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Ruler className="h-4 w-4 text-pink-500" /> Result Entry with Reference Ranges & Auto-Flag</p>
            <div className="space-y-3">
              {[
                { patient: "James Wilson", test: "CBC", date: "Today 10:30", results: [
                  { param: "Hemoglobin",  val: "13.2", unit: "g/dL",   ref: "13.0–17.0", flag: "NORMAL" },
                  { param: "WBC",         val: "11.5", unit: "×10³/µL", ref: "4.5–11.0",  flag: "HIGH" },
                  { param: "Platelets",   val: "185",  unit: "×10³/µL", ref: "150–400",   flag: "NORMAL" },
                  { param: "Hematocrit",  val: "39.5", unit: "%",       ref: "40–52",     flag: "LOW" },
                ]},
                { patient: "Maria Garcia", test: "LFT", date: "Today 11:00", results: [
                  { param: "ALT (SGPT)",  val: "28",   unit: "U/L", ref: "7–56",     flag: "NORMAL" },
                  { param: "AST (SGOT)",  val: "72",   unit: "U/L", ref: "10–40",    flag: "HIGH" },
                  { param: "Total Bilirubin", val: "0.8", unit: "mg/dL", ref: "0.2–1.2", flag: "NORMAL" },
                ]},
              ].map(r => (
                <Card key={r.patient}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-xs font-bold">{r.patient}</p>
                        <p className="text-[11px] text-amber-600 font-medium">{r.test} · {r.date}</p>
                      </div>
                      <div className="flex gap-1">
                        {r.results.some(x => x.flag === "HIGH") && <Badge className="text-[9px] bg-red-100 text-red-700 border border-red-200">HIGH values</Badge>}
                        {r.results.some(x => x.flag === "LOW") && <Badge className="text-[9px] bg-blue-100 text-blue-700 border border-blue-200">LOW values</Badge>}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-4 gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wide border-b pb-1.5">
                        <span>Parameter</span><span>Value</span><span>Reference</span><span>Flag</span>
                      </div>
                      {r.results.map(res => (
                        <div key={res.param} className={`grid grid-cols-4 gap-2 text-xs rounded-lg p-1.5 ${res.flag !== "NORMAL" ? "bg-red-50/50 dark:bg-red-950/10" : ""}`}>
                          <span className="font-medium">{res.param}</span>
                          <span className={`font-bold ${res.flag === "HIGH" ? "text-red-600" : res.flag === "LOW" ? "text-blue-600" : "text-foreground"}`}>
                            {res.val} {res.unit}
                          </span>
                          <span className="text-muted-foreground">{res.ref}</span>
                          <Badge className={`text-[9px] w-fit ${flagBadge(res.flag)}`}>{res.flag}</Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ── Reports ── */}
          <TabsContent value="reports" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><FileText className="h-4 w-4 text-orange-500" /> Lab Reports — Abnormals in Red</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { patient: "James Wilson", tests: "CBC", date: "Today", abnormals: 2, status: "ready" },
                { patient: "Maria Garcia", tests: "LFT", date: "Today", abnormals: 1, status: "ready" },
                { patient: "Robert Chen", tests: "Blood Culture", date: "Yesterday", abnormals: 0, status: "pending" },
                { patient: "Ahmed Hassan", tests: "Lipid Profile", date: "Yesterday", abnormals: 0, status: "in_progress" },
              ].map(r => (
                <Card key={r.patient}>
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${r.status === "ready" ? "bg-emerald-100 dark:bg-emerald-950/30" : "bg-muted"}`}>
                      <FileText className={`h-5 w-5 ${r.status === "ready" ? "text-emerald-600" : "text-muted-foreground"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold">{r.patient}</p>
                      <p className="text-[11px] text-muted-foreground">{r.tests} · {r.date}</p>
                      {r.abnormals > 0 && (
                        <p className="text-[10px] text-red-600 font-medium flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="h-3 w-3" /> {r.abnormals} abnormal value{r.abnormals > 1 ? "s" : ""}
                        </p>
                      )}
                    </div>
                    {r.status === "ready" ? (
                      <Button size="sm" variant="outline" className="h-7 text-[10px] shrink-0">Print PDF</Button>
                    ) : (
                      <Badge className={`text-[9px] border ${statusBadge(r.status)}`}>{r.status}</Badge>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
            <Card className="border-dashed">
              <CardContent className="p-4 text-center">
                <FileText className="h-8 w-8 text-orange-200 mx-auto mb-2" />
                <p className="text-sm font-medium">A4 PDF Reports</p>
                <p className="text-xs text-muted-foreground">Formatted lab report with patient details, results table, and out-of-range values highlighted in red</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Inventory ── */}
          <TabsContent value="inventory" className="mt-3 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs font-semibold flex items-center gap-1.5"><Beaker className="h-4 w-4 text-teal-500" /> Lab Reagent & Supply Inventory</p>
              <div className="flex gap-1.5">
                {REAGENTS.filter(r => r.low).length > 0 && (
                  <Badge className="text-[10px] bg-amber-100 text-amber-700 border-amber-200">
                    <AlertTriangle className="h-3 w-3 mr-1" /> {REAGENTS.filter(r => r.low).length} low stock
                  </Badge>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {REAGENTS.map(r => (
                <Card key={r.name} className={r.low ? "border-amber-300 dark:border-amber-700" : ""}>
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold leading-tight">{r.name}</p>
                      {r.low ? (
                        <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 shrink-0">Low Stock</Badge>
                      ) : (
                        <Badge className="text-[9px] bg-emerald-100 text-emerald-700 border-emerald-200 shrink-0">OK</Badge>
                      )}
                    </div>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-xl font-bold">{r.qty} <span className="text-xs font-normal text-muted-foreground">{r.unit}</span></p>
                        <p className="text-[10px] text-muted-foreground">Expiry: {r.expiry}</p>
                      </div>
                      {r.low && <AlertTriangle className="h-5 w-5 text-amber-500" />}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ── Billing ── */}
          <TabsContent value="billing" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><DollarSign className="h-4 w-4 text-emerald-500" /> Lab Billing — Per Test / Package Pricing</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Individual Test Pricing</p>
                  <div className="space-y-1.5">
                    {COMMON_TESTS.map(t => (
                      <div key={t.name} className="flex items-center justify-between py-1 border-b last:border-0">
                        <div>
                          <p className="text-xs font-medium">{t.name}</p>
                          <p className="text-[10px] text-muted-foreground">{t.category} · TAT: {t.tat}</p>
                        </div>
                        <span className="text-sm font-bold text-emerald-600">${t.price}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Package / Panel Pricing</p>
                  <div className="space-y-2">
                    {PANELS.map(p => (
                      <div key={p.name} className="flex items-center justify-between rounded-lg border p-2.5">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold">{p.name}</p>
                            {p.popular && <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100">Popular</Badge>}
                          </div>
                          <p className="text-[10px] text-muted-foreground">{p.tests} tests included</p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-emerald-600">${p.price}</p>
                          <p className="text-[10px] text-muted-foreground">
                            ${(p.price / p.tests).toFixed(0)}/test avg
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
