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
  Activity, Heart, FileText, DollarSign, Upload,
  Plus, ChevronRight, CheckCircle2, CalendarCheck,
  Printer, Image, ClipboardList, Baby,
} from "lucide-react";

const FEATURES = [
  { icon: CalendarCheck, title: "USG order & booking",       sub: "From doctor or direct — sonologist slot auto-booked",           color: "#10b981", tab: "orders" },
  { icon: Baby,          title: "Obstetric data entry",      sub: "GA, EDD, BPD, HC, AC, FL, AFI, placenta, fetal HR",             color: "#ec4899", tab: "obstetric" },
  { icon: ClipboardList, title: "USG report templates",      sub: "Pre-built template per USG type — fill and done",               color: "#6366f1", tab: "templates" },
  { icon: Upload,        title: "Scan image upload",         sub: "USG images/video saved to patient profile",                     color: "#0ea5e9", tab: "images" },
  { icon: Printer,       title: "USG report print (PDF)",   sub: "Branded with header and sonologist stamp",                      color: "#8b5cf6", tab: "print" },
  { icon: DollarSign,    title: "USG billing",               sub: "Per scan type pricing, receipt on payment",                     color: "#22c55e", tab: "billing" },
] as const;

const USG_TYPES = [
  { name: "Obstetric USG (1st trimester)", category: "Obstetric", price: 40 },
  { name: "Obstetric USG (2nd/3rd trimester)", category: "Obstetric", price: 45 },
  { name: "Level II Anomaly Scan", category: "Obstetric", price: 80 },
  { name: "Doppler USG (Fetal)", category: "Obstetric", price: 65 },
  { name: "Abdomen USG (whole)", category: "General", price: 50 },
  { name: "Pelvis USG", category: "General", price: 40 },
  { name: "Kidney / Urinary Tract USG", category: "General", price: 45 },
  { name: "Thyroid USG", category: "General", price: 35 },
  { name: "Breast USG", category: "General", price: 40 },
  { name: "Liver / Gall Bladder USG", category: "General", price: 45 },
  { name: "Scrotal USG", category: "General", price: 38 },
  { name: "Soft Tissue USG", category: "General", price: 35 },
];

const TEMPLATES: Record<string, { label: string; field: string }[]> = {
  "Obstetric": [
    { label: "GA (Gestational Age)", field: "ga" },
    { label: "EDD (Estimated Due Date)", field: "edd" },
    { label: "BPD (Biparietal Diameter)", field: "bpd" },
    { label: "HC (Head Circumference)", field: "hc" },
    { label: "AC (Abdominal Circumference)", field: "ac" },
    { label: "FL (Femur Length)", field: "fl" },
    { label: "AFI (Amniotic Fluid Index)", field: "afi" },
    { label: "Placenta Location", field: "placenta" },
    { label: "Fetal HR (Heart Rate)", field: "fhr" },
    { label: "Presentation", field: "presentation" },
  ],
  "Abdomen": [
    { label: "Liver Size", field: "liver" },
    { label: "Gall Bladder", field: "gb" },
    { label: "Spleen Size", field: "spleen" },
    { label: "Pancreas", field: "pancreas" },
    { label: "Right Kidney", field: "rk" },
    { label: "Left Kidney", field: "lk" },
    { label: "Aorta", field: "aorta" },
    { label: "Ascites", field: "ascites" },
  ],
  "Pelvis": [
    { label: "Uterus (size)", field: "uterus" },
    { label: "Endometrium", field: "endo" },
    { label: "Right Ovary", field: "r_ovary" },
    { label: "Left Ovary", field: "l_ovary" },
    { label: "Cervix", field: "cervix" },
    { label: "Free Fluid", field: "free_fluid" },
  ],
};

const RECENT_SCANS = [
  { patient: "Maria Garcia",  type: "Obstetric (2nd trimester)", date: "Today 09:30",     ga: "22 wks", status: "Reported" },
  { patient: "Lisa Thompson", type: "Abdomen USG (whole)",       date: "Today 10:00",     ga: null,     status: "In Progress" },
  { patient: "Sarah Lee",     type: "Pelvis USG",                date: "Today 11:00",     ga: null,     status: "Scheduled" },
  { patient: "Priya Sharma",  type: "Level II Anomaly Scan",     date: "Yesterday",       ga: "20 wks", status: "Reported" },
];

function statusColor(s: string) {
  if (s === "Reported") return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (s === "In Progress") return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-blue-100 text-blue-700 border-blue-200";
}

export default function UltrasoundPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [orderForm, setOrderForm] = useState({ patient: "", type: "", indication: "" });
  const [selectedTemplate, setSelectedTemplate] = useState<keyof typeof TEMPLATES>("Obstetric");
  const [templateValues, setTemplateValues] = useState<Record<string, string>>({});

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Ultrasound (USG)"
        description="Obstetric & general sonography"
        actions={
          <Button size="sm" onClick={() => setActiveTab("orders")}>
            <Plus className="h-4 w-4 mr-1" /> New USG Order
          </Button>
        }
      />

      <div className="flex-1 overflow-auto p-4 space-y-4">

        {/* ── Teal/Green Banner ── */}
        <div className="relative overflow-hidden rounded-2xl p-4 md:p-5 text-white shadow-lg"
          style={{ background: "linear-gradient(135deg,#10b981 0%,#059669 50%,#047857 100%)" }}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="pointer-events-none absolute right-20 bottom-0 h-28 w-28 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 shrink-0">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">Ultrasound (USG)</h2>
              <p className="text-white/70 text-xs">Obstetric & general sonography</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: "Today's Scans",   value: RECENT_SCANS.filter(s => s.date.startsWith("Today")).length },
              { label: "In Progress",     value: RECENT_SCANS.filter(s => s.status === "In Progress").length, hl: true },
              { label: "Reports Ready",   value: RECENT_SCANS.filter(s => s.status === "Reported").length },
              { label: "Scheduled",       value: RECENT_SCANS.filter(s => s.status === "Scheduled").length },
              { label: "USG Types",       value: USG_TYPES.length },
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
            <TabsTrigger value="overview"   className="rounded-lg text-xs gap-1.5"><Activity      className="h-3.5 w-3.5" /> Overview</TabsTrigger>
            <TabsTrigger value="orders"     className="rounded-lg text-xs gap-1.5"><CalendarCheck  className="h-3.5 w-3.5" /> Orders</TabsTrigger>
            <TabsTrigger value="obstetric"  className="rounded-lg text-xs gap-1.5"><Baby           className="h-3.5 w-3.5" /> Obstetric</TabsTrigger>
            <TabsTrigger value="templates"  className="rounded-lg text-xs gap-1.5"><ClipboardList  className="h-3.5 w-3.5" /> Templates</TabsTrigger>
            <TabsTrigger value="images"     className="rounded-lg text-xs gap-1.5"><Image          className="h-3.5 w-3.5" /> Images</TabsTrigger>
            <TabsTrigger value="print"      className="rounded-lg text-xs gap-1.5"><Printer        className="h-3.5 w-3.5" /> Print</TabsTrigger>
            <TabsTrigger value="billing"    className="rounded-lg text-xs gap-1.5"><DollarSign     className="h-3.5 w-3.5" /> Billing</TabsTrigger>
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
              <Card className="border-emerald-200 dark:border-emerald-800">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <Plus className="h-3.5 w-3.5" /> New USG Order
                  </p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Patient</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="Search patient…"
                        value={orderForm.patient} onChange={e => setOrderForm(f => ({ ...f, patient: e.target.value }))} /></div>
                    <div><Label className="text-[11px]">USG Type</Label>
                      <Select value={orderForm.type} onValueChange={v => setOrderForm(f => ({ ...f, type: v }))}>
                        <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select type…" /></SelectTrigger>
                        <SelectContent>
                          {["Obstetric", "General"].map(cat => (
                            <div key={cat}>
                              <p className="text-[10px] font-bold text-muted-foreground px-2 py-1">{cat}</p>
                              {USG_TYPES.filter(t => t.category === cat).map(t => (
                                <SelectItem key={t.name} value={t.name} className="text-xs">{t.name} — ${t.price}</SelectItem>
                              ))}
                            </div>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Referral / Indication</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="From doctor / indication…"
                        value={orderForm.indication} onChange={e => setOrderForm(f => ({ ...f, indication: e.target.value }))} /></div>
                    <Button className="w-full h-8 text-xs bg-emerald-500 hover:bg-emerald-600 text-white"
                      onClick={() => {
                        if (!orderForm.patient || !orderForm.type) { toast({ title: "Fill patient and type", variant: "destructive" }); return; }
                        toast({ title: "USG order placed", description: `${orderForm.type} for ${orderForm.patient} — slot booked` });
                        setOrderForm({ patient: "", type: "", indication: "" });
                      }}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Book Slot
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Recent Scans</p>
                  <div className="space-y-1.5">
                    {RECENT_SCANS.map(s => (
                      <div key={s.patient + s.type} className="flex items-center gap-3 rounded-xl border p-2.5 hover:bg-muted/20 transition-colors">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                          <Activity className="h-4 w-4 text-emerald-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold">{s.patient}</p>
                          <p className="text-[10px] text-muted-foreground">{s.type} · {s.date}</p>
                          {s.ga && <p className="text-[10px] text-pink-600 font-medium">GA: {s.ga}</p>}
                        </div>
                        <Badge className={`text-[9px] border shrink-0 ${statusColor(s.status)}`}>{s.status}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Obstetric data entry */}
          <TabsContent value="obstetric" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Baby className="h-4 w-4 text-pink-500" /> Obstetric Data Entry — GA, EDD, Biometry & More</p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="border-pink-200 dark:border-pink-800">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-pink-100 dark:bg-pink-950/30">
                      <Baby className="h-4 w-4 text-pink-500" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold">Obstetric Measurements</p>
                      <p className="text-[10px] text-muted-foreground">Patient: Maria Garcia</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "GA (Gestational Age)", placeholder: "e.g. 22w 3d", color: "#ec4899" },
                      { label: "EDD (Due Date)", placeholder: "yyyy-mm-dd", color: "#ec4899" },
                      { label: "BPD (mm)", placeholder: "e.g. 56.2", color: "#6366f1" },
                      { label: "HC (mm)", placeholder: "e.g. 201.4", color: "#6366f1" },
                      { label: "AC (mm)", placeholder: "e.g. 188.3", color: "#6366f1" },
                      { label: "FL (mm)", placeholder: "e.g. 39.8", color: "#6366f1" },
                      { label: "AFI (cm)", placeholder: "e.g. 12.5", color: "#0ea5e9" },
                      { label: "Fetal HR (bpm)", placeholder: "e.g. 148", color: "#ef4444" },
                    ].map(f => (
                      <div key={f.label}>
                        <Label className="text-[10px]" style={{ color: f.color }}>{f.label}</Label>
                        <Input className="h-7 text-xs mt-0.5" placeholder={f.placeholder} />
                      </div>
                    ))}
                  </div>
                  <div><Label className="text-[11px]">Placenta Location</Label>
                    <Select>
                      <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>
                        {["Anterior", "Posterior", "Fundal", "Lateral (Right)", "Lateral (Left)", "Low-lying", "Previa"].map(p =>
                          <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label className="text-[11px]">Presentation</Label>
                    <Select>
                      <SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>
                        {["Cephalic", "Breech", "Transverse", "Oblique"].map(p =>
                          <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button className="w-full h-8 text-xs bg-pink-500 hover:bg-pink-600 text-white"
                    onClick={() => toast({ title: "Obstetric data saved" })}>
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Save Measurements
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold">Biometry Reference Chart (22 weeks)</p>
                  <div className="space-y-2">
                    {[
                      { param: "BPD", measured: "56.2 mm", expected: "54–58 mm", ok: true },
                      { param: "HC",  measured: "201 mm",  expected: "195–210 mm", ok: true },
                      { param: "AC",  measured: "188 mm",  expected: "180–200 mm", ok: true },
                      { param: "FL",  measured: "39.8 mm", expected: "37–42 mm",  ok: true },
                      { param: "AFI", measured: "12.5 cm", expected: "8–18 cm",   ok: true },
                      { param: "Fetal HR", measured: "148 bpm", expected: "110–160 bpm", ok: true },
                    ].map(r => (
                      <div key={r.param} className="flex items-center justify-between rounded-lg border px-3 py-2">
                        <div>
                          <p className="text-xs font-bold">{r.param}</p>
                          <p className="text-[10px] text-muted-foreground">Expected: {r.expected}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-emerald-600">{r.measured}</span>
                          {r.ok && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Templates */}
          <TabsContent value="templates" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><ClipboardList className="h-4 w-4 text-indigo-500" /> USG Report Templates — Fill and Done</p>
            <div className="flex items-center gap-2 flex-wrap">
              {(Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[]).map(k => (
                <Button key={k} size="sm" variant={selectedTemplate === k ? "default" : "outline"}
                  className="h-7 text-xs" onClick={() => setSelectedTemplate(k)}>
                  {k}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="border-indigo-200 dark:border-indigo-800">
                <CardContent className="p-4 space-y-2">
                  <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">{selectedTemplate} Template</p>
                  <div className="grid grid-cols-2 gap-2">
                    {TEMPLATES[selectedTemplate].map(f => (
                      <div key={f.field}>
                        <Label className="text-[10px] text-muted-foreground">{f.label}</Label>
                        <Input className="h-7 text-xs mt-0.5"
                          placeholder="Enter value…"
                          value={templateValues[f.field] ?? ""}
                          onChange={e => setTemplateValues(v => ({ ...v, [f.field]: e.target.value }))} />
                      </div>
                    ))}
                  </div>
                  <div><Label className="text-[11px]">Impression / Conclusion</Label>
                    <Textarea className="text-xs mt-0.5 resize-none" rows={2} placeholder="Overall impression…" /></div>
                  <Button className="w-full h-8 text-xs bg-indigo-500 hover:bg-indigo-600 text-white"
                    onClick={() => toast({ title: "Template saved", description: "Report ready for printing" })}>
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Save Report
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 space-y-2">
                  <p className="text-xs font-semibold">Available Templates</p>
                  {[
                    { name: "Obstetric (1st Trimester)",       fields: 8 },
                    { name: "Obstetric (2nd/3rd Trimester)",   fields: 10 },
                    { name: "Level II Anomaly",                fields: 15 },
                    { name: "Abdomen",                         fields: 8 },
                    { name: "Pelvis (Female)",                  fields: 6 },
                    { name: "Kidney & Urinary Tract",          fields: 7 },
                    { name: "Thyroid",                         fields: 5 },
                    { name: "Breast",                          fields: 6 },
                  ].map(t => (
                    <div key={t.name} className="flex items-center justify-between rounded-lg border p-2.5 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-colors">
                      <div className="flex items-center gap-2">
                        <ClipboardList className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                        <p className="text-xs font-medium">{t.name}</p>
                      </div>
                      <Badge variant="outline" className="text-[9px]">{t.fields} fields</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Images */}
          <TabsContent value="images" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Image className="h-4 w-4 text-sky-500" /> Scan Image Upload</p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div><Label className="text-[11px]">Patient</Label>
                    <Input className="h-8 text-xs mt-0.5" placeholder="Search patient…" /></div>
                  <div><Label className="text-[11px]">Scan Type</Label>
                    <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                      <SelectContent>{USG_TYPES.slice(0, 6).map(t => <SelectItem key={t.name} value={t.name} className="text-xs">{t.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 dark:border-emerald-700 p-6 cursor-pointer hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20 transition-colors">
                    <Upload className="h-8 w-8 text-emerald-400" />
                    <p className="text-xs font-medium text-emerald-600">Upload USG images / video</p>
                    <p className="text-[10px] text-muted-foreground">JPEG, PNG, MP4 — saved to patient profile</p>
                  </div>
                  <Button className="w-full h-8 text-xs bg-emerald-500 hover:bg-emerald-600 text-white"
                    onClick={() => toast({ title: "Scan uploaded", description: "Image saved to patient profile" })}>
                    <Upload className="h-3.5 w-3.5 mr-1" /> Upload
                  </Button>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Recent Uploads</p>
                  <div className="space-y-2">
                    {[
                      { patient: "Maria Garcia",  type: "Obstetric 2nd Tri", files: 4, date: "Today 09:45" },
                      { patient: "Priya Sharma",  type: "Level II Anomaly",  files: 6, date: "Yesterday" },
                      { patient: "Lisa Thompson", type: "Abdomen USG",       files: 3, date: "Yesterday" },
                    ].map(u => (
                      <div key={u.patient + u.type} className="flex items-center gap-3 rounded-xl border p-2.5 hover:bg-muted/20 transition-colors">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-950/30">
                          <Image className="h-5 w-5 text-emerald-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold">{u.patient}</p>
                          <p className="text-[10px] text-muted-foreground">{u.type}</p>
                          <p className="text-[10px] text-muted-foreground">{u.files} images · {u.date}</p>
                        </div>
                        <Button variant="ghost" size="sm" className="h-7 text-[10px]">View</Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Print */}
          <TabsContent value="print" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Printer className="h-4 w-4 text-violet-500" /> USG Report Print (PDF)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {RECENT_SCANS.filter(s => s.status === "Reported").map(s => (
                <Card key={s.patient}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{s.patient}</p>
                        <p className="text-[11px] text-emerald-600 font-medium">{s.type}</p>
                        <p className="text-[10px] text-muted-foreground">{s.date}</p>
                        {s.ga && <p className="text-[10px] text-pink-600 font-medium">GA: {s.ga}</p>}
                      </div>
                      <Badge className="text-[9px] border bg-emerald-100 text-emerald-700 border-emerald-200">Ready</Badge>
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      <Button size="sm" className="h-7 text-[10px] flex-1 bg-emerald-500 hover:bg-emerald-600 text-white"
                        onClick={() => toast({ title: "Printing…", description: "PDF with sonologist stamp" })}>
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
                <p className="text-sm font-medium">Branded PDF Report</p>
                <p className="text-xs text-muted-foreground">Clinic header · Patient & scan details · All measurements · Sonologist stamp & signature</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Billing */}
          <TabsContent value="billing" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><DollarSign className="h-4 w-4 text-emerald-500" /> USG Billing — Per Scan Type</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Card>
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Price List</p>
                  <div className="space-y-0.5">
                    {["Obstetric", "General"].map(cat => (
                      <div key={cat}>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide mt-2 mb-1">{cat}</p>
                        {USG_TYPES.filter(t => t.category === cat).map(t => (
                          <div key={t.name} className="flex items-center justify-between py-1.5 border-b last:border-0">
                            <p className="text-xs">{t.name}</p>
                            <span className="text-sm font-bold text-emerald-600">${t.price}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold">Generate Receipt</p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Patient</Label>
                      <Input className="h-8 text-xs mt-0.5" placeholder="Patient name…" /></div>
                    <div><Label className="text-[11px]">USG Type</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>{USG_TYPES.map(t => <SelectItem key={t.name} value={t.name} className="text-xs">{t.name} — ${t.price}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Payment</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Method…" /></SelectTrigger>
                        <SelectContent>{["Cash", "Card", "Bank Transfer"].map(m => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <Button className="w-full h-8 text-xs bg-emerald-500 hover:bg-emerald-600 text-white"
                      onClick={() => toast({ title: "Receipt generated" })}>
                      <FileText className="h-3.5 w-3.5 mr-1" /> Generate Receipt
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
