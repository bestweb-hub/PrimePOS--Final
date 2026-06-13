import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Plus, Search, Trash2, Edit, Eye, Clock, Users, Stethoscope,
  Package, FileText, AlertTriangle, CheckCircle, Calendar,
  Activity, ChevronRight, X, DollarSign, Heart, Shield,
} from "lucide-react";

/* ─── types ─────────────────────────────────────────────── */
interface OtBooking {
  id: number; bookingId: string; patientName: string; procedureName: string;
  otRoom?: string; scheduledDate: string; scheduledTime?: string;
  surgeonName?: string; anesthetistName?: string; anesthesiaType?: string;
  consentForm?: boolean; anesthesiaNotes?: string;
  preOpVitals?: { bp?: string; pulse?: string; spo2?: string; temp?: string };
  startTime?: string; endTime?: string; durationMinutes?: number;
  recoveryRoom?: string; postOpNotes?: string; dischargeNotes?: string;
  roomCharge?: string; surgeonFee?: string; anesthetistFee?: string;
  consumablesCost?: string; totalBillAmount?: string;
  status: string; notes?: string; createdAt: string;
}
interface OtConsumable {
  id: number; bookingId: number; itemName: string; category?: string;
  quantity: number; unitCost?: string; totalCost?: string;
}
interface OtIncident {
  id: number; bookingId?: number; incidentType?: string; severity?: string;
  description: string; actionTaken?: string; reportedBy?: string; occurredAt?: string;
}

/* ─── status config ─────────────────────────────────────── */
const STATUS_CFG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  scheduled:   { label: "Scheduled",   color: "#6366f1", bg: "#6366f115", icon: Calendar   },
  in_progress: { label: "In Progress", color: "#f59e0b", bg: "#f59e0b15", icon: Activity   },
  completed:   { label: "Completed",   color: "#10b981", bg: "#10b98115", icon: CheckCircle },
  cancelled:   { label: "Cancelled",   color: "#f43f5e", bg: "#f43f5e15", icon: X          },
};
const SEV_CFG: Record<string, { color: string; bg: string }> = {
  low:      { color: "#10b981", bg: "#10b98115" },
  medium:   { color: "#f59e0b", bg: "#f59e0b15" },
  high:     { color: "#f97316", bg: "#f9731615" },
  critical: { color: "#f43f5e", bg: "#f43f5e15" },
};

const ANESTHESIA_TYPES = ["General", "Spinal", "Epidural", "Local", "Regional", "Sedation"];
const CONSUMABLE_CATEGORIES = ["Sutures", "Gloves", "Gauze", "Drapes", "Instruments", "Medications", "IV Supplies", "Other"];

/* ─── empty form ────────────────────────────────────────── */
const EMPTY_BOOKING = {
  bookingId: "", patientName: "", procedureName: "", otRoom: "",
  scheduledDate: "", scheduledTime: "", surgeonName: "", anesthetistName: "",
  anesthesiaType: "", consentForm: false, anesthesiaNotes: "",
  preOpVitals: { bp: "", pulse: "", spo2: "", temp: "" },
  startTime: "", endTime: "", durationMinutes: undefined as number | undefined,
  recoveryRoom: "", postOpNotes: "", dischargeNotes: "",
  roomCharge: "0", surgeonFee: "0", anesthetistFee: "0",
  consumablesCost: "0", totalBillAmount: "0",
  status: "scheduled", notes: "",
};

/* ══════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════ */
export default function OperationTheatrePage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [showDetail, setShowDetail] = useState<OtBooking | null>(null);
  const [editBooking, setEditBooking] = useState<OtBooking | null>(null);
  const [form, setForm] = useState({ ...EMPTY_BOOKING });
  const [activeTab, setActiveTab] = useState("bookings");

  /* consumable form */
  const [cForm, setCForm] = useState({ itemName: "", category: "Sutures", quantity: 1, unitCost: "0" });
  const [showCForm, setShowCForm] = useState(false);
  /* incident form */
  const [iForm, setIForm] = useState({ incidentType: "complication", severity: "low", description: "", actionTaken: "", reportedBy: "", occurredAt: "" });
  const [showIForm, setShowIForm] = useState(false);

  /* ── queries ── */
  const { data: bookings = [], isLoading } = useQuery<OtBooking[]>({
    queryKey: ["/api/ot/bookings", search, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (statusFilter !== "all") params.set("status", statusFilter);
      const res = await apiRequest("GET", `/api/ot/bookings?${params}`);
      return res.json();
    },
  });

  const { data: consumables = [] } = useQuery<OtConsumable[]>({
    queryKey: ["/api/ot/consumables", showDetail?.id],
    queryFn: async () => {
      if (!showDetail?.id) return [];
      const res = await apiRequest("GET", `/api/ot/bookings/${showDetail.id}/consumables`);
      return res.json();
    },
    enabled: !!showDetail?.id,
  });

  const { data: incidents = [] } = useQuery<OtIncident[]>({
    queryKey: ["/api/ot/incidents"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/ot/incidents");
      return res.json();
    },
  });

  /* ── mutations ── */
  const invalidate = () => qc.invalidateQueries({ queryKey: ["/api/ot/bookings"] });

  const createMut = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/ot/bookings", data).then(r => r.json()),
    onSuccess: () => { invalidate(); setShowForm(false); toast({ title: "OT Booking created" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => apiRequest("PUT", `/api/ot/bookings/${id}`, data).then(r => r.json()),
    onSuccess: (updated) => {
      invalidate();
      setEditBooking(null);
      setShowDetail(updated);
      toast({ title: "Booking updated" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
  const deleteMut = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/ot/bookings/${id}`),
    onSuccess: () => { invalidate(); setShowDetail(null); toast({ title: "Booking deleted" }); },
  });
  const createC = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/ot/consumables", data).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/ot/consumables", showDetail?.id] });
      setShowCForm(false);
      setCForm({ itemName: "", category: "Sutures", quantity: 1, unitCost: "0" });
    },
  });
  const deleteC = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/ot/consumables/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/ot/consumables", showDetail?.id] }),
  });
  const createI = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/ot/incidents", data).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/ot/incidents"] });
      setShowIForm(false);
      setIForm({ incidentType: "complication", severity: "low", description: "", actionTaken: "", reportedBy: "", occurredAt: "" });
    },
  });
  const deleteI = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/ot/incidents/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/ot/incidents"] }),
  });

  /* ── helpers ── */
  async function openNew() {
    const res = await apiRequest("GET", "/api/ot/next-id");
    const { bookingId } = await res.json();
    setForm({ ...EMPTY_BOOKING, bookingId });
    setEditBooking(null);
    setShowForm(true);
  }
  function openEdit(b: OtBooking) {
    setForm({
      ...EMPTY_BOOKING, ...b,
      preOpVitals: (b.preOpVitals as any) || { bp: "", pulse: "", spo2: "", temp: "" },
      durationMinutes: b.durationMinutes ?? undefined,
    });
    setEditBooking(b);
    setShowForm(true);
  }
  function handleSubmit() {
    const data = { ...form };
    if (editBooking) updateMut.mutate({ id: editBooking.id, data });
    else createMut.mutate(data);
  }

  /* ── stats ── */
  const stats = {
    total:       bookings.length,
    scheduled:   bookings.filter(b => b.status === "scheduled").length,
    inProgress:  bookings.filter(b => b.status === "in_progress").length,
    completed:   bookings.filter(b => b.status === "completed").length,
    cancelled:   bookings.filter(b => b.status === "cancelled").length,
  };

  /* ── label helper ── */
  const f = (v?: string) => v && v !== "0" ? v : "—";

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Operation Theatre (OT)" description="Full surgical workflow management" />

      <div className="flex-1 overflow-auto p-4 md:p-5 space-y-4">

        {/* ── Stats ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total Bookings", value: stats.total,      from: "#6366f1", to: "#8b5cf6", icon: Calendar   },
            { label: "Scheduled",      value: stats.scheduled,  from: "#6366f1", to: "#818cf8", icon: Clock      },
            { label: "In Progress",    value: stats.inProgress, from: "#f59e0b", to: "#f97316", icon: Activity   },
            { label: "Completed",      value: stats.completed,  from: "#10b981", to: "#06b6d4", icon: CheckCircle},
            { label: "Cancelled",      value: stats.cancelled,  from: "#f43f5e", to: "#ec4899", icon: X          },
          ].map(({ label, value, from, to, icon: Icon }) => (
            <div key={label} className="relative overflow-hidden rounded-2xl p-4 text-white shadow-md"
              style={{ background: `linear-gradient(135deg,${from},${to})` }}>
              <div className="pointer-events-none absolute -right-4 -top-4 h-20 w-20 rounded-full opacity-20"
                style={{ background: "rgba(255,255,255,0.5)" }} />
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-[10px] text-white/65 font-semibold uppercase tracking-widest mt-0.5">{label}</p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                  <Icon className="h-4.5 w-4.5 text-white" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Tabs ─────────────────────────────────────── */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <TabsList className="rounded-xl h-9">
              <TabsTrigger value="bookings"  className="rounded-lg text-xs">📋 OT Bookings</TabsTrigger>
              <TabsTrigger value="incidents" className="rounded-lg text-xs">⚠️ Incidents</TabsTrigger>
            </TabsList>
            {activeTab === "bookings" && (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input placeholder="Search patient, procedure…" value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-8 h-8 w-56 text-xs rounded-xl" />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 w-36 text-xs rounded-xl">
                    <SelectValue placeholder="All status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" className="h-8 text-xs rounded-xl gap-1.5"
                  style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none" }}
                  onClick={openNew}>
                  <Plus className="h-3.5 w-3.5" /> New OT Booking
                </Button>
              </div>
            )}
            {activeTab === "incidents" && (
              <Button size="sm" className="h-8 text-xs rounded-xl gap-1.5"
                style={{ background: "linear-gradient(135deg,#f43f5e,#ec4899)", border: "none" }}
                onClick={() => setShowIForm(true)}>
                <Plus className="h-3.5 w-3.5" /> Log Incident
              </Button>
            )}
          </div>

          {/* ── Bookings Tab ────────────────────────── */}
          <TabsContent value="bookings" className="mt-3">
            <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
              {isLoading ? (
                <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">Loading…</div>
              ) : bookings.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 gap-2">
                  <Calendar className="h-10 w-10 text-muted-foreground/20" />
                  <p className="text-sm text-muted-foreground">No OT bookings yet</p>
                  <Button size="sm" variant="outline" className="mt-1 text-xs rounded-xl" onClick={openNew}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Create First Booking
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 bg-muted/40">
                        {["Booking ID","Patient","Procedure","Room","Date & Time","Surgeon","Status","Actions"].map(h => (
                          <th key={h} className="px-4 py-2.5 text-left text-[10px] font-bold text-muted-foreground uppercase tracking-widest whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map(b => {
                        const sc = STATUS_CFG[b.status] || STATUS_CFG.scheduled;
                        const SIcon = sc.icon;
                        return (
                          <tr key={b.id} className="border-t border-border/40 hover:bg-muted/20 transition-colors">
                            <td className="px-4 py-3">
                              <span className="text-xs font-mono font-bold text-indigo-500">{b.bookingId}</span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                  style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)" }}>
                                  {b.patientName.split(" ").map(n => n[0]).join("").slice(0,2).toUpperCase()}
                                </div>
                                <span className="font-medium text-xs">{b.patientName}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 max-w-[140px]">
                              <span className="text-xs text-muted-foreground truncate block">{b.procedureName}</span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs">{b.otRoom || "—"}</span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <p className="text-xs font-medium">{b.scheduledDate}</p>
                              {b.scheduledTime && <p className="text-[10px] text-muted-foreground">{b.scheduledTime}</p>}
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs text-muted-foreground">{b.surgeonName || "—"}</span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
                                style={{ color: sc.color, background: sc.bg }}>
                                <SIcon className="h-2.5 w-2.5" />{sc.label}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1">
                                <button onClick={() => setShowDetail(b)}
                                  className="p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-indigo-500 transition-colors">
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => openEdit(b)}
                                  className="p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-500/10 text-amber-500 transition-colors">
                                  <Edit className="h-3.5 w-3.5" />
                                </button>
                                <button onClick={() => { if (confirm("Delete this booking?")) deleteMut.mutate(b.id); }}
                                  className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 text-red-500 transition-colors">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── Incidents Tab ────────────────────────── */}
          <TabsContent value="incidents" className="mt-3">
            <div className="rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
              {incidents.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 gap-2">
                  <Shield className="h-10 w-10 text-muted-foreground/20" />
                  <p className="text-sm text-muted-foreground">No incidents logged</p>
                </div>
              ) : (
                <div className="divide-y divide-border/40">
                  {incidents.map(inc => {
                    const sv = SEV_CFG[inc.severity || "low"];
                    return (
                      <div key={inc.id} className="flex items-start gap-4 px-5 py-4 hover:bg-muted/20 transition-colors">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ background: sv.bg }}>
                          <AlertTriangle className="h-4 w-4" style={{ color: sv.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-sm font-semibold capitalize">{(inc.incidentType||"complication").replace(/_/g," ")}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full capitalize"
                              style={{ color: sv.color, background: sv.bg }}>{inc.severity}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">{inc.description}</p>
                          {inc.actionTaken && <p className="text-xs text-muted-foreground mt-0.5"><span className="font-medium">Action:</span> {inc.actionTaken}</p>}
                          <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground">
                            {inc.reportedBy && <span>By: {inc.reportedBy}</span>}
                            {inc.occurredAt && <span>{inc.occurredAt}</span>}
                          </div>
                        </div>
                        <button onClick={() => { if (confirm("Delete?")) deleteI.mutate(inc.id); }}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 transition-colors shrink-0">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* ══════ BOOKING FORM DIALOG ══════════════════════ */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg"
                style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)" }}>
                <Calendar className="h-3.5 w-3.5 text-white" />
              </div>
              {editBooking ? "Edit OT Booking" : "New OT Booking"}
              <span className="ml-auto text-xs font-mono text-muted-foreground">{form.bookingId}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-2">
            {/* Section 1: Basic Info */}
            <section>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> OT Booking & Scheduling
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium mb-1 block">Patient Name *</label>
                  <Input value={form.patientName} onChange={e => setForm(f => ({ ...f, patientName: e.target.value }))}
                    placeholder="Full name" className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Procedure / Surgery *</label>
                  <Input value={form.procedureName} onChange={e => setForm(f => ({ ...f, procedureName: e.target.value }))}
                    placeholder="e.g. C-Section, Appendectomy" className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">OT Room</label>
                  <Input value={form.otRoom} onChange={e => setForm(f => ({ ...f, otRoom: e.target.value }))}
                    placeholder="e.g. OT-1" className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Scheduled Date *</label>
                  <Input type="date" value={form.scheduledDate} onChange={e => setForm(f => ({ ...f, scheduledDate: e.target.value }))}
                    className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Scheduled Time</label>
                  <Input type="time" value={form.scheduledTime} onChange={e => setForm(f => ({ ...f, scheduledTime: e.target.value }))}
                    className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Status</label>
                  <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                    <SelectTrigger className="h-8 text-xs rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(STATUS_CFG).map(([k, v]) => <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            {/* Section 2: Surgeon & Team */}
            <section>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" /> Surgeon & Anesthetist Assignment
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium mb-1 block">Surgeon Name</label>
                  <Input value={form.surgeonName} onChange={e => setForm(f => ({ ...f, surgeonName: e.target.value }))}
                    placeholder="Dr. Name" className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Anesthetist Name</label>
                  <Input value={form.anesthetistName} onChange={e => setForm(f => ({ ...f, anesthetistName: e.target.value }))}
                    placeholder="Dr. Name" className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Anesthesia Type</label>
                  <Select value={form.anesthesiaType} onValueChange={v => setForm(f => ({ ...f, anesthesiaType: v }))}>
                    <SelectTrigger className="h-8 text-xs rounded-xl"><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>{ANESTHESIA_TYPES.map(t => <SelectItem key={t} value={t} className="text-xs">{t}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            {/* Section 3: Pre-op */}
            <section>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Heart className="h-3.5 w-3.5" /> Pre-op Patient Preparation
              </h3>
              <div className="grid grid-cols-4 gap-3 mb-3">
                {(["bp","pulse","spo2","temp"] as const).map(k => (
                  <div key={k}>
                    <label className="text-xs font-medium mb-1 block uppercase">{k === "spo2" ? "SpO2" : k}</label>
                    <Input value={form.preOpVitals?.[k] || ""} placeholder={k === "bp" ? "120/80" : k === "spo2" ? "98%" : k === "temp" ? "37°C" : "72"}
                      onChange={e => setForm(f => ({ ...f, preOpVitals: { ...f.preOpVitals, [k]: e.target.value } }))}
                      className="h-8 text-xs rounded-xl" />
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 mb-3">
                <input type="checkbox" id="consent" checked={form.consentForm}
                  onChange={e => setForm(f => ({ ...f, consentForm: e.target.checked }))}
                  className="rounded" />
                <label htmlFor="consent" className="text-xs font-medium">Consent form signed</label>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Anesthesia Notes</label>
                <Textarea value={form.anesthesiaNotes} onChange={e => setForm(f => ({ ...f, anesthesiaNotes: e.target.value }))}
                  placeholder="Pre-op anesthesia notes…" rows={2} className="text-xs rounded-xl resize-none" />
              </div>
            </section>

            {/* Section 4: Surgery Timeline */}
            <section>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> Surgery Timeline
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium mb-1 block">Start Time</label>
                  <Input type="time" value={form.startTime} onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))}
                    className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">End Time</label>
                  <Input type="time" value={form.endTime} onChange={e => setForm(f => ({ ...f, endTime: e.target.value }))}
                    className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Duration (mins)</label>
                  <Input type="number" value={form.durationMinutes || ""} onChange={e => setForm(f => ({ ...f, durationMinutes: Number(e.target.value) || undefined }))}
                    placeholder="e.g. 90" className="h-8 text-xs rounded-xl" />
                </div>
              </div>
            </section>

            {/* Section 5: Post-op */}
            <section>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5" /> Post-op & Recovery
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium mb-1 block">Recovery Room</label>
                  <Input value={form.recoveryRoom} onChange={e => setForm(f => ({ ...f, recoveryRoom: e.target.value }))}
                    placeholder="e.g. Recovery Ward 2" className="h-8 text-xs rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">Post-op Notes</label>
                  <Input value={form.postOpNotes} onChange={e => setForm(f => ({ ...f, postOpNotes: e.target.value }))}
                    placeholder="Post-operative observations" className="h-8 text-xs rounded-xl" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium mb-1 block">Discharge Notes</label>
                  <Textarea value={form.dischargeNotes} onChange={e => setForm(f => ({ ...f, dischargeNotes: e.target.value }))}
                    placeholder="Discharge instructions…" rows={2} className="text-xs rounded-xl resize-none" />
                </div>
              </div>
            </section>

            {/* Section 6: Billing */}
            <section>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5" /> OT Billing
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Room Charge", key: "roomCharge" as const },
                  { label: "Surgeon Fee", key: "surgeonFee" as const },
                  { label: "Anesthetist Fee", key: "anesthetistFee" as const },
                  { label: "Total Bill", key: "totalBillAmount" as const },
                ].map(({ label, key }) => (
                  <div key={key}>
                    <label className="text-xs font-medium mb-1 block">{label}</label>
                    <Input type="number" step="0.01" value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                      className="h-8 text-xs rounded-xl" />
                  </div>
                ))}
              </div>
            </section>

            {/* Notes */}
            <div>
              <label className="text-xs font-medium mb-1 block">General Notes</label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Any additional notes…" rows={2} className="text-xs rounded-xl resize-none" />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" className="rounded-xl text-xs" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button size="sm" className="rounded-xl text-xs gap-1.5"
                style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none" }}
                onClick={handleSubmit} disabled={createMut.isPending || updateMut.isPending}>
                {editBooking ? "Save Changes" : "Create Booking"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ══════ DETAIL DRAWER ════════════════════════════ */}
      <Dialog open={!!showDetail} onOpenChange={() => setShowDetail(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
          {showDetail && (() => {
            const sc = STATUS_CFG[showDetail.status] || STATUS_CFG.scheduled;
            const SIcon = sc.icon;
            const vitals = showDetail.preOpVitals as any || {};
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-base">
                    <Stethoscope className="h-4 w-4 text-indigo-500" />
                    {showDetail.procedureName}
                    <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                      style={{ color: sc.color, background: sc.bg }}>
                      <SIcon className="h-3 w-3" />{sc.label}
                    </span>
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <Tabs defaultValue="overview">
                    <TabsList className="rounded-xl h-8 text-xs">
                      <TabsTrigger value="overview"    className="rounded-lg text-xs">Overview</TabsTrigger>
                      <TabsTrigger value="preop"       className="rounded-lg text-xs">Pre-op</TabsTrigger>
                      <TabsTrigger value="consumables" className="rounded-lg text-xs">Consumables</TabsTrigger>
                      <TabsTrigger value="billing"     className="rounded-lg text-xs">Billing</TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview" className="mt-3 space-y-3">
                      {[
                        { label:"Booking ID",    value:showDetail.bookingId,    icon:FileText  },
                        { label:"Patient",       value:showDetail.patientName,  icon:Users     },
                        { label:"OT Room",       value:showDetail.otRoom||"—",  icon:Activity  },
                        { label:"Date & Time",   value:`${showDetail.scheduledDate} ${showDetail.scheduledTime||""}`, icon:Calendar },
                        { label:"Surgeon",       value:showDetail.surgeonName||"—",  icon:Stethoscope },
                        { label:"Anesthetist",   value:showDetail.anesthetistName||"—", icon:Shield },
                        { label:"Anesthesia",    value:showDetail.anesthesiaType||"—", icon:Heart },
                        { label:"Duration",      value:showDetail.durationMinutes ? `${showDetail.durationMinutes} min` : "—", icon:Clock },
                        { label:"Recovery Room", value:showDetail.recoveryRoom||"—", icon:Activity },
                      ].map(({ label, value, icon:Icon }) => (
                        <div key={label} className="flex items-center gap-3 text-sm">
                          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-muted">
                            <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <span className="text-muted-foreground text-xs w-28 shrink-0">{label}</span>
                          <span className="text-xs font-medium">{value}</span>
                        </div>
                      ))}
                      {showDetail.postOpNotes && (
                        <div className="rounded-xl bg-muted/50 p-3">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Post-op Notes</p>
                          <p className="text-xs">{showDetail.postOpNotes}</p>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="preop" className="mt-3 space-y-3">
                      <div className="grid grid-cols-4 gap-2">
                        {[["BP", vitals.bp], ["Pulse", vitals.pulse], ["SpO2", vitals.spo2], ["Temp", vitals.temp]].map(([k, v]) => (
                          <div key={k} className="rounded-xl border border-border/50 p-3 text-center">
                            <p className="text-[10px] text-muted-foreground font-semibold mb-0.5">{k}</p>
                            <p className="text-sm font-bold">{v || "—"}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <div className={`h-4 w-4 rounded flex items-center justify-center ${showDetail.consentForm ? "bg-emerald-500" : "bg-muted"}`}>
                          {showDetail.consentForm && <CheckCircle className="h-3 w-3 text-white" />}
                        </div>
                        <span>Consent form {showDetail.consentForm ? "signed" : "not signed"}</span>
                      </div>
                      {showDetail.anesthesiaNotes && (
                        <div className="rounded-xl bg-muted/50 p-3">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Anesthesia Notes</p>
                          <p className="text-xs">{showDetail.anesthesiaNotes}</p>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="consumables" className="mt-3 space-y-3">
                      <div className="flex justify-end">
                        <Button size="sm" variant="outline" className="h-7 text-xs rounded-xl gap-1"
                          onClick={() => setShowCForm(true)}>
                          <Plus className="h-3 w-3" /> Add Consumable
                        </Button>
                      </div>
                      {consumables.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-24 text-muted-foreground">
                          <Package className="h-7 w-7 mb-1 opacity-20" />
                          <p className="text-xs">No consumables logged</p>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-border/50 overflow-hidden">
                          <table className="w-full text-xs">
                            <thead><tr className="bg-muted/40">
                              {["Item","Category","Qty","Unit Cost","Total",""].map(h =>
                                <th key={h} className="px-3 py-2 text-left text-[10px] font-bold text-muted-foreground uppercase">{h}</th>)}
                            </tr></thead>
                            <tbody>
                              {consumables.map(c => (
                                <tr key={c.id} className="border-t border-border/30">
                                  <td className="px-3 py-2 font-medium">{c.itemName}</td>
                                  <td className="px-3 py-2 text-muted-foreground">{c.category}</td>
                                  <td className="px-3 py-2">{c.quantity}</td>
                                  <td className="px-3 py-2">${c.unitCost}</td>
                                  <td className="px-3 py-2 font-semibold">${c.totalCost}</td>
                                  <td className="px-3 py-2">
                                    <button onClick={() => deleteC.mutate(c.id)} className="text-red-400 hover:text-red-600">
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {showCForm && (
                        <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-500/5 p-3 space-y-2">
                          <p className="text-xs font-bold">Add Consumable</p>
                          <div className="grid grid-cols-2 gap-2">
                            <Input placeholder="Item name" value={cForm.itemName} onChange={e => setCForm(f => ({ ...f, itemName: e.target.value }))} className="h-7 text-xs rounded-lg" />
                            <Select value={cForm.category} onValueChange={v => setCForm(f => ({ ...f, category: v }))}>
                              <SelectTrigger className="h-7 text-xs rounded-lg"><SelectValue /></SelectTrigger>
                              <SelectContent>{CONSUMABLE_CATEGORIES.map(c => <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>)}</SelectContent>
                            </Select>
                            <Input type="number" placeholder="Qty" value={cForm.quantity} onChange={e => setCForm(f => ({ ...f, quantity: Number(e.target.value) }))} className="h-7 text-xs rounded-lg" />
                            <Input type="number" step="0.01" placeholder="Unit cost" value={cForm.unitCost} onChange={e => setCForm(f => ({ ...f, unitCost: e.target.value }))} className="h-7 text-xs rounded-lg" />
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" className="h-7 text-xs rounded-lg flex-1"
                              style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)", border: "none" }}
                              onClick={() => createC.mutate({ bookingId: showDetail.id, ...cForm, totalCost: (Number(cForm.quantity) * Number(cForm.unitCost)).toFixed(2) })}>
                              Add
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-xs rounded-lg" onClick={() => setShowCForm(false)}>Cancel</Button>
                          </div>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="billing" className="mt-3">
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { label:"Room Charge",     value:showDetail.roomCharge,     color:"#6366f1" },
                          { label:"Surgeon Fee",      value:showDetail.surgeonFee,     color:"#10b981" },
                          { label:"Anesthetist Fee",  value:showDetail.anesthetistFee, color:"#f59e0b" },
                          { label:"Consumables Cost", value:showDetail.consumablesCost,color:"#06b6d4" },
                        ].map(({ label, value, color }) => (
                          <div key={label} className="rounded-xl border border-border/50 p-4"
                            style={{ background: `${color}08` }}>
                            <p className="text-xs text-muted-foreground mb-1">{label}</p>
                            <p className="text-xl font-bold" style={{ color }}>${value || "0.00"}</p>
                          </div>
                        ))}
                        <div className="col-span-2 rounded-xl border-2 p-4"
                          style={{ borderColor: "#6366f133", background: "#6366f108" }}>
                          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Total Bill Amount</p>
                          <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                            ${showDetail.totalBillAmount || "0.00"}
                          </p>
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* ══════ INCIDENT FORM ════════════════════════════ */}
      <Dialog open={showIForm} onOpenChange={setShowIForm}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-rose-500" /> Log Incident / Complication
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium mb-1 block">Type</label>
                <Select value={iForm.incidentType} onValueChange={v => setIForm(f => ({ ...f, incidentType: v }))}>
                  <SelectTrigger className="h-8 text-xs rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["complication","equipment_failure","adverse_reaction","medication_error","other"].map(t =>
                      <SelectItem key={t} value={t} className="text-xs capitalize">{t.replace(/_/g," ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Severity</label>
                <Select value={iForm.severity} onValueChange={v => setIForm(f => ({ ...f, severity: v }))}>
                  <SelectTrigger className="h-8 text-xs rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["low","medium","high","critical"].map(s =>
                      <SelectItem key={s} value={s} className="text-xs capitalize">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">Description *</label>
              <Textarea value={iForm.description} onChange={e => setIForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Describe what happened…" rows={3} className="text-xs rounded-xl resize-none" />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block">Action Taken</label>
              <Input value={iForm.actionTaken} onChange={e => setIForm(f => ({ ...f, actionTaken: e.target.value }))}
                placeholder="Immediate actions taken" className="h-8 text-xs rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium mb-1 block">Reported By</label>
                <Input value={iForm.reportedBy} onChange={e => setIForm(f => ({ ...f, reportedBy: e.target.value }))}
                  placeholder="Name" className="h-8 text-xs rounded-xl" />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Time Occurred</label>
                <Input type="datetime-local" value={iForm.occurredAt} onChange={e => setIForm(f => ({ ...f, occurredAt: e.target.value }))}
                  className="h-8 text-xs rounded-xl" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" className="rounded-xl text-xs" onClick={() => setShowIForm(false)}>Cancel</Button>
              <Button size="sm" className="rounded-xl text-xs"
                style={{ background: "linear-gradient(135deg,#f43f5e,#ec4899)", border: "none" }}
                disabled={!iForm.description || createI.isPending}
                onClick={() => createI.mutate(iForm)}>Log Incident</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
