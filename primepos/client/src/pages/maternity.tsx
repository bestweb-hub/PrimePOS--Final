import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiUrl } from "@/lib/queryClient";
import {
  Heart, Plus, Search, Baby, Calendar, Activity, FileText,
  AlertTriangle, CheckCircle2, Clock, RefreshCw, Eye, Pencil,
  Trash2, ClipboardList, Stethoscope, DollarSign, X, TrendingUp,
  User, Phone, Droplets,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────

interface MaternityCase {
  id: number; patientId?: number; patientName: string; phone?: string; age?: number;
  bloodGroup?: string; lmp?: string; edd?: string; gravida?: number; para?: number;
  riskLevel?: string; doctorName?: string; status?: string; notes?: string;
  createdAt?: string;
}
interface AncVisit {
  id: number; caseId: number; visitDate: string; trimester?: number;
  weight?: string; bpSystolic?: number; bpDiastolic?: number; fundalHeight?: string;
  fetalHeartRate?: number; urineProtein?: string; urineGlucose?: string;
  hemoglobin?: string; nextVisitDate?: string; notes?: string;
}
interface FetalMonitoring {
  id: number; caseId: number; recordDate: string; fetalHeartRate?: number;
  kickCountPerHour?: number; ctgResult?: string; movementsInHour?: number; notes?: string;
}
interface DeliveryRecord {
  id: number; caseId: number; deliveryDate: string; deliveryTime?: string;
  deliveryType: string; gestationalAge?: number; placentaWeight?: string;
  complications?: string; doctorName?: string; assistantName?: string;
  anesthesiaType?: string; notes?: string;
}
interface Newborn {
  id: number; caseId: number; deliveryRecordId?: number; babyId?: string; babyName?: string;
  gender?: string; birthDate: string; birthTime?: string; birthWeight?: string;
  birthLength?: string; headCircumference?: string; apgar1min?: number; apgar5min?: number;
  bloodGroup?: string; vaccinationStarted?: boolean; notes?: string;
}
interface PostnatalFollowup {
  id: number; caseId: number; followupDate: string; followupType?: string;
  status?: string; motherWeight?: string; motherBp?: string; babyWeight?: string;
  babyVaccines?: string; notes?: string;
}
interface MaternityBill {
  id: number; caseId: number; billDate: string; billNo?: string; packageType?: string;
  baseAmount?: string; discount?: string; tax?: string; totalAmount?: string;
  paymentStatus?: string; paymentMethod?: string; notes?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────

function statusBadge(s?: string) {
  const map: Record<string, string> = {
    anc: "bg-blue-100 text-blue-700 border-blue-200",
    admitted: "bg-amber-100 text-amber-700 border-amber-200",
    delivered: "bg-emerald-100 text-emerald-700 border-emerald-200",
    closed: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return map[s ?? "anc"] ?? map.anc;
}
function riskBadge(r?: string) {
  if (r === "high") return "bg-red-100 text-red-700 border-red-200";
  if (r === "medium") return "bg-amber-100 text-amber-700 border-amber-200";
  return "bg-emerald-100 text-emerald-700 border-emerald-200";
}
function calcTrimester(lmp?: string) {
  if (!lmp) return null;
  const weeks = Math.floor((Date.now() - new Date(lmp).getTime()) / (7 * 86400000));
  if (weeks <= 12) return 1;
  if (weeks <= 26) return 2;
  return 3;
}
function today() { return new Date().toISOString().slice(0, 10); }

// ── Main Component ────────────────────────────────────────────────────────

export default function MaternityPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState("cases");
  const [search, setSearch] = useState("");

  // Dialog state
  const [caseDialog, setCaseDialog]           = useState(false);
  const [ancDialog, setAncDialog]             = useState(false);
  const [fetalDialog, setFetalDialog]         = useState(false);
  const [deliveryDialog, setDeliveryDialog]   = useState(false);
  const [newbornDialog, setNewbornDialog]     = useState(false);
  const [postnatalDialog, setPostnatalDialog] = useState(false);
  const [billDialog, setBillDialog]           = useState(false);
  const [viewCase, setViewCase]               = useState<MaternityCase | null>(null);

  const [editingCase, setEditingCase]               = useState<MaternityCase | null>(null);
  const [editingAncVisit, setEditingAncVisit]       = useState<AncVisit | null>(null);
  const [editingFetal, setEditingFetal]             = useState<FetalMonitoring | null>(null);
  const [editingDelivery, setEditingDelivery]       = useState<DeliveryRecord | null>(null);
  const [editingNewborn, setEditingNewborn]         = useState<Newborn | null>(null);
  const [editingPostnatal, setEditingPostnatal]     = useState<PostnatalFollowup | null>(null);
  const [editingBill, setEditingBill]               = useState<MaternityBill | null>(null);
  const [selectedCaseId, setSelectedCaseId]         = useState<number | null>(null);

  // ── Queries ──
  const { data: cases = [], isLoading: casesLoading, refetch: refetchCases } = useQuery<MaternityCase[]>({
    queryKey: ["/api/maternity/cases"],
    queryFn: async () => { const r = await fetch(getApiUrl("/api/maternity/cases"), { credentials: "include" }); if (!r.ok) throw new Error(await r.text()); return r.json(); },
  });
  const { data: ancVisits = [], refetch: refetchAnc } = useQuery<AncVisit[]>({
    queryKey: ["/api/maternity/anc-visits"],
    queryFn: async () => { const r = await fetch(getApiUrl("/api/maternity/anc-visits"), { credentials: "include" }); if (!r.ok) throw new Error(await r.text()); return r.json(); },
  });
  const { data: fetalRecords = [], refetch: refetchFetal } = useQuery<FetalMonitoring[]>({
    queryKey: ["/api/maternity/fetal-monitoring"],
    queryFn: async () => { const r = await fetch(getApiUrl("/api/maternity/fetal-monitoring"), { credentials: "include" }); if (!r.ok) throw new Error(await r.text()); return r.json(); },
  });
  const { data: deliveries = [], refetch: refetchDelivery } = useQuery<DeliveryRecord[]>({
    queryKey: ["/api/maternity/deliveries"],
    queryFn: async () => { const r = await fetch(getApiUrl("/api/maternity/deliveries"), { credentials: "include" }); if (!r.ok) throw new Error(await r.text()); return r.json(); },
  });
  const { data: newborns = [], refetch: refetchNewborns } = useQuery<Newborn[]>({
    queryKey: ["/api/maternity/newborns"],
    queryFn: async () => { const r = await fetch(getApiUrl("/api/maternity/newborns"), { credentials: "include" }); if (!r.ok) throw new Error(await r.text()); return r.json(); },
  });
  const { data: postnatal = [], refetch: refetchPostnatal } = useQuery<PostnatalFollowup[]>({
    queryKey: ["/api/maternity/postnatal"],
    queryFn: async () => { const r = await fetch(getApiUrl("/api/maternity/postnatal"), { credentials: "include" }); if (!r.ok) throw new Error(await r.text()); return r.json(); },
  });
  const { data: bills = [], refetch: refetchBills } = useQuery<MaternityBill[]>({
    queryKey: ["/api/maternity/bills"],
    queryFn: async () => { const r = await fetch(getApiUrl("/api/maternity/bills"), { credentials: "include" }); if (!r.ok) throw new Error(await r.text()); return r.json(); },
  });

  // ── Mutations ──
  function makeMutation(url: string, method: "POST" | "PUT" | "DELETE", refetch: () => void, successMsg: string) {
    return useMutation({
      mutationFn: (data: any) => apiRequest(method, getApiUrl(url), data),
      onSuccess: () => { toast({ title: successMsg }); refetch(); },
      onError: (e: any) => toast({ variant: "destructive", title: "Error", description: e.message }),
    });
  }
  const createCase   = makeMutation("/api/maternity/cases", "POST", refetchCases, "Case created");
  const deleteCase   = makeMutation("/api/maternity/cases/:id", "DELETE", refetchCases, "Case deleted");
  const createAnc    = makeMutation("/api/maternity/anc-visits", "POST", refetchAnc, "ANC visit saved");
  const createFetal  = makeMutation("/api/maternity/fetal-monitoring", "POST", refetchFetal, "Fetal record saved");
  const createDel    = makeMutation("/api/maternity/deliveries", "POST", refetchDelivery, "Delivery record saved");
  const createNewborn= makeMutation("/api/maternity/newborns", "POST", refetchNewborns, "Newborn registered");
  const createPost   = makeMutation("/api/maternity/postnatal", "POST", refetchPostnatal, "Follow-up saved");
  const createBill   = makeMutation("/api/maternity/bills", "POST", refetchBills, "Bill created");

  // ── Form helpers ──
  function useForm<T extends Record<string, any>>(init: T) {
    const [form, setForm] = useState<T>(init);
    const set = (k: keyof T, v: any) => setForm(f => ({ ...f, [k]: v }));
    const reset = () => setForm(init);
    return { form, set, reset, setForm };
  }

  // Case form
  const caseForm = useForm({
    patientName: "", phone: "", age: "", bloodGroup: "", lmp: "", edd: "",
    gravida: "1", para: "0", riskLevel: "normal", doctorName: "", status: "anc", notes: "",
  });
  // ANC form
  const ancForm = useForm({
    caseId: "", visitDate: today(), trimester: "", weight: "", bpSystolic: "", bpDiastolic: "",
    fundalHeight: "", fetalHeartRate: "", urineProtein: "negative", urineGlucose: "negative",
    hemoglobin: "", nextVisitDate: "", notes: "",
  });
  // Fetal form
  const fetalForm = useForm({
    caseId: "", recordDate: today(), fetalHeartRate: "", kickCountPerHour: "",
    ctgResult: "reactive", movementsInHour: "", notes: "",
  });
  // Delivery form
  const deliveryForm = useForm({
    caseId: "", deliveryDate: today(), deliveryTime: "", deliveryType: "NVD",
    gestationalAge: "", placentaWeight: "", complications: "", doctorName: "",
    assistantName: "", anesthesiaType: "", notes: "",
  });
  // Newborn form
  const newbornForm = useForm({
    caseId: "", deliveryRecordId: "", babyId: "", babyName: "", gender: "female",
    birthDate: today(), birthTime: "", birthWeight: "", birthLength: "",
    headCircumference: "", apgar1min: "", apgar5min: "", bloodGroup: "",
    vaccinationStarted: false, notes: "",
  });
  // Postnatal form
  const postnatalForm = useForm({
    caseId: "", followupDate: today(), followupType: "both", status: "scheduled",
    motherWeight: "", motherBp: "", babyWeight: "", babyVaccines: "", notes: "",
  });
  // Bill form
  const billForm = useForm({
    caseId: "", billDate: today(), billNo: "", packageType: "C-section",
    baseAmount: "", discount: "0", tax: "0", totalAmount: "",
    paymentStatus: "pending", paymentMethod: "cash", notes: "",
  });

  const filteredCases = cases.filter(c =>
    c.patientName.toLowerCase().includes(search.toLowerCase()) ||
    (c.doctorName ?? "").toLowerCase().includes(search.toLowerCase())
  );

  // Stats
  const activeCases    = cases.filter(c => c.status === "anc" || c.status === "admitted").length;
  const deliveredCount = cases.filter(c => c.status === "delivered").length;
  const highRisk       = cases.filter(c => c.riskLevel === "high").length;
  const totalBillAmt   = bills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const scheduledFollowups = postnatal.filter(p => p.status === "scheduled").length;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Maternity & Gynae"
        description="ANC · delivery · newborn · postnatal"
        actions={
          <div className="flex items-center gap-1.5 flex-wrap">
            <Button size="sm" onClick={() => { caseForm.reset(); setEditingCase(null); setCaseDialog(true); }}>
              <Plus className="h-4 w-4 mr-1" /> New Case
            </Button>
            <Button variant="outline" size="sm" onClick={() => { refetchCases(); refetchAnc(); refetchFetal(); refetchDelivery(); refetchNewborns(); refetchPostnatal(); refetchBills(); }}>
              <RefreshCw className="h-4 w-4 mr-1" /> Refresh
            </Button>
          </div>
        }
      />

      <div className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-auto p-4 space-y-4">

          {/* ── Pink Banner ── */}
          <div className="relative overflow-hidden rounded-2xl p-4 md:p-5 text-white shadow-lg"
            style={{background:"linear-gradient(135deg,#ec4899 0%,#db2777 50%,#9d174d 100%)"}}>
            <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full" style={{background:"rgba(255,255,255,0.08)"}} />
            <div className="pointer-events-none absolute right-16 bottom-0 h-28 w-28 rounded-full" style={{background:"rgba(255,255,255,0.05)"}} />
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 shrink-0">
                <Heart className="h-6 w-6 text-white" fill="white" />
              </div>
              <div>
                <h2 className="text-lg font-bold leading-tight">Maternity & Gynae (C-Section Specific)</h2>
                <p className="text-white/70 text-xs">ANC, delivery, newborn, postnatal</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                {label:"Total Cases",      value: cases.length,       color:"bg-white/10"},
                {label:"Active / ANC",     value: activeCases,        color:"bg-white/10"},
                {label:"Delivered",        value: deliveredCount,     color:"bg-white/15"},
                {label:"High Risk",        value: highRisk,           color: highRisk > 0 ? "bg-red-500/30" : "bg-white/10"},
                {label:"Pending Follow-ups",value:scheduledFollowups, color: scheduledFollowups > 0 ? "bg-amber-400/25" : "bg-white/10"},
              ].map(s => (
                <div key={s.label} className={`rounded-xl ${s.color} p-2.5 text-center`}>
                  <p className="text-xl font-bold">{s.value}</p>
                  <p className="text-[10px] text-white/70 leading-tight">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── 6 Feature Cards ── */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
            {([
              {Icon:Activity,      label:"ANC Visit & Pregnancy Tracking",    sub:"EDD, trimester, weight, BP log",     color:"#6366f1", tab:"anc"},
              {Icon:Heart,         label:"Fetal Monitoring Record",            sub:"CTG, fetal heart rate, kick count",   color:"#ec4899", tab:"fetal"},
              {Icon:Baby,          label:"Delivery & Birth Record",            sub:"NVD / C-section, APGAR score",       color:"#10b981", tab:"delivery"},
              {Icon:User,          label:"Newborn Registration",               sub:"Baby ID, weight, vaccination start",  color:"#06b6d4", tab:"newborns"},
              {Icon:Calendar,      label:"Postnatal Follow-up Schedule",       sub:"Mother & baby checkup reminders",    color:"#f59e0b", tab:"postnatal"},
              {Icon:DollarSign,    label:"Maternity Package Billing",          sub:"All-inclusive C-section bill",       color:"#8b5cf6", tab:"billing"},
            ] as const).map(({Icon, label, sub, color, tab}) => (
              <button key={label} onClick={() => setActiveTab(tab)}
                className="flex items-start gap-2.5 rounded-xl border border-border/60 p-3 text-left hover:shadow-md transition-all hover:-translate-y-0.5 bg-card"
                style={{borderLeftColor:color, borderLeftWidth:"3px"}}>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{background:`${color}15`, border:`1px solid ${color}30`}}>
                  <Icon className="h-4 w-4" style={{color}} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold truncate">{label}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">{sub}</p>
                </div>
              </button>
            ))}
          </div>

          {/* ── Tabs ── */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="h-9 w-full justify-start gap-0.5 rounded-xl overflow-x-auto">
              <TabsTrigger value="cases"     className="rounded-lg text-xs gap-1.5"><ClipboardList className="h-3.5 w-3.5" /> Cases</TabsTrigger>
              <TabsTrigger value="anc"       className="rounded-lg text-xs gap-1.5"><Activity     className="h-3.5 w-3.5" /> ANC Visits</TabsTrigger>
              <TabsTrigger value="fetal"     className="rounded-lg text-xs gap-1.5"><Heart        className="h-3.5 w-3.5" /> Fetal</TabsTrigger>
              <TabsTrigger value="delivery"  className="rounded-lg text-xs gap-1.5"><Baby         className="h-3.5 w-3.5" /> Delivery</TabsTrigger>
              <TabsTrigger value="newborns"  className="rounded-lg text-xs gap-1.5"><User         className="h-3.5 w-3.5" /> Newborns</TabsTrigger>
              <TabsTrigger value="postnatal" className="rounded-lg text-xs gap-1.5"><Calendar     className="h-3.5 w-3.5" /> Postnatal{scheduledFollowups > 0 && <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-0 text-[9px] text-white">{scheduledFollowups}</span>}</TabsTrigger>
              <TabsTrigger value="billing"   className="rounded-lg text-xs gap-1.5"><DollarSign   className="h-3.5 w-3.5" /> Billing</TabsTrigger>
            </TabsList>

            {/* ─── Cases Tab ─── */}
            <TabsContent value="cases" className="mt-3 space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input className="pl-8 h-8 text-xs" placeholder="Search by patient or doctor…" value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                {search && <Button variant="ghost" size="sm" className="h-8" onClick={() => setSearch("")}><X className="h-3.5 w-3.5" /></Button>}
              </div>
              {casesLoading ? (
                <div className="flex justify-center py-16 text-muted-foreground text-sm">Loading cases…</div>
              ) : filteredCases.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Heart className="h-12 w-12 text-pink-200 mb-3" />
                  <p className="text-sm font-medium">No maternity cases yet</p>
                  <p className="text-xs text-muted-foreground mb-4">Start by registering the first patient</p>
                  <Button size="sm" onClick={() => setCaseDialog(true)}><Plus className="h-4 w-4 mr-1" /> New Case</Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredCases.map(c => {
                    const tri = calcTrimester(c.lmp);
                    return (
                      <Card key={c.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-sm">{c.patientName}</p>
                              <p className="text-[10px] text-muted-foreground">{c.phone ?? "—"} · {c.age ? `${c.age}y` : "—"}</p>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              <Badge variant="outline" className={`text-[9px] ${statusBadge(c.status)}`}>{c.status?.toUpperCase() ?? "ANC"}</Badge>
                              <Badge variant="outline" className={`text-[9px] ${riskBadge(c.riskLevel)}`}>{c.riskLevel ?? "normal"} risk</Badge>
                            </div>
                          </div>
                          <Separator />
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                            <div><span className="text-muted-foreground">EDD: </span><span className="font-medium">{c.edd || "—"}</span></div>
                            <div><span className="text-muted-foreground">G</span><span className="font-medium">{c.gravida ?? "—"}</span><span className="text-muted-foreground"> P</span><span className="font-medium">{c.para ?? "—"}</span></div>
                            {tri && <div><span className="text-muted-foreground">Trimester: </span><span className="font-semibold text-pink-600">{tri}</span></div>}
                            {c.bloodGroup && <div><span className="text-muted-foreground">Blood: </span><span className="font-medium">{c.bloodGroup}</span></div>}
                            {c.doctorName && <div className="col-span-2"><span className="text-muted-foreground">Dr. </span><span className="font-medium">{c.doctorName}</span></div>}
                          </div>
                          <div className="flex gap-1.5 pt-1">
                            <Button variant="outline" size="sm" className="h-7 flex-1 text-xs gap-1" onClick={() => { setViewCase(c); }}>
                              <Eye className="h-3.5 w-3.5" /> View
                            </Button>
                            <Button variant="outline" size="sm" className="h-7 flex-1 text-xs gap-1" onClick={() => { setEditingCase(c); caseForm.setForm({ patientName:c.patientName, phone:c.phone??"", age:String(c.age??""), bloodGroup:c.bloodGroup??"", lmp:c.lmp??"", edd:c.edd??"", gravida:String(c.gravida??1), para:String(c.para??0), riskLevel:c.riskLevel??"normal", doctorName:c.doctorName??"", status:c.status??"anc", notes:c.notes??"" }); setCaseDialog(true); }}>
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* ─── ANC Visits Tab ─── */}
            <TabsContent value="anc" className="mt-3 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-indigo-500" />
                  <h3 className="text-sm font-semibold">ANC Visit & Pregnancy Tracking</h3>
                  <Badge variant="secondary" className="text-[10px]">{ancVisits.length} visits</Badge>
                </div>
                <Button size="sm" className="h-7 text-xs" onClick={() => { ancForm.reset(); setAncDialog(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Visit
                </Button>
              </div>
              {ancVisits.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
                  <Activity className="h-10 w-10 text-indigo-200 mb-2" />
                  <p className="text-sm font-medium">No ANC visits recorded</p>
                  <p className="text-xs text-muted-foreground">Track weight, BP, fundal height per visit</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        {["Patient","Date","Trim.","Weight","BP","FHR","FH","Next Visit","Notes"].map(h => (
                          <th key={h} className="text-left p-2 font-medium text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ancVisits.map(v => {
                        const c = cases.find(cc => cc.id === v.caseId);
                        return (
                          <tr key={v.id} className="border-b hover:bg-muted/20 transition-colors">
                            <td className="p-2 font-medium">{c?.patientName ?? `Case #${v.caseId}`}</td>
                            <td className="p-2">{v.visitDate}</td>
                            <td className="p-2">{v.trimester ? `T${v.trimester}` : "—"}</td>
                            <td className="p-2">{v.weight ? `${v.weight}kg` : "—"}</td>
                            <td className="p-2">{v.bpSystolic && v.bpDiastolic ? `${v.bpSystolic}/${v.bpDiastolic}` : "—"}</td>
                            <td className="p-2">{v.fetalHeartRate ? `${v.fetalHeartRate}bpm` : "—"}</td>
                            <td className="p-2">{v.fundalHeight ? `${v.fundalHeight}cm` : "—"}</td>
                            <td className="p-2">{v.nextVisitDate || "—"}</td>
                            <td className="p-2 max-w-[120px] truncate text-muted-foreground">{v.notes || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>

            {/* ─── Fetal Monitoring Tab ─── */}
            <TabsContent value="fetal" className="mt-3 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Heart className="h-4 w-4 text-pink-500" />
                  <h3 className="text-sm font-semibold">Fetal Monitoring Record</h3>
                  <Badge variant="secondary" className="text-[10px]">{fetalRecords.length} records</Badge>
                </div>
                <Button size="sm" className="h-7 text-xs" onClick={() => { fetalForm.reset(); setFetalDialog(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Record
                </Button>
              </div>
              {fetalRecords.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
                  <Heart className="h-10 w-10 text-pink-200 mb-2" />
                  <p className="text-sm font-medium">No fetal monitoring records</p>
                  <p className="text-xs text-muted-foreground">CTG results, kick count, heart rate</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {fetalRecords.map(f => {
                    const c = cases.find(cc => cc.id === f.caseId);
                    const ctgColor = f.ctgResult === "reactive" ? "text-emerald-600" : f.ctgResult === "non-reactive" ? "text-red-600" : "text-amber-600";
                    return (
                      <Card key={f.id}>
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold">{c?.patientName ?? `Case #${f.caseId}`}</p>
                            <span className="text-[10px] text-muted-foreground">{f.recordDate}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                            <div className="rounded-lg bg-muted/50 p-2 text-center">
                              <p className="text-muted-foreground">FHR</p>
                              <p className="font-bold text-sm">{f.fetalHeartRate ?? "—"}<span className="text-[9px] font-normal text-muted-foreground"> bpm</span></p>
                            </div>
                            <div className="rounded-lg bg-muted/50 p-2 text-center">
                              <p className="text-muted-foreground">Kicks/hr</p>
                              <p className="font-bold text-sm">{f.kickCountPerHour ?? "—"}</p>
                            </div>
                          </div>
                          {f.ctgResult && (
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <Activity className={`h-3.5 w-3.5 ${ctgColor}`} />
                              <span className={`font-semibold ${ctgColor}`}>CTG: {f.ctgResult}</span>
                            </div>
                          )}
                          {f.notes && <p className="text-[10px] text-muted-foreground italic truncate">{f.notes}</p>}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* ─── Delivery Tab ─── */}
            <TabsContent value="delivery" className="mt-3 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Baby className="h-4 w-4 text-emerald-500" />
                  <h3 className="text-sm font-semibold">Delivery & Birth Records</h3>
                  <Badge variant="secondary" className="text-[10px]">{deliveries.length} deliveries</Badge>
                </div>
                <Button size="sm" className="h-7 text-xs" onClick={() => { deliveryForm.reset(); setDeliveryDialog(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Record
                </Button>
              </div>
              {deliveries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
                  <Baby className="h-10 w-10 text-emerald-200 mb-2" />
                  <p className="text-sm font-medium">No delivery records</p>
                  <p className="text-xs text-muted-foreground">NVD / C-section, APGAR, complications</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {deliveries.map(d => {
                    const c = cases.find(cc => cc.id === d.caseId);
                    const isCSection = d.deliveryType === "C-section";
                    return (
                      <Card key={d.id} className={`border-l-4 ${isCSection ? "border-l-rose-400" : "border-l-emerald-400"}`}>
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold">{c?.patientName ?? `Case #${d.caseId}`}</p>
                              <p className="text-[10px] text-muted-foreground">{d.deliveryDate} {d.deliveryTime && `· ${d.deliveryTime}`}</p>
                            </div>
                            <Badge variant="outline" className={`text-[9px] shrink-0 ${isCSection ? "border-rose-300 text-rose-600 bg-rose-50" : "border-emerald-300 text-emerald-600 bg-emerald-50"}`}>
                              {d.deliveryType}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px]">
                            {d.gestationalAge && <div><span className="text-muted-foreground">GA: </span><span className="font-medium">{d.gestationalAge}w</span></div>}
                            {d.doctorName && <div><span className="text-muted-foreground">Dr. </span><span className="font-medium">{d.doctorName}</span></div>}
                            {d.anesthesiaType && <div><span className="text-muted-foreground">Anesthesia: </span><span className="font-medium">{d.anesthesiaType}</span></div>}
                            {d.complications && <div className="col-span-2 text-amber-600"><AlertTriangle className="h-3 w-3 inline mr-0.5" />{d.complications}</div>}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* ─── Newborns Tab ─── */}
            <TabsContent value="newborns" className="mt-3 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-cyan-500" />
                  <h3 className="text-sm font-semibold">Newborn Registration</h3>
                  <Badge variant="secondary" className="text-[10px]">{newborns.length} newborns</Badge>
                </div>
                <Button size="sm" className="h-7 text-xs" onClick={() => { newbornForm.reset(); setNewbornDialog(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Register Newborn
                </Button>
              </div>
              {newborns.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
                  <Baby className="h-10 w-10 text-cyan-200 mb-2" />
                  <p className="text-sm font-medium">No newborns registered</p>
                  <p className="text-xs text-muted-foreground">Baby ID, weight, APGAR, vaccination</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {newborns.map(nb => {
                    const c = cases.find(cc => cc.id === nb.caseId);
                    return (
                      <Card key={nb.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-100 dark:bg-cyan-950/40">
                              <Baby className="h-4.5 w-4.5 text-cyan-600" />
                            </div>
                            <div>
                              <p className="text-xs font-semibold">{nb.babyName || "Baby (unnamed)"}</p>
                              <p className="text-[10px] text-muted-foreground">{c?.patientName ?? `Case #${nb.caseId}`} · {nb.gender}</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                            {[
                              {l:"Birth Weight", v: nb.birthWeight ? `${nb.birthWeight}kg` : "—"},
                              {l:"Length",       v: nb.birthLength ? `${nb.birthLength}cm` : "—"},
                              {l:"APGAR 1min",   v: nb.apgar1min ?? "—"},
                              {l:"APGAR 5min",   v: nb.apgar5min ?? "—"},
                              {l:"Birth Date",   v: nb.birthDate},
                              {l:"Blood Grp",    v: nb.bloodGroup || "—"},
                            ].map(({l, v}) => (
                              <div key={l} className="rounded-lg bg-muted/40 p-1.5">
                                <p className="text-[9px] text-muted-foreground">{l}</p>
                                <p className="font-semibold">{String(v)}</p>
                              </div>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            {nb.vaccinationStarted
                              ? <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /><span className="text-emerald-600">Vaccination started</span></>
                              : <><Clock className="h-3.5 w-3.5 text-amber-500" /><span className="text-amber-600">Vaccination pending</span></>
                            }
                          </div>
                          {nb.babyId && <p className="text-[10px] text-muted-foreground font-mono">ID: {nb.babyId}</p>}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* ─── Postnatal Tab ─── */}
            <TabsContent value="postnatal" className="mt-3 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-amber-500" />
                  <h3 className="text-sm font-semibold">Postnatal Follow-up Schedule</h3>
                  <Badge variant="secondary" className="text-[10px]">{postnatal.length} scheduled</Badge>
                </div>
                <Button size="sm" className="h-7 text-xs" onClick={() => { postnatalForm.reset(); setPostnatalDialog(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Schedule
                </Button>
              </div>
              {postnatal.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
                  <Calendar className="h-10 w-10 text-amber-200 mb-2" />
                  <p className="text-sm font-medium">No follow-ups scheduled</p>
                  <p className="text-xs text-muted-foreground">Mother & baby checkup reminders</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {postnatal.map(p => {
                    const c = cases.find(cc => cc.id === p.caseId);
                    const statusColor = p.status === "completed" ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20" : p.status === "missed" ? "border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-950/20" : "border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20";
                    return (
                      <div key={p.id} className={`rounded-xl border p-3 flex items-center gap-3 ${statusColor}`}>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-900 shadow-sm border">
                          <Calendar className="h-4 w-4 text-amber-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-semibold">{c?.patientName ?? `Case #${p.caseId}`}</p>
                            <Badge variant="outline" className="text-[9px]">{p.followupType}</Badge>
                            <Badge variant="outline" className="text-[9px]">{p.status}</Badge>
                          </div>
                          <p className="text-[10px] text-muted-foreground">{p.followupDate}</p>
                          {p.notes && <p className="text-[10px] italic text-muted-foreground truncate">{p.notes}</p>}
                        </div>
                        <div className="text-right text-[10px] shrink-0 space-y-0.5">
                          {p.motherBp && <p className="text-muted-foreground">BP: {p.motherBp}</p>}
                          {p.motherWeight && <p className="text-muted-foreground">{p.motherWeight}kg</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* ─── Billing Tab ─── */}
            <TabsContent value="billing" className="mt-3 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-violet-500" />
                  <h3 className="text-sm font-semibold">Maternity Package Billing</h3>
                  <Badge variant="secondary" className="text-[10px]">{bills.length} bills</Badge>
                </div>
                <Button size="sm" className="h-7 text-xs" onClick={() => { billForm.reset(); setBillDialog(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Create Bill
                </Button>
              </div>

              {/* Revenue summary */}
              {bills.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {label:"Total Bills",  value: bills.length,               icon: FileText,  gradient:"from-violet-500 to-violet-600"},
                    {label:"Total Revenue",value: `$${totalBillAmt.toFixed(2)}`,icon: TrendingUp,gradient:"from-emerald-500 to-emerald-600"},
                    {label:"Paid",         value: bills.filter(b=>b.paymentStatus==="paid").length, icon: CheckCircle2, gradient:"from-blue-500 to-blue-600"},
                    {label:"Pending",      value: bills.filter(b=>b.paymentStatus==="pending").length, icon: Clock, gradient:"from-amber-500 to-amber-600"},
                  ].map(s => (
                    <Card key={s.label}><CardContent className="p-3 flex items-center gap-2.5">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br ${s.gradient} shrink-0`}>
                        <s.icon className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{s.label}</p>
                        <p className="text-lg font-bold">{s.value}</p>
                      </div>
                    </CardContent></Card>
                  ))}
                </div>
              )}

              {bills.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
                  <DollarSign className="h-10 w-10 text-violet-200 mb-2" />
                  <p className="text-sm font-medium">No maternity bills yet</p>
                  <p className="text-xs text-muted-foreground">All-inclusive NVD / C-section packages</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {bills.map(b => {
                    const c = cases.find(cc => cc.id === b.caseId);
                    const paidColor = b.paymentStatus === "paid" ? "text-emerald-600 bg-emerald-50 border-emerald-200" : b.paymentStatus === "partial" ? "text-amber-600 bg-amber-50 border-amber-200" : "text-red-600 bg-red-50 border-red-200";
                    return (
                      <div key={b.id} className="rounded-xl border p-3 flex items-center gap-3 hover:bg-muted/20 transition-colors">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-semibold">{c?.patientName ?? `Case #${b.caseId}`}</p>
                            {b.packageType && <Badge variant="outline" className="text-[9px]">{b.packageType}</Badge>}
                            {b.billNo && <span className="text-[10px] font-mono text-muted-foreground">{b.billNo}</span>}
                          </div>
                          <p className="text-[10px] text-muted-foreground">{b.billDate} · {b.paymentMethod}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-violet-600">${Number(b.totalAmount || 0).toFixed(2)}</p>
                          <Badge variant="outline" className={`text-[9px] ${paidColor}`}>{b.paymentStatus}</Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* ══════════════════════════════════════════════
          DIALOGS
      ══════════════════════════════════════════════ */}

      {/* Case Dialog */}
      <Dialog open={caseDialog} onOpenChange={open => { if (!open) { setCaseDialog(false); setEditingCase(null); } }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-pink-500" />
              {editingCase ? "Edit Maternity Case" : "New Maternity Case"}
            </DialogTitle>
            <DialogDescription className="sr-only">Maternity case form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label className="text-xs">Patient Name *</Label>
                <Input className="h-8 text-sm" value={caseForm.form.patientName} onChange={e => caseForm.set("patientName", e.target.value)} /></div>
              <div><Label className="text-xs">Phone</Label>
                <Input className="h-8 text-sm" value={caseForm.form.phone} onChange={e => caseForm.set("phone", e.target.value)} /></div>
              <div><Label className="text-xs">Age</Label>
                <Input type="number" className="h-8 text-sm" value={caseForm.form.age} onChange={e => caseForm.set("age", e.target.value)} /></div>
              <div><Label className="text-xs">Blood Group</Label>
                <Select value={caseForm.form.bloodGroup} onValueChange={v => caseForm.set("bloodGroup", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{["A+","A-","B+","B-","O+","O-","AB+","AB-"].map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Risk Level</Label>
                <Select value={caseForm.form.riskLevel} onValueChange={v => caseForm.set("riskLevel", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="normal">Normal</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">LMP (Last Menstrual Period)</Label>
                <Input type="date" className="h-8 text-sm" value={caseForm.form.lmp} onChange={e => caseForm.set("lmp", e.target.value)} /></div>
              <div><Label className="text-xs">EDD (Estimated Delivery Date)</Label>
                <Input type="date" className="h-8 text-sm" value={caseForm.form.edd} onChange={e => caseForm.set("edd", e.target.value)} /></div>
              <div><Label className="text-xs">Gravida</Label>
                <Input type="number" className="h-8 text-sm" min={1} value={caseForm.form.gravida} onChange={e => caseForm.set("gravida", e.target.value)} /></div>
              <div><Label className="text-xs">Para</Label>
                <Input type="number" className="h-8 text-sm" min={0} value={caseForm.form.para} onChange={e => caseForm.set("para", e.target.value)} /></div>
              <div><Label className="text-xs">Doctor Name</Label>
                <Input className="h-8 text-sm" value={caseForm.form.doctorName} onChange={e => caseForm.set("doctorName", e.target.value)} /></div>
              <div><Label className="text-xs">Status</Label>
                <Select value={caseForm.form.status} onValueChange={v => caseForm.set("status", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="anc">ANC</SelectItem><SelectItem value="admitted">Admitted</SelectItem><SelectItem value="delivered">Delivered</SelectItem><SelectItem value="closed">Closed</SelectItem></SelectContent>
                </Select></div>
              <div className="col-span-2"><Label className="text-xs">Notes</Label>
                <Textarea className="text-sm min-h-[60px]" value={caseForm.form.notes} onChange={e => caseForm.set("notes", e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setCaseDialog(false)}>Cancel</Button>
              <Button size="sm" disabled={!caseForm.form.patientName} onClick={() => {
                const data = { ...caseForm.form, age: Number(caseForm.form.age) || null, gravida: Number(caseForm.form.gravida) || 1, para: Number(caseForm.form.para) || 0 };
                if (editingCase) {
                  apiRequest("PUT", getApiUrl(`/api/maternity/cases/${editingCase.id}`), data)
                    .then(() => { toast({ title: "Case updated" }); refetchCases(); setCaseDialog(false); })
                    .catch(e => toast({ variant: "destructive", title: e.message }));
                } else {
                  createCase.mutate(data);
                  setCaseDialog(false);
                }
              }}>
                {editingCase ? "Update" : "Create"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ANC Visit Dialog */}
      <Dialog open={ancDialog} onOpenChange={setAncDialog}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Activity className="h-5 w-5 text-indigo-500" /> ANC Visit</DialogTitle>
            <DialogDescription className="sr-only">ANC visit form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label className="text-xs">Patient Case *</Label>
                <Select value={ancForm.form.caseId} onValueChange={v => ancForm.set("caseId", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select case" /></SelectTrigger>
                  <SelectContent>{cases.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.patientName}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Visit Date *</Label>
                <Input type="date" className="h-8 text-sm" value={ancForm.form.visitDate} onChange={e => ancForm.set("visitDate", e.target.value)} /></div>
              <div><Label className="text-xs">Trimester</Label>
                <Select value={ancForm.form.trimester} onValueChange={v => ancForm.set("trimester", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent><SelectItem value="1">1st (0–12w)</SelectItem><SelectItem value="2">2nd (13–26w)</SelectItem><SelectItem value="3">3rd (27w+)</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Weight (kg)</Label><Input type="number" className="h-8 text-sm" value={ancForm.form.weight} onChange={e => ancForm.set("weight", e.target.value)} /></div>
              <div><Label className="text-xs">BP Systolic</Label><Input type="number" className="h-8 text-sm" value={ancForm.form.bpSystolic} onChange={e => ancForm.set("bpSystolic", e.target.value)} /></div>
              <div><Label className="text-xs">BP Diastolic</Label><Input type="number" className="h-8 text-sm" value={ancForm.form.bpDiastolic} onChange={e => ancForm.set("bpDiastolic", e.target.value)} /></div>
              <div><Label className="text-xs">Fundal Height (cm)</Label><Input type="number" className="h-8 text-sm" value={ancForm.form.fundalHeight} onChange={e => ancForm.set("fundalHeight", e.target.value)} /></div>
              <div><Label className="text-xs">Fetal Heart Rate (bpm)</Label><Input type="number" className="h-8 text-sm" value={ancForm.form.fetalHeartRate} onChange={e => ancForm.set("fetalHeartRate", e.target.value)} /></div>
              <div><Label className="text-xs">Hemoglobin (g/dL)</Label><Input type="number" className="h-8 text-sm" value={ancForm.form.hemoglobin} onChange={e => ancForm.set("hemoglobin", e.target.value)} /></div>
              <div><Label className="text-xs">Urine Protein</Label>
                <Select value={ancForm.form.urineProtein} onValueChange={v => ancForm.set("urineProtein", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{["negative","trace","+","++","+++"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Urine Glucose</Label>
                <Select value={ancForm.form.urineGlucose} onValueChange={v => ancForm.set("urineGlucose", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{["negative","trace","+","++"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Next Visit Date</Label><Input type="date" className="h-8 text-sm" value={ancForm.form.nextVisitDate} onChange={e => ancForm.set("nextVisitDate", e.target.value)} /></div>
              <div className="col-span-2"><Label className="text-xs">Notes</Label><Textarea className="text-sm min-h-[50px]" value={ancForm.form.notes} onChange={e => ancForm.set("notes", e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setAncDialog(false)}>Cancel</Button>
              <Button size="sm" disabled={!ancForm.form.caseId || !ancForm.form.visitDate} onClick={() => {
                const data = { ...ancForm.form, caseId: Number(ancForm.form.caseId), trimester: Number(ancForm.form.trimester)||null, bpSystolic: Number(ancForm.form.bpSystolic)||null, bpDiastolic: Number(ancForm.form.bpDiastolic)||null, fetalHeartRate: Number(ancForm.form.fetalHeartRate)||null };
                createAnc.mutate(data); setAncDialog(false);
              }}>Save Visit</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Fetal Monitoring Dialog */}
      <Dialog open={fetalDialog} onOpenChange={setFetalDialog}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Heart className="h-5 w-5 text-pink-500" /> Fetal Monitoring Record</DialogTitle>
            <DialogDescription className="sr-only">Fetal monitoring form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label className="text-xs">Patient Case *</Label>
                <Select value={fetalForm.form.caseId} onValueChange={v => fetalForm.set("caseId", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select case" /></SelectTrigger>
                  <SelectContent>{cases.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.patientName}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Record Date *</Label><Input type="date" className="h-8 text-sm" value={fetalForm.form.recordDate} onChange={e => fetalForm.set("recordDate", e.target.value)} /></div>
              <div><Label className="text-xs">Fetal Heart Rate (bpm)</Label><Input type="number" className="h-8 text-sm" value={fetalForm.form.fetalHeartRate} onChange={e => fetalForm.set("fetalHeartRate", e.target.value)} /></div>
              <div><Label className="text-xs">Kick Count / hour</Label><Input type="number" className="h-8 text-sm" value={fetalForm.form.kickCountPerHour} onChange={e => fetalForm.set("kickCountPerHour", e.target.value)} /></div>
              <div><Label className="text-xs">CTG Result</Label>
                <Select value={fetalForm.form.ctgResult} onValueChange={v => fetalForm.set("ctgResult", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="reactive">Reactive</SelectItem><SelectItem value="non-reactive">Non-reactive</SelectItem><SelectItem value="equivocal">Equivocal</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Movements / hour</Label><Input type="number" className="h-8 text-sm" value={fetalForm.form.movementsInHour} onChange={e => fetalForm.set("movementsInHour", e.target.value)} /></div>
              <div className="col-span-2"><Label className="text-xs">Notes</Label><Textarea className="text-sm min-h-[50px]" value={fetalForm.form.notes} onChange={e => fetalForm.set("notes", e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setFetalDialog(false)}>Cancel</Button>
              <Button size="sm" disabled={!fetalForm.form.caseId} onClick={() => {
                createFetal.mutate({ ...fetalForm.form, caseId: Number(fetalForm.form.caseId), fetalHeartRate: Number(fetalForm.form.fetalHeartRate)||null, kickCountPerHour: Number(fetalForm.form.kickCountPerHour)||null, movementsInHour: Number(fetalForm.form.movementsInHour)||null });
                setFetalDialog(false);
              }}>Save Record</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delivery Record Dialog */}
      <Dialog open={deliveryDialog} onOpenChange={setDeliveryDialog}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Baby className="h-5 w-5 text-emerald-500" /> Delivery & Birth Record</DialogTitle>
            <DialogDescription className="sr-only">Delivery record form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label className="text-xs">Patient Case *</Label>
                <Select value={deliveryForm.form.caseId} onValueChange={v => deliveryForm.set("caseId", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select case" /></SelectTrigger>
                  <SelectContent>{cases.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.patientName}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Delivery Date *</Label><Input type="date" className="h-8 text-sm" value={deliveryForm.form.deliveryDate} onChange={e => deliveryForm.set("deliveryDate", e.target.value)} /></div>
              <div><Label className="text-xs">Delivery Time</Label><Input type="time" className="h-8 text-sm" value={deliveryForm.form.deliveryTime} onChange={e => deliveryForm.set("deliveryTime", e.target.value)} /></div>
              <div><Label className="text-xs">Delivery Type *</Label>
                <Select value={deliveryForm.form.deliveryType} onValueChange={v => deliveryForm.set("deliveryType", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="NVD">NVD (Normal Vaginal)</SelectItem><SelectItem value="C-section">C-Section</SelectItem><SelectItem value="Forceps">Forceps</SelectItem><SelectItem value="Vacuum">Vacuum</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Gestational Age (weeks)</Label><Input type="number" className="h-8 text-sm" value={deliveryForm.form.gestationalAge} onChange={e => deliveryForm.set("gestationalAge", e.target.value)} /></div>
              <div><Label className="text-xs">Anesthesia Type</Label>
                <Select value={deliveryForm.form.anesthesiaType} onValueChange={v => deliveryForm.set("anesthesiaType", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{["General","Spinal","Epidural","Local","None"].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Doctor Name</Label><Input className="h-8 text-sm" value={deliveryForm.form.doctorName} onChange={e => deliveryForm.set("doctorName", e.target.value)} /></div>
              <div><Label className="text-xs">Assistant Name</Label><Input className="h-8 text-sm" value={deliveryForm.form.assistantName} onChange={e => deliveryForm.set("assistantName", e.target.value)} /></div>
              <div className="col-span-2"><Label className="text-xs">Complications</Label><Input className="h-8 text-sm" placeholder="None / describe" value={deliveryForm.form.complications} onChange={e => deliveryForm.set("complications", e.target.value)} /></div>
              <div className="col-span-2"><Label className="text-xs">Notes</Label><Textarea className="text-sm min-h-[50px]" value={deliveryForm.form.notes} onChange={e => deliveryForm.set("notes", e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setDeliveryDialog(false)}>Cancel</Button>
              <Button size="sm" disabled={!deliveryForm.form.caseId || !deliveryForm.form.deliveryDate || !deliveryForm.form.deliveryType} onClick={() => {
                createDel.mutate({ ...deliveryForm.form, caseId: Number(deliveryForm.form.caseId), gestationalAge: Number(deliveryForm.form.gestationalAge)||null });
                setDeliveryDialog(false);
              }}>Save Record</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Newborn Dialog */}
      <Dialog open={newbornDialog} onOpenChange={setNewbornDialog}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Baby className="h-5 w-5 text-cyan-500" /> Register Newborn</DialogTitle>
            <DialogDescription className="sr-only">Newborn registration form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label className="text-xs">Maternity Case *</Label>
                <Select value={newbornForm.form.caseId} onValueChange={v => newbornForm.set("caseId", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select case" /></SelectTrigger>
                  <SelectContent>{cases.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.patientName}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Baby ID</Label><Input className="h-8 text-sm" placeholder="e.g. BABY-001" value={newbornForm.form.babyId} onChange={e => newbornForm.set("babyId", e.target.value)} /></div>
              <div><Label className="text-xs">Baby Name</Label><Input className="h-8 text-sm" value={newbornForm.form.babyName} onChange={e => newbornForm.set("babyName", e.target.value)} /></div>
              <div><Label className="text-xs">Gender</Label>
                <Select value={newbornForm.form.gender} onValueChange={v => newbornForm.set("gender", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="female">Female</SelectItem><SelectItem value="male">Male</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Blood Group</Label>
                <Select value={newbornForm.form.bloodGroup} onValueChange={v => newbornForm.set("bloodGroup", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{["A+","A-","B+","B-","O+","O-","AB+","AB-"].map(bg => <SelectItem key={bg} value={bg}>{bg}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Birth Date *</Label><Input type="date" className="h-8 text-sm" value={newbornForm.form.birthDate} onChange={e => newbornForm.set("birthDate", e.target.value)} /></div>
              <div><Label className="text-xs">Birth Time</Label><Input type="time" className="h-8 text-sm" value={newbornForm.form.birthTime} onChange={e => newbornForm.set("birthTime", e.target.value)} /></div>
              <div><Label className="text-xs">Birth Weight (kg)</Label><Input type="number" step="0.001" className="h-8 text-sm" value={newbornForm.form.birthWeight} onChange={e => newbornForm.set("birthWeight", e.target.value)} /></div>
              <div><Label className="text-xs">Birth Length (cm)</Label><Input type="number" className="h-8 text-sm" value={newbornForm.form.birthLength} onChange={e => newbornForm.set("birthLength", e.target.value)} /></div>
              <div><Label className="text-xs">Head Circumference (cm)</Label><Input type="number" className="h-8 text-sm" value={newbornForm.form.headCircumference} onChange={e => newbornForm.set("headCircumference", e.target.value)} /></div>
              <div><Label className="text-xs">APGAR 1min</Label><Input type="number" min={0} max={10} className="h-8 text-sm" value={newbornForm.form.apgar1min} onChange={e => newbornForm.set("apgar1min", e.target.value)} /></div>
              <div><Label className="text-xs">APGAR 5min</Label><Input type="number" min={0} max={10} className="h-8 text-sm" value={newbornForm.form.apgar5min} onChange={e => newbornForm.set("apgar5min", e.target.value)} /></div>
              <div className="col-span-2 flex items-center gap-2">
                <input type="checkbox" id="vaccStart" checked={!!newbornForm.form.vaccinationStarted} onChange={e => newbornForm.set("vaccinationStarted", e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="vaccStart" className="text-xs cursor-pointer">Vaccination already started</Label>
              </div>
              <div className="col-span-2"><Label className="text-xs">Notes</Label><Textarea className="text-sm min-h-[50px]" value={newbornForm.form.notes} onChange={e => newbornForm.set("notes", e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setNewbornDialog(false)}>Cancel</Button>
              <Button size="sm" disabled={!newbornForm.form.caseId || !newbornForm.form.birthDate} onClick={() => {
                createNewborn.mutate({ ...newbornForm.form, caseId: Number(newbornForm.form.caseId), deliveryRecordId: Number(newbornForm.form.deliveryRecordId)||null, apgar1min: Number(newbornForm.form.apgar1min)||null, apgar5min: Number(newbornForm.form.apgar5min)||null });
                setNewbornDialog(false);
              }}>Register</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Postnatal Dialog */}
      <Dialog open={postnatalDialog} onOpenChange={setPostnatalDialog}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Calendar className="h-5 w-5 text-amber-500" /> Schedule Postnatal Follow-up</DialogTitle>
            <DialogDescription className="sr-only">Postnatal follow-up form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label className="text-xs">Patient Case *</Label>
                <Select value={postnatalForm.form.caseId} onValueChange={v => postnatalForm.set("caseId", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select case" /></SelectTrigger>
                  <SelectContent>{cases.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.patientName}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Follow-up Date *</Label><Input type="date" className="h-8 text-sm" value={postnatalForm.form.followupDate} onChange={e => postnatalForm.set("followupDate", e.target.value)} /></div>
              <div><Label className="text-xs">Type</Label>
                <Select value={postnatalForm.form.followupType} onValueChange={v => postnatalForm.set("followupType", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="both">Both (Mother & Baby)</SelectItem><SelectItem value="mother">Mother only</SelectItem><SelectItem value="baby">Baby only</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Status</Label>
                <Select value={postnatalForm.form.status} onValueChange={v => postnatalForm.set("status", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="scheduled">Scheduled</SelectItem><SelectItem value="completed">Completed</SelectItem><SelectItem value="missed">Missed</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Mother Weight (kg)</Label><Input type="number" className="h-8 text-sm" value={postnatalForm.form.motherWeight} onChange={e => postnatalForm.set("motherWeight", e.target.value)} /></div>
              <div><Label className="text-xs">Mother BP</Label><Input placeholder="120/80" className="h-8 text-sm" value={postnatalForm.form.motherBp} onChange={e => postnatalForm.set("motherBp", e.target.value)} /></div>
              <div><Label className="text-xs">Baby Weight (kg)</Label><Input type="number" step="0.001" className="h-8 text-sm" value={postnatalForm.form.babyWeight} onChange={e => postnatalForm.set("babyWeight", e.target.value)} /></div>
              <div><Label className="text-xs">Baby Vaccines Given</Label><Input placeholder="BCG, Hep-B…" className="h-8 text-sm" value={postnatalForm.form.babyVaccines} onChange={e => postnatalForm.set("babyVaccines", e.target.value)} /></div>
              <div className="col-span-2"><Label className="text-xs">Notes</Label><Textarea className="text-sm min-h-[50px]" value={postnatalForm.form.notes} onChange={e => postnatalForm.set("notes", e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setPostnatalDialog(false)}>Cancel</Button>
              <Button size="sm" disabled={!postnatalForm.form.caseId || !postnatalForm.form.followupDate} onClick={() => {
                createPost.mutate({ ...postnatalForm.form, caseId: Number(postnatalForm.form.caseId) });
                setPostnatalDialog(false);
              }}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Billing Dialog */}
      <Dialog open={billDialog} onOpenChange={setBillDialog}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><DollarSign className="h-5 w-5 text-violet-500" /> Maternity Package Bill</DialogTitle>
            <DialogDescription className="sr-only">Maternity billing form</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label className="text-xs">Patient Case *</Label>
                <Select value={billForm.form.caseId} onValueChange={v => billForm.set("caseId", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select case" /></SelectTrigger>
                  <SelectContent>{cases.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.patientName}</SelectItem>)}</SelectContent>
                </Select></div>
              <div><Label className="text-xs">Bill Date *</Label><Input type="date" className="h-8 text-sm" value={billForm.form.billDate} onChange={e => billForm.set("billDate", e.target.value)} /></div>
              <div><Label className="text-xs">Bill No.</Label><Input placeholder="BILL-MAT-001" className="h-8 text-sm" value={billForm.form.billNo} onChange={e => billForm.set("billNo", e.target.value)} /></div>
              <div><Label className="text-xs">Package Type</Label>
                <Select value={billForm.form.packageType} onValueChange={v => billForm.set("packageType", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="C-section">C-Section (All-inclusive)</SelectItem><SelectItem value="NVD">NVD (Normal Delivery)</SelectItem><SelectItem value="ANC-only">ANC Package</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Base Amount ($)</Label><Input type="number" className="h-8 text-sm" value={billForm.form.baseAmount} onChange={e => { billForm.set("baseAmount", e.target.value); const total = Number(e.target.value) - Number(billForm.form.discount) + Number(billForm.form.tax); billForm.set("totalAmount", String(total)); }} /></div>
              <div><Label className="text-xs">Discount ($)</Label><Input type="number" className="h-8 text-sm" value={billForm.form.discount} onChange={e => { billForm.set("discount", e.target.value); const total = Number(billForm.form.baseAmount) - Number(e.target.value) + Number(billForm.form.tax); billForm.set("totalAmount", String(total)); }} /></div>
              <div><Label className="text-xs">Tax ($)</Label><Input type="number" className="h-8 text-sm" value={billForm.form.tax} onChange={e => { billForm.set("tax", e.target.value); const total = Number(billForm.form.baseAmount) - Number(billForm.form.discount) + Number(e.target.value); billForm.set("totalAmount", String(total)); }} /></div>
              <div><Label className="text-xs font-semibold">Total Amount ($)</Label><Input type="number" className="h-8 text-sm font-bold" value={billForm.form.totalAmount} onChange={e => billForm.set("totalAmount", e.target.value)} /></div>
              <div><Label className="text-xs">Payment Status</Label>
                <Select value={billForm.form.paymentStatus} onValueChange={v => billForm.set("paymentStatus", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="pending">Pending</SelectItem><SelectItem value="partial">Partial</SelectItem><SelectItem value="paid">Paid</SelectItem></SelectContent>
                </Select></div>
              <div><Label className="text-xs">Payment Method</Label>
                <Select value={billForm.form.paymentMethod} onValueChange={v => billForm.set("paymentMethod", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{["cash","card","bank_transfer","bKash","insurance"].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                </Select></div>
              <div className="col-span-2"><Label className="text-xs">Notes</Label><Textarea className="text-sm min-h-[50px]" value={billForm.form.notes} onChange={e => billForm.set("notes", e.target.value)} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setBillDialog(false)}>Cancel</Button>
              <Button size="sm" className="bg-violet-600 hover:bg-violet-700" disabled={!billForm.form.caseId || !billForm.form.billDate} onClick={() => {
                createBill.mutate({ ...billForm.form, caseId: Number(billForm.form.caseId) });
                setBillDialog(false);
              }}>Create Bill</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Case Dialog */}
      {viewCase && (
        <Dialog open={!!viewCase} onOpenChange={open => { if (!open) setViewCase(null); }}>
          <DialogContent className="w-[calc(100%-2rem)] max-w-lg sm:max-w-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Heart className="h-5 w-5 text-pink-500" /> {viewCase.patientName}</DialogTitle>
              <DialogDescription className="sr-only">Maternity case details</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  {l:"Patient",     v: viewCase.patientName},
                  {l:"Phone",       v: viewCase.phone || "—"},
                  {l:"Age",         v: viewCase.age ? `${viewCase.age}y` : "—"},
                  {l:"Blood Group", v: viewCase.bloodGroup || "—"},
                  {l:"LMP",         v: viewCase.lmp || "—"},
                  {l:"EDD",         v: viewCase.edd || "—"},
                  {l:"Gravida",     v: viewCase.gravida ?? "—"},
                  {l:"Para",        v: viewCase.para ?? "—"},
                  {l:"Risk",        v: viewCase.riskLevel || "normal"},
                  {l:"Doctor",      v: viewCase.doctorName || "—"},
                  {l:"Status",      v: viewCase.status || "anc"},
                ].map(({l, v}) => (
                  <div key={l}>
                    <p className="text-xs text-muted-foreground">{l}</p>
                    <p className="font-medium">{String(v)}</p>
                  </div>
                ))}
                {viewCase.notes && <div className="col-span-2"><p className="text-xs text-muted-foreground">Notes</p><p className="font-medium">{viewCase.notes}</p></div>}
              </div>
              <Separator />
              <div className="grid grid-cols-3 gap-2">
                {[
                  {label:"ANC Visits",  count: ancVisits.filter(v => v.caseId === viewCase.id).length, color:"text-indigo-600"},
                  {label:"Fetal Rec.",  count: fetalRecords.filter(v => v.caseId === viewCase.id).length, color:"text-pink-600"},
                  {label:"Follow-ups",  count: postnatal.filter(v => v.caseId === viewCase.id).length, color:"text-amber-600"},
                ].map(s => (
                  <div key={s.label} className="rounded-xl bg-muted/50 p-2.5 text-center">
                    <p className={`text-xl font-bold ${s.color}`}>{s.count}</p>
                    <p className="text-[10px] text-muted-foreground">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => { setSelectedCaseId(viewCase.id); ancForm.set("caseId", String(viewCase.id)); setViewCase(null); setAncDialog(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add ANC Visit
                </Button>
                <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => { setSelectedCaseId(viewCase.id); deliveryForm.set("caseId", String(viewCase.id)); setViewCase(null); setDeliveryDialog(true); }}>
                  <Baby className="h-3.5 w-3.5 mr-1" /> Delivery Record
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
