import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  Activity, Heart, Wind, Camera, TrendingUp, DollarSign,
  Plus, ChevronRight, RefreshCw, FileText, CheckCircle2,
  Clock, AlertCircle, Upload, ArrowRight,
} from "lucide-react";

// ── Feature cards (exact match to image) ──────────────────────────────────

const FEATURES = [
  { icon: Activity, title: "ECG order & report",          sub: "Rate, rhythm, axis, findings — print ECG report",                     color: "#ef4444", tab: "ecg" },
  { icon: Heart,    title: "Echo (echocardiography) report", sub: "EF%, chambers, valves, wall motion structured report",             color: "#ec4899", tab: "echo" },
  { icon: Wind,     title: "PFT / spirometry report",     sub: "FVC, FEV1, ratio with auto interpretation",                          color: "#6366f1", tab: "pft" },
  { icon: Camera,   title: "Endoscopy / colonoscopy log", sub: "Procedure note, image upload, biopsy result",                        color: "#8b5cf6", tab: "endoscopy" },
  { icon: TrendingUp, title: "Procedure status tracking", sub: "Ordered → In Progress → Report Ready → Delivered",                   color: "#f97316", tab: "tracking" },
  { icon: DollarSign, title: "Diagnosis centre billing",  sub: "Per procedure pricing, invoice on completion",                       color: "#10b981", tab: "billing" },
] as const;

const PROCEDURES = [
  { name: "12-Lead ECG",            dept: "Cardiology", duration: "15 min", price: 25 },
  { name: "Echocardiogram (Echo)",  dept: "Cardiology", duration: "45 min", price: 120 },
  { name: "Stress ECG (TMT)",       dept: "Cardiology", duration: "60 min", price: 180 },
  { name: "PFT / Spirometry",       dept: "Pulmonology", duration: "30 min", price: 55 },
  { name: "Upper GI Endoscopy",     dept: "Gastroenterology", duration: "30 min", price: 200 },
  { name: "Colonoscopy",            dept: "Gastroenterology", duration: "60 min", price: 280 },
  { name: "Bronchoscopy",           dept: "Pulmonology", duration: "45 min", price: 320 },
  { name: "ERCP",                   dept: "Gastroenterology", duration: "90 min", price: 450 },
];

const STATUS_STEPS = ["Ordered", "In Progress", "Report Ready", "Delivered"];

function statusColor(status: string) {
  const m: Record<string, string> = {
    "Ordered":       "bg-blue-100 text-blue-700 border-blue-200",
    "In Progress":   "bg-amber-100 text-amber-700 border-amber-200",
    "Report Ready":  "bg-emerald-100 text-emerald-700 border-emerald-200",
    "Delivered":     "bg-green-100 text-green-700 border-green-200",
  };
  return m[status] ?? "bg-muted text-muted-foreground";
}

const SAMPLE_CASES = [
  { id: "DC-001", patient: "James Wilson",  procedure: "12-Lead ECG",     dept: "Cardiology",      status: "Report Ready",  date: "Today 09:15" },
  { id: "DC-002", patient: "Maria Garcia",  procedure: "Echocardiogram",  dept: "Cardiology",      status: "In Progress",   date: "Today 10:30" },
  { id: "DC-003", patient: "Robert Chen",   procedure: "PFT / Spirometry",dept: "Pulmonology",     status: "Ordered",       date: "Today 11:00" },
  { id: "DC-004", patient: "Lisa Thompson", procedure: "Upper GI Endoscopy", dept: "Gastroenterology", status: "Delivered", date: "Yesterday" },
  { id: "DC-005", patient: "Ahmed Hassan",  procedure: "Colonoscopy",     dept: "Gastroenterology", status: "Ordered",      date: "Today 14:00" },
];

export default function DiagnosisCentrePage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [orderForm, setOrderForm] = useState({ patient: "", procedure: "", notes: "" });

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Diagnosis Centre"
        description="ECG, Echo, PFT, Endoscopy"
        actions={
          <div className="flex items-center gap-1.5">
            <Button size="sm" onClick={() => setActiveTab("tracking")}>
              <Plus className="h-4 w-4 mr-1" /> New Procedure
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-auto p-4 space-y-4">

        {/* ── Rose / Pink Banner ── */}
        <div className="relative overflow-hidden rounded-2xl p-4 md:p-5 text-white shadow-lg"
          style={{ background: "linear-gradient(135deg,#f43f5e 0%,#e11d48 50%,#be123c 100%)" }}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="pointer-events-none absolute right-20 bottom-0 h-28 w-28 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 shrink-0">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">Diagnosis Centre</h2>
              <p className="text-white/70 text-xs">ECG · Echo · PFT · Endoscopy</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: "Total Cases",       value: SAMPLE_CASES.length },
              { label: "In Progress",       value: SAMPLE_CASES.filter(c => c.status === "In Progress").length, highlight: true },
              { label: "Reports Ready",     value: SAMPLE_CASES.filter(c => c.status === "Report Ready").length },
              { label: "Delivered",         value: SAMPLE_CASES.filter(c => c.status === "Delivered").length },
              { label: "Procedure Types",   value: PROCEDURES.length },
            ].map(s => (
              <div key={s.label} className={`rounded-xl p-2.5 text-center ${s.highlight ? "bg-white/20" : "bg-white/10"}`}>
                <p className="text-xl font-bold">{s.value}</p>
                <p className="text-[10px] text-white/70 leading-tight">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 6 Feature Cards ── */}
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
            <TabsTrigger value="overview"   className="rounded-lg text-xs gap-1.5"><Activity    className="h-3.5 w-3.5" /> Overview</TabsTrigger>
            <TabsTrigger value="ecg"        className="rounded-lg text-xs gap-1.5"><Activity    className="h-3.5 w-3.5" /> ECG</TabsTrigger>
            <TabsTrigger value="echo"       className="rounded-lg text-xs gap-1.5"><Heart       className="h-3.5 w-3.5" /> Echo</TabsTrigger>
            <TabsTrigger value="pft"        className="rounded-lg text-xs gap-1.5"><Wind        className="h-3.5 w-3.5" /> PFT</TabsTrigger>
            <TabsTrigger value="endoscopy"  className="rounded-lg text-xs gap-1.5"><Camera      className="h-3.5 w-3.5" /> Endoscopy</TabsTrigger>
            <TabsTrigger value="tracking"   className="rounded-lg text-xs gap-1.5"><TrendingUp  className="h-3.5 w-3.5" /> Tracking</TabsTrigger>
            <TabsTrigger value="billing"    className="rounded-lg text-xs gap-1.5"><DollarSign  className="h-3.5 w-3.5" /> Billing</TabsTrigger>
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

          {/* ── ECG ── */}
          <TabsContent value="ecg" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Activity className="h-4 w-4 text-red-500" /> ECG Order & Report</p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="border-red-200 dark:border-red-900">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-red-600">New ECG Order</p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Patient</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="Patient name…" /></div>
                    <div><Label className="text-[11px]">Indication</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>
                          {["Chest pain", "Palpitations", "Shortness of breath", "Pre-op screening", "Hypertension follow-up", "Routine cardiac check"].map(i => (
                            <SelectItem key={i} value={i} className="text-xs">{i}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button className="w-full h-8 text-xs bg-red-500 hover:bg-red-600 text-white"
                      onClick={() => toast({ title: "ECG order placed" })}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Order ECG
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold">ECG Report Parameters</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {[
                      { label: "Heart Rate",      val: "78 bpm",    normal: true },
                      { label: "Rhythm",           val: "Sinus",     normal: true },
                      { label: "PR Interval",      val: "160 ms",    normal: true },
                      { label: "QRS Duration",     val: "88 ms",     normal: true },
                      { label: "QT / QTc",         val: "420/440 ms",normal: true },
                      { label: "Axis",             val: "+45°",      normal: true },
                      { label: "ST Changes",       val: "None",      normal: true },
                      { label: "T Wave",           val: "Upright",   normal: true },
                      { label: "Interpretation",   val: "Normal ECG",normal: true },
                    ].map(p => (
                      <div key={p.label} className="rounded-lg border p-2 bg-muted/20">
                        <p className="text-[10px] text-muted-foreground">{p.label}</p>
                        <p className={`text-xs font-bold mt-0.5 ${p.normal ? "text-emerald-600" : "text-red-600"}`}>{p.val}</p>
                      </div>
                    ))}
                  </div>
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> Print ECG Report
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Echo ── */}
          <TabsContent value="echo" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Heart className="h-4 w-4 text-pink-500" /> Echocardiography Report</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { section: "Systolic Function", params: [
                  { label: "EF (Ejection Fraction)", val: "62%",   range: "55–70%", ok: true },
                  { label: "FS (Fractional Shortening)", val: "32%", range: "25–45%", ok: true },
                  { label: "Wall Motion",          val: "Normal",  range: "Normal",  ok: true },
                ]},
                { section: "Chambers", params: [
                  { label: "LV End-Diastolic Diameter", val: "48 mm", range: "42–59 mm", ok: true },
                  { label: "LV End-Systolic Diameter",  val: "31 mm", range: "25–42 mm", ok: true },
                  { label: "Left Atrium",               val: "36 mm", range: "< 40 mm",  ok: true },
                ]},
                { section: "Valves", params: [
                  { label: "Mitral Valve",     val: "Competent",  range: "Normal",  ok: true },
                  { label: "Aortic Valve",     val: "Competent",  range: "Normal",  ok: true },
                  { label: "Tricuspid Valve",  val: "Trivial TR", range: "Normal",  ok: true },
                ]},
                { section: "Other", params: [
                  { label: "Pericardial Effusion", val: "None",     range: "None",    ok: true },
                  { label: "LVMI",                 val: "89 g/m²",  range: "< 115",   ok: true },
                  { label: "Diastolic Function",   val: "Grade I",  range: "Normal",  ok: false },
                ]},
              ].map(sec => (
                <Card key={sec.section}>
                  <CardContent className="p-3">
                    <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide mb-2">{sec.section}</p>
                    {sec.params.map(p => (
                      <div key={p.label} className="flex items-center justify-between py-1 border-b last:border-0">
                        <div>
                          <p className="text-xs font-medium">{p.label}</p>
                          <p className="text-[10px] text-muted-foreground">Ref: {p.range}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-bold ${p.ok ? "text-emerald-600" : "text-amber-600"}`}>{p.val}</span>
                          {p.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> : <AlertCircle className="h-3.5 w-3.5 text-amber-500" />}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
              <FileText className="h-3.5 w-3.5" /> Print Echo Report
            </Button>
          </TabsContent>

          {/* ── PFT ── */}
          <TabsContent value="pft" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Wind className="h-4 w-4 text-indigo-500" /> PFT / Spirometry Report</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold">Spirometry Parameters</p>
                  <div className="space-y-2">
                    {[
                      { param: "FVC (Forced Vital Capacity)",        measured: "3.85 L",  predicted: "4.12 L",  pct: "93%",  ok: true },
                      { param: "FEV1 (Forced Exp Vol in 1 sec)",     measured: "3.24 L",  predicted: "3.52 L",  pct: "92%",  ok: true },
                      { param: "FEV1/FVC Ratio",                     measured: "0.84",    predicted: "> 0.70",  pct: "—",    ok: true },
                      { param: "PEF (Peak Expiratory Flow)",         measured: "7.8 L/s", predicted: "8.4 L/s", pct: "93%",  ok: true },
                      { param: "FEF 25–75%",                         measured: "3.1 L/s", predicted: "3.8 L/s", pct: "82%",  ok: false },
                    ].map(r => (
                      <div key={r.param} className="rounded-lg border p-2.5">
                        <p className="text-[11px] font-semibold">{r.param}</p>
                        <div className="grid grid-cols-3 gap-2 mt-1 text-[10px]">
                          <div><span className="text-muted-foreground">Measured</span><p className="font-bold">{r.measured}</p></div>
                          <div><span className="text-muted-foreground">Predicted</span><p className="font-medium">{r.predicted}</p></div>
                          <div className="flex items-center gap-1">
                            <div>
                              <span className="text-muted-foreground">% Pred</span>
                              <p className={`font-bold ${r.ok ? "text-emerald-600" : "text-amber-600"}`}>{r.pct}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold">Auto Interpretation</p>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Normal Spirometry</p>
                    </div>
                    <p className="text-xs text-muted-foreground">FEV1/FVC ratio ≥ 0.70 with FVC ≥ 80% predicted. No obstructive or restrictive pattern detected.</p>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Pattern Classification</p>
                    {[
                      { label: "Obstructive Pattern",  result: "Absent",  ok: true },
                      { label: "Restrictive Pattern",   result: "Absent",  ok: true },
                      { label: "Mixed Pattern",         result: "Absent",  ok: true },
                      { label: "Bronchodilator Response", result: "Not tested", ok: true },
                    ].map(p => (
                      <div key={p.label} className="flex items-center justify-between rounded-lg px-2 py-1.5 bg-muted/30">
                        <span className="text-xs">{p.label}</span>
                        <Badge className="text-[9px] bg-emerald-100 text-emerald-700 border-emerald-200">{p.result}</Badge>
                      </div>
                    ))}
                  </div>
                  <Button variant="outline" size="sm" className="w-full h-7 text-xs gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> Print PFT Report
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Endoscopy ── */}
          <TabsContent value="endoscopy" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Camera className="h-4 w-4 text-violet-500" /> Endoscopy / Colonoscopy Log</p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="border-violet-200 dark:border-violet-800">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-violet-700 dark:text-violet-400">New Procedure Log</p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Patient</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="Patient name…" /></div>
                    <div><Label className="text-[11px]">Procedure Type</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>
                          {["Upper GI Endoscopy (OGD)", "Colonoscopy", "Sigmoidoscopy", "Bronchoscopy", "ERCP"].map(p => (
                            <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Procedure Notes</Label>
                      <Textarea className="text-xs mt-0.5 resize-none" rows={3} placeholder="Findings, observations…" /></div>
                    <div className="flex items-center gap-1.5 rounded-lg border border-dashed p-2.5 cursor-pointer hover:bg-muted/30 transition-colors">
                      <Upload className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Upload procedure images</span>
                    </div>
                    <Button className="w-full h-8 text-xs bg-violet-500 hover:bg-violet-600 text-white"
                      onClick={() => toast({ title: "Procedure log saved" })}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Save Log
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Recent Endoscopy Cases</p>
                  <div className="space-y-2">
                    {[
                      { patient: "Lisa Thompson", proc: "Upper GI Endoscopy", finding: "Mild gastritis, no ulcer", biopsy: "Pending", date: "Yesterday" },
                      { patient: "Ahmed Hassan",  proc: "Colonoscopy",        finding: "Normal, no polyps",       biopsy: "Not taken", date: "2 days ago" },
                      { patient: "James Wilson",  proc: "Upper GI Endoscopy", finding: "Oesophageal erosions",    biopsy: "Taken",     date: "3 days ago" },
                    ].map(c => (
                      <div key={c.patient} className="rounded-xl border p-3 hover:bg-muted/20 transition-colors">
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="text-xs font-semibold">{c.patient}</p>
                          <span className="text-[10px] text-muted-foreground">{c.date}</span>
                        </div>
                        <p className="text-[11px] text-violet-600 font-medium">{c.proc}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{c.finding}</p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <Badge className={`text-[9px] border ${c.biopsy === "Taken" ? "bg-amber-100 text-amber-700 border-amber-200" : c.biopsy === "Pending" ? "bg-blue-100 text-blue-700 border-blue-200" : "bg-muted text-muted-foreground"}`}>
                            Biopsy: {c.biopsy}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Tracking ── */}
          <TabsContent value="tracking" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-orange-500" /> Procedure Status Tracking</p>

            {/* Status pipeline visual */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-1 mb-4">
                  {STATUS_STEPS.map((step, i) => (
                    <div key={step} className="flex items-center gap-1 flex-1">
                      <div className="flex flex-col items-center flex-1">
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${i === 0 ? "bg-blue-500" : i === 1 ? "bg-amber-500" : i === 2 ? "bg-emerald-500" : "bg-green-600"}`}>
                          {i + 1}
                        </div>
                        <p className="text-[10px] text-center mt-1 font-medium leading-tight">{step}</p>
                      </div>
                      {i < STATUS_STEPS.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground/40 shrink-0 mb-3" />}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-1.5">
              {SAMPLE_CASES.map(c => (
                <Card key={c.id}>
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 dark:bg-rose-950/30">
                      <Activity className="h-4 w-4 text-rose-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-semibold">{c.patient}</p>
                        <span className="text-[10px] font-mono text-muted-foreground">{c.id}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">{c.procedure} · {c.dept}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <Badge className={`text-[9px] border ${statusColor(c.status)}`}>{c.status}</Badge>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{c.date}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ── Billing ── */}
          <TabsContent value="billing" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><DollarSign className="h-4 w-4 text-emerald-500" /> Diagnosis Centre Billing</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Procedure Price List</p>
                  <div className="space-y-1.5">
                    {PROCEDURES.map(p => (
                      <div key={p.name} className="flex items-center justify-between py-1.5 border-b last:border-0">
                        <div>
                          <p className="text-xs font-medium">{p.name}</p>
                          <p className="text-[10px] text-muted-foreground">{p.dept} · {p.duration}</p>
                        </div>
                        <span className="text-sm font-bold text-emerald-600">${p.price}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Generate Invoice</p>
                  <div className="space-y-2.5">
                    <div><Label className="text-[11px]">Patient</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="Patient name…" /></div>
                    <div><Label className="text-[11px]">Procedure</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select procedure…" /></SelectTrigger>
                        <SelectContent>
                          {PROCEDURES.map(p => (
                            <SelectItem key={p.name} value={p.name} className="text-xs">{p.name} — ${p.price}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Payment Method</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>
                          {["Cash", "Card", "Bank Transfer", "Insurance"].map(m => (
                            <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button className="w-full h-8 text-xs bg-emerald-500 hover:bg-emerald-600 text-white"
                      onClick={() => toast({ title: "Invoice generated" })}>
                      <FileText className="h-3.5 w-3.5 mr-1" /> Generate Invoice
                    </Button>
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
