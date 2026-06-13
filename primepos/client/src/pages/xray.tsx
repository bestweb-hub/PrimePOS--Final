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
  Scan, ListOrdered, Upload, FileText, DollarSign,
  Plus, ChevronRight, Clock, CheckCircle2, User,
  Printer, Receipt, Image, AlertCircle, RefreshCw,
} from "lucide-react";

const FEATURES = [
  { icon: FileText,    title: "X-ray order from doctor",     sub: "Auto-linked from prescription — no separate paper",                color: "#0ea5e9", tab: "orders" },
  { icon: ListOrdered, title: "Radiology queue",             sub: "Who's next for X-ray — visible to department staff",              color: "#6366f1", tab: "queue" },
  { icon: Image,       title: "Image upload (JPEG/PNG)",     sub: "Digital X-ray image saved to patient's profile permanently",      color: "#10b981", tab: "images" },
  { icon: FileText,    title: "Radiologist report entry",    sub: "Findings, impression, recommendation typed by radiologist",       color: "#f59e0b", tab: "report" },
  { icon: Printer,     title: "X-ray report print (PDF)",   sub: "Branded A4 with clinic header and radiologist signature",         color: "#8b5cf6", tab: "print" },
  { icon: DollarSign,  title: "X-ray billing",              sub: "Per type pricing — auto bill on order creation",                  color: "#22c55e", tab: "billing" },
] as const;

const XRAY_TYPES = [
  { name: "Chest X-ray (PA)",       price: 25, duration: "10 min" },
  { name: "Chest X-ray (AP)",       price: 20, duration: "10 min" },
  { name: "Chest X-ray (Lateral)",  price: 22, duration: "10 min" },
  { name: "Abdomen X-ray",          price: 28, duration: "15 min" },
  { name: "Spine (Cervical)",       price: 45, duration: "20 min" },
  { name: "Spine (Lumbar)",         price: 45, duration: "20 min" },
  { name: "Skull X-ray",            price: 35, duration: "15 min" },
  { name: "Pelvis X-ray",           price: 38, duration: "15 min" },
  { name: "Hand / Wrist",           price: 30, duration: "10 min" },
  { name: "Knee X-ray",             price: 32, duration: "10 min" },
  { name: "Foot / Ankle",           price: 30, duration: "10 min" },
  { name: "Shoulder X-ray",         price: 35, duration: "15 min" },
];

const QUEUE = [
  { token: "RD-001", patient: "James Wilson",  type: "Chest X-ray (PA)",   status: "In Room",   time: "09:00" },
  { token: "RD-002", patient: "Maria Garcia",  type: "Spine (Lumbar)",     status: "Waiting",   time: "09:30" },
  { token: "RD-003", patient: "Robert Chen",   type: "Abdomen X-ray",      status: "Waiting",   time: "10:00" },
  { token: "RD-004", patient: "Lisa Thompson", type: "Chest X-ray (AP)",   status: "Waiting",   time: "10:15" },
  { token: "RD-005", patient: "Ahmed Hassan",  type: "Knee X-ray",         status: "Scheduled", time: "11:00" },
];

const REPORTS = [
  { patient: "James Wilson", type: "Chest X-ray (PA)", date: "Today",     status: "Reported",  findings: "No active cardiopulmonary disease. Heart size normal. Lung fields clear." },
  { patient: "Maria Garcia", type: "Spine (Lumbar)",   date: "Yesterday", status: "Reported",  findings: "Mild degenerative changes at L4-L5. No fracture or dislocation seen." },
  { patient: "Robert Chen",  type: "Abdomen X-ray",   date: "Today",     status: "Pending",   findings: "" },
];

function queueColor(s: string) {
  if (s === "In Room") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (s === "Waiting") return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-blue-100 text-blue-700 border-blue-200";
}

export default function XRayPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [orderForm, setOrderForm] = useState({ patient: "", type: "", indication: "" });
  const [reportForm, setReportForm] = useState({ patient: "", findings: "", impression: "", recommendation: "" });

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="X-Ray Department"
        description="Order to report workflow"
        actions={
          <Button size="sm" onClick={() => setActiveTab("orders")}>
            <Plus className="h-4 w-4 mr-1" /> New X-ray Order
          </Button>
        }
      />

      <div className="flex-1 overflow-auto p-4 space-y-4">

        {/* ── Sky-blue Banner ── */}
        <div className="relative overflow-hidden rounded-2xl p-4 md:p-5 text-white shadow-lg"
          style={{ background: "linear-gradient(135deg,#0ea5e9 0%,#0284c7 50%,#0369a1 100%)" }}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="pointer-events-none absolute right-20 bottom-0 h-28 w-28 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 shrink-0">
              <Scan className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">X-Ray Department</h2>
              <p className="text-white/70 text-xs">Order to report workflow</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: "Today's Orders",   value: QUEUE.length },
              { label: "In Room",          value: QUEUE.filter(q => q.status === "In Room").length, hl: true },
              { label: "Waiting",          value: QUEUE.filter(q => q.status === "Waiting").length },
              { label: "Reports Pending",  value: REPORTS.filter(r => r.status === "Pending").length },
              { label: "X-ray Types",      value: XRAY_TYPES.length },
            ].map(s => (
              <div key={s.label} className={`rounded-xl p-2.5 text-center ${s.hl ? "bg-white/20" : "bg-white/10"}`}>
                <p className="text-xl font-bold">{s.value}</p>
                <p className="text-[10px] text-white/70 leading-tight">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 6 Feature Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {FEATURES.map(({ icon: Icon, title, sub, color, tab }) => (
            <button key={title} onClick={() => setActiveTab(tab)}
              className="flex items-start gap-3 rounded-xl border border-border/60 p-4 text-left hover:shadow-md transition-all hover:-translate-y-0.5 bg-card"
              style={{ borderLeftColor: color, borderLeftWidth: "3px" }}>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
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
            <TabsTrigger value="overview" className="rounded-lg text-xs gap-1.5"><Scan        className="h-3.5 w-3.5" /> Overview</TabsTrigger>
            <TabsTrigger value="orders"   className="rounded-lg text-xs gap-1.5"><FileText    className="h-3.5 w-3.5" /> Orders</TabsTrigger>
            <TabsTrigger value="queue"    className="rounded-lg text-xs gap-1.5"><ListOrdered className="h-3.5 w-3.5" /> Queue</TabsTrigger>
            <TabsTrigger value="images"   className="rounded-lg text-xs gap-1.5"><Image       className="h-3.5 w-3.5" /> Images</TabsTrigger>
            <TabsTrigger value="report"   className="rounded-lg text-xs gap-1.5"><FileText    className="h-3.5 w-3.5" /> Report</TabsTrigger>
            <TabsTrigger value="print"    className="rounded-lg text-xs gap-1.5"><Printer     className="h-3.5 w-3.5" /> Print</TabsTrigger>
            <TabsTrigger value="billing"  className="rounded-lg text-xs gap-1.5"><DollarSign  className="h-3.5 w-3.5" /> Billing</TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="mt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {FEATURES.map(({ icon: Icon, title, sub, color, tab }) => (
                <Card key={title} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => setActiveTab(tab)}>
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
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

          {/* Orders */}
          <TabsContent value="orders" className="mt-3 space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="border-sky-200 dark:border-sky-800">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                    <Plus className="h-3.5 w-3.5" /> New X-ray Order
                  </p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Patient</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="Search patient…"
                        value={orderForm.patient} onChange={e => setOrderForm(f => ({ ...f, patient: e.target.value }))} /></div>
                    <div><Label className="text-[11px]">X-ray Type</Label>
                      <Select value={orderForm.type} onValueChange={v => setOrderForm(f => ({ ...f, type: v }))}>
                        <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select type…" /></SelectTrigger>
                        <SelectContent>
                          {XRAY_TYPES.map(t => (
                            <SelectItem key={t.name} value={t.name} className="text-xs">{t.name} — ${t.price}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Clinical Indication</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="e.g. Cough, chest pain…"
                        value={orderForm.indication} onChange={e => setOrderForm(f => ({ ...f, indication: e.target.value }))} /></div>
                    <Button className="w-full h-8 text-xs bg-sky-500 hover:bg-sky-600 text-white"
                      onClick={() => {
                        if (!orderForm.patient || !orderForm.type) { toast({ title: "Fill patient and type", variant: "destructive" }); return; }
                        toast({ title: "X-ray order placed", description: `${orderForm.type} for ${orderForm.patient} — bill created automatically` });
                        setOrderForm({ patient: "", type: "", indication: "" });
                      }}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Place Order
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">X-ray Type Catalogue</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {XRAY_TYPES.map(t => (
                      <div key={t.name} className="flex items-center justify-between rounded-lg border p-2 hover:bg-sky-50/40 dark:hover:bg-sky-950/20 transition-colors">
                        <div>
                          <p className="text-xs font-medium">{t.name}</p>
                          <p className="text-[10px] text-muted-foreground">{t.duration}</p>
                        </div>
                        <span className="text-sm font-bold text-sky-600">${t.price}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Queue */}
          <TabsContent value="queue" className="mt-3 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs font-semibold flex items-center gap-1.5"><ListOrdered className="h-4 w-4 text-indigo-500" /> Radiology Queue — Today</p>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5"><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
            </div>
            <div className="space-y-2">
              {QUEUE.map((q, i) => (
                <Card key={q.token} className={q.status === "In Room" ? "border-emerald-300 dark:border-emerald-700 bg-emerald-50/30 dark:bg-emerald-950/10" : ""}>
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold
                      ${q.status === "In Room" ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-semibold">{q.patient}</p>
                        <span className="font-mono text-[10px] text-muted-foreground">{q.token}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">{q.type}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <Badge className={`text-[9px] border ${queueColor(q.status)}`}>{q.status}</Badge>
                      <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1 justify-end">
                        <Clock className="h-3 w-3" />{q.time}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Images */}
          <TabsContent value="images" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Image className="h-4 w-4 text-emerald-500" /> Image Upload — JPEG/PNG</p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold">Upload X-ray Image</p>
                  <div><Label className="text-[11px]">Patient</Label>
                    <Input className="h-8 text-xs mt-0.5" placeholder="Search patient…" /></div>
                  <div><Label className="text-[11px]">X-ray Type</Label>
                    <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>{XRAY_TYPES.slice(0, 6).map(t => <SelectItem key={t.name} value={t.name} className="text-xs">{t.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-sky-300 dark:border-sky-700 p-6 cursor-pointer hover:bg-sky-50/30 dark:hover:bg-sky-950/20 transition-colors">
                    <Upload className="h-8 w-8 text-sky-400" />
                    <p className="text-xs font-medium text-sky-600">Click to upload or drag X-ray image</p>
                    <p className="text-[10px] text-muted-foreground">JPEG, PNG — saved permanently to patient profile</p>
                  </div>
                  <Button className="w-full h-8 text-xs bg-sky-500 hover:bg-sky-600 text-white"
                    onClick={() => toast({ title: "Image uploaded", description: "X-ray saved to patient profile" })}>
                    <Upload className="h-3.5 w-3.5 mr-1" /> Upload Image
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Recent Uploads</p>
                  <div className="space-y-2">
                    {[
                      { patient: "James Wilson", type: "Chest PA", date: "Today 09:15", size: "2.4 MB" },
                      { patient: "Maria Garcia", type: "Lumbar Spine", date: "Today 09:45", size: "3.1 MB" },
                      { patient: "Lisa Thompson", type: "Chest AP", date: "Yesterday", size: "2.2 MB" },
                    ].map(img => (
                      <div key={img.patient + img.type} className="flex items-center gap-3 rounded-xl border p-2.5 hover:bg-muted/20 transition-colors">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 dark:bg-sky-950/30">
                          <Image className="h-5 w-5 text-sky-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold">{img.patient}</p>
                          <p className="text-[11px] text-muted-foreground">{img.type} · {img.size}</p>
                          <p className="text-[10px] text-muted-foreground">{img.date}</p>
                        </div>
                        <Button variant="ghost" size="sm" className="h-7 text-[10px]">View</Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Report Entry */}
          <TabsContent value="report" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><FileText className="h-4 w-4 text-amber-500" /> Radiologist Report Entry</p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="border-amber-200 dark:border-amber-800">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Enter Report</p>
                  <div><Label className="text-[11px]">Patient / Order</Label>
                    <Select value={reportForm.patient} onValueChange={v => setReportForm(f => ({ ...f, patient: v }))}>
                      <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select order…" /></SelectTrigger>
                      <SelectContent>
                        {QUEUE.map(q => <SelectItem key={q.token} value={q.patient} className="text-xs">{q.patient} — {q.type}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label className="text-[11px]">Findings</Label>
                    <Textarea className="text-xs mt-0.5 resize-none" rows={3}
                      placeholder="Describe X-ray findings in detail…"
                      value={reportForm.findings} onChange={e => setReportForm(f => ({ ...f, findings: e.target.value }))} /></div>
                  <div><Label className="text-[11px]">Impression</Label>
                    <Textarea className="text-xs mt-0.5 resize-none" rows={2}
                      placeholder="Radiologist's impression / diagnosis…"
                      value={reportForm.impression} onChange={e => setReportForm(f => ({ ...f, impression: e.target.value }))} /></div>
                  <div><Label className="text-[11px]">Recommendation</Label>
                    <Input className="h-8 text-xs mt-0.5" placeholder="Further tests, follow-up…"
                      value={reportForm.recommendation} onChange={e => setReportForm(f => ({ ...f, recommendation: e.target.value }))} /></div>
                  <Button className="w-full h-8 text-xs bg-amber-500 hover:bg-amber-600 text-white"
                    onClick={() => {
                      if (!reportForm.findings) { toast({ title: "Enter findings", variant: "destructive" }); return; }
                      toast({ title: "Report saved", description: "Report is ready for printing" });
                      setReportForm({ patient: "", findings: "", impression: "", recommendation: "" });
                    }}>
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Save Report
                  </Button>
                </CardContent>
              </Card>
              <div className="space-y-2">
                <p className="text-xs font-semibold">Completed Reports</p>
                {REPORTS.filter(r => r.status === "Reported").map(r => (
                  <Card key={r.patient + r.type}>
                    <CardContent className="p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold">{r.patient}</p>
                          <p className="text-[11px] text-sky-600 font-medium">{r.type} · {r.date}</p>
                        </div>
                        <Badge className="text-[9px] border bg-emerald-100 text-emerald-700 border-emerald-200">{r.status}</Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug">{r.findings}</p>
                    </CardContent>
                  </Card>
                ))}
                {REPORTS.filter(r => r.status === "Pending").map(r => (
                  <Card key={r.patient + r.type} className="border-amber-200 dark:border-amber-800">
                    <CardContent className="p-3 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                      <div className="flex-1">
                        <p className="text-xs font-semibold">{r.patient}</p>
                        <p className="text-[10px] text-muted-foreground">{r.type} — report awaited</p>
                      </div>
                      <Button size="sm" variant="outline" className="h-7 text-[10px]"
                        onClick={() => { setActiveTab("report"); setReportForm(f => ({ ...f, patient: r.patient })); }}>
                        Enter
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Print */}
          <TabsContent value="print" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Printer className="h-4 w-4 text-violet-500" /> X-ray Report Print (PDF)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {REPORTS.filter(r => r.status === "Reported").map(r => (
                <Card key={r.patient}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{r.patient}</p>
                        <p className="text-[11px] text-sky-600 font-medium">{r.type}</p>
                        <p className="text-[10px] text-muted-foreground">{r.date}</p>
                      </div>
                      <Badge className="text-[9px] border bg-emerald-100 text-emerald-700 border-emerald-200">Ready</Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug border-l-2 border-sky-300 pl-2">
                      {r.findings}
                    </p>
                    <div className="flex gap-1.5 pt-1">
                      <Button size="sm" className="h-7 text-[10px] flex-1 bg-sky-500 hover:bg-sky-600 text-white"
                        onClick={() => toast({ title: "Printing…", description: "A4 PDF with clinic header and radiologist signature" })}>
                        <Printer className="h-3.5 w-3.5 mr-1" /> Print PDF
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-[10px]"
                        onClick={() => toast({ title: "Sharing report" })}>
                        Share
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Card className="border-dashed">
              <CardContent className="p-4 text-center space-y-1">
                <Printer className="h-8 w-8 text-violet-300 mx-auto" />
                <p className="text-sm font-medium">Branded A4 Report</p>
                <p className="text-xs text-muted-foreground">Clinic header · Patient details · Findings · Impression · Radiologist signature</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Billing */}
          <TabsContent value="billing" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><DollarSign className="h-4 w-4 text-emerald-500" /> X-ray Billing — Auto Bill on Order Creation</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Price List</p>
                  <div className="space-y-1">
                    {XRAY_TYPES.map(t => (
                      <div key={t.name} className="flex items-center justify-between py-1.5 border-b last:border-0">
                        <p className="text-xs">{t.name}</p>
                        <span className="text-sm font-bold text-emerald-600">${t.price}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold">Today's Billing Summary</p>
                  <div className="space-y-2">
                    {QUEUE.slice(0, 4).map(q => {
                      const typeData = XRAY_TYPES.find(t => t.name === q.type);
                      return (
                        <div key={q.token} className="flex items-center justify-between rounded-lg border p-2.5">
                          <div>
                            <p className="text-xs font-medium">{q.patient}</p>
                            <p className="text-[10px] text-muted-foreground">{q.type}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-emerald-600">${typeData?.price ?? "—"}</p>
                            <Badge className="text-[9px] bg-emerald-100 text-emerald-700 border-emerald-200">Auto-billed</Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-sky-50 dark:bg-sky-950/30 p-3">
                    <p className="text-xs font-bold">Today's Total</p>
                    <p className="text-lg font-bold text-sky-600">
                      ${QUEUE.slice(0, 4).reduce((s, q) => s + (XRAY_TYPES.find(t => t.name === q.type)?.price ?? 0), 0)}
                    </p>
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
