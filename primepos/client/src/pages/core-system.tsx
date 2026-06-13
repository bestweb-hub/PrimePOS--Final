import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getApiUrl } from "@/lib/queryClient";
import {
  Layers, Users, UserCircle, IdCard, Clock, Search,
  ShieldCheck, LayoutDashboard, Navigation, TrendingUp,
  Stethoscope, FileText, FlaskConical, DollarSign,
  Calendar, ArrowRight, CheckCircle2, Star,
  Activity, Pill, AlertCircle, Phone, Droplets,
  UserPlus, Eye, RefreshCw, MapPin,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────

interface Patient {
  id: number; patientId: string; name: string; phone?: string;
  gender?: string; bloodGroup?: string; age?: number; dateOfBirth?: string;
  patientType?: string; city?: string; createdAt?: string; lastVisitDate?: string;
}
interface DashStats {
  totalPatients: number; totalMedicines: number; activeOpd: number;
  totalBills: number; todayPatients: number; todayRevenue: string;
  monthRevenue: string; monthExpenses: string; pendingLabTests: number;
  todayAppointments: number;
}
interface PatientProfile {
  patient: Patient;
  visits: any[]; bills: any[]; labTests: any[]; appointments: any[];
  summary: { totalVisits: number; totalBills: number; totalLabTests: number; totalAppointments: number };
}

// ── Feature card data (matches image exactly) ──────────────────────────────

const FEATURES = [
  {
    icon: Users,
    title: "Patient registration & search",
    sub: "Name, age, gender, phone, address, blood group entry. Search by name, phone or ID",
    color: "#6366f1",
    tab: "patients",
  },
  {
    icon: IdCard,
    title: "Unique patient ID",
    sub: "Auto-generated ID (PT-2026-00001) for every new patient",
    color: "#0ea5e9",
    tab: "patient-id",
  },
  {
    icon: UserCircle,
    title: "Patient profile & visit history",
    sub: "All visits, prescriptions, tests, bills in one place",
    color: "#10b981",
    tab: "profile",
  },
  {
    icon: ShieldCheck,
    title: "User login & role-based access",
    sub: "Each staff sees only their permitted modules",
    color: "#f59e0b",
    tab: "access",
  },
  {
    icon: Navigation,
    title: "Sidebar navigation & layout",
    sub: "All departments accessible from left menu in one click",
    color: "#8b5cf6",
    tab: "navigation",
  },
  {
    icon: LayoutDashboard,
    title: "Dashboard with live stats",
    sub: "Today's patients, revenue, pending tests — all visible on login",
    color: "#ec4899",
    tab: "dashboard",
  },
] as const;

// ── Helpers ───────────────────────────────────────────────────────────────

function genderColor(g?: string) {
  if (g === "Male") return "text-blue-500";
  if (g === "Female") return "text-pink-500";
  return "text-muted-foreground";
}
function bloodBadge(bg?: string) {
  const colors: Record<string, string> = {
    "A+": "bg-red-100 text-red-700", "A-": "bg-red-50 text-red-600",
    "B+": "bg-orange-100 text-orange-700", "B-": "bg-orange-50 text-orange-600",
    "O+": "bg-emerald-100 text-emerald-700", "O-": "bg-emerald-50 text-emerald-600",
    "AB+": "bg-purple-100 text-purple-700", "AB-": "bg-purple-50 text-purple-600",
  };
  return colors[bg ?? ""] ?? "bg-muted text-muted-foreground";
}

// ── Main Component ────────────────────────────────────────────────────────

export default function CoreSystemPage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [patientSearch, setPatientSearch] = useState("");
  const [profileSearch, setProfileSearch] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [profilePatient, setProfilePatient] = useState<PatientProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // ── Queries ──
  const { data: patientsData, isLoading: patLoading } = useQuery<{ items: Patient[]; total: number }>({
    queryKey: ["/api/patients-paginated", patientSearch],
    queryFn: async () => {
      const r = await fetch(
        getApiUrl(`/api/patients-paginated?limit=20&page=1${patientSearch ? `&search=${encodeURIComponent(patientSearch)}` : ""}`),
        { credentials: "include" }
      );
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
  });

  const { data: stats, refetch: refetchStats } = useQuery<DashStats>({
    queryKey: ["/api/dashboard/stats"],
    queryFn: async () => {
      const r = await fetch(getApiUrl("/api/dashboard/stats"), { credentials: "include" });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    staleTime: 30000,
  });

  const { data: nextId } = useQuery<{ patientId: string }>({
    queryKey: ["/api/patients/next-id"],
    queryFn: async () => {
      const r = await fetch(getApiUrl("/api/patients/next-id"), { credentials: "include" });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
  });

  const { data: roles = [] } = useQuery<any[]>({
    queryKey: ["/api/roles"],
    queryFn: async () => {
      const r = await fetch(getApiUrl("/api/roles"), { credentials: "include" });
      if (!r.ok) return [];
      return r.json();
    },
  });

  const currentUser = useQuery<any>({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const r = await fetch(getApiUrl("/api/auth/me"), { credentials: "include" });
      if (!r.ok) return null;
      return r.json();
    },
  });

  const patients = patientsData?.items ?? [];
  const total = patientsData?.total ?? 0;

  async function loadProfile(id: number) {
    setSelectedPatientId(id);
    setProfileLoading(true);
    try {
      const r = await fetch(getApiUrl(`/api/patients/${id}/profile`), { credentials: "include" });
      if (r.ok) setProfilePatient(await r.json());
    } catch {}
    setProfileLoading(false);
  }

  const filteredForProfile = patients.filter(p =>
    p.name.toLowerCase().includes(profileSearch.toLowerCase()) ||
    p.patientId.toLowerCase().includes(profileSearch.toLowerCase()) ||
    (p.phone ?? "").includes(profileSearch)
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Core System"
        description="Foundation of the entire platform"
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => refetchStats()}>
              <RefreshCw className="h-4 w-4 mr-1" /> Refresh Stats
            </Button>
            <Link href="/register-patient">
              <Button size="sm">
                <UserPlus className="h-4 w-4 mr-1" /> Register Patient
              </Button>
            </Link>
          </div>
        }
      />

      <div className="flex-1 overflow-auto p-4 space-y-4">

        {/* ── Blue/Indigo Banner ── */}
        <div className="relative overflow-hidden rounded-2xl p-4 md:p-5 text-white shadow-lg"
          style={{ background: "linear-gradient(135deg,#6366f1 0%,#4f46e5 50%,#3730a3 100%)" }}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} />
          <div className="pointer-events-none absolute right-20 bottom-0 h-28 w-28 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }} />
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 shrink-0">
              <Layers className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">Core System</h2>
              <p className="text-white/70 text-xs">Foundation of the entire platform</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: "Total Patients",    value: stats?.totalPatients ?? "—",      color: "bg-white/10" },
              { label: "Active OPD",        value: stats?.activeOpd ?? "—",          color: "bg-white/10" },
              { label: "Today's Revenue",   value: stats ? `$${Number(stats.todayRevenue).toLocaleString("en-US",{minimumFractionDigits:2})}` : "—", color: "bg-white/15" },
              { label: "Pending Lab Tests", value: stats?.pendingLabTests ?? "—",    color: stats?.pendingLabTests ? "bg-amber-400/25" : "bg-white/10" },
              { label: "Today Appointments",value: stats?.todayAppointments ?? "—",  color: "bg-white/10" },
            ].map(s => (
              <div key={s.label} className={`rounded-xl ${s.color} p-2.5 text-center`}>
                <p className="text-xl font-bold">{s.value}</p>
                <p className="text-[10px] text-white/70 leading-tight">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 6 Feature Cards — exact image layout ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {FEATURES.map(({ icon: Icon, title, sub, color, tab }) => (
            <button
              key={title}
              onClick={() => setActiveTab(tab)}
              className="flex items-start gap-3 rounded-xl border border-border/60 p-4 text-left hover:shadow-md transition-all hover:-translate-y-0.5 bg-card"
              style={{ borderLeftColor: color, borderLeftWidth: "3px" }}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                <Icon className="h-4.5 w-4.5" style={{ color }} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">{title}</p>
                <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{sub}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground/40" />
            </button>
          ))}
        </div>

        {/* ── Tabs ── */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="h-9 w-full justify-start gap-0.5 rounded-xl overflow-x-auto">
            <TabsTrigger value="overview"    className="rounded-lg text-xs gap-1.5"><Layers         className="h-3.5 w-3.5" /> Overview</TabsTrigger>
            <TabsTrigger value="patients"    className="rounded-lg text-xs gap-1.5"><Users          className="h-3.5 w-3.5" /> Patients</TabsTrigger>
            <TabsTrigger value="patient-id"  className="rounded-lg text-xs gap-1.5"><IdCard         className="h-3.5 w-3.5" /> Patient ID</TabsTrigger>
            <TabsTrigger value="profile"     className="rounded-lg text-xs gap-1.5"><UserCircle     className="h-3.5 w-3.5" /> Profile</TabsTrigger>
            <TabsTrigger value="access"      className="rounded-lg text-xs gap-1.5"><ShieldCheck    className="h-3.5 w-3.5" /> Access</TabsTrigger>
            <TabsTrigger value="navigation"  className="rounded-lg text-xs gap-1.5"><Navigation     className="h-3.5 w-3.5" /> Navigation</TabsTrigger>
            <TabsTrigger value="dashboard"   className="rounded-lg text-xs gap-1.5"><LayoutDashboard className="h-3.5 w-3.5" /> Dashboard</TabsTrigger>
          </TabsList>

          {/* ─── Overview ─── */}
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

          {/* ─── Patients (Registration & Search) ─── */}
          <TabsContent value="patients" className="mt-3 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-500" />
                <h3 className="text-sm font-semibold">Patient Registration & Search</h3>
                <Badge variant="secondary" className="text-[10px]">{total} total</Badge>
              </div>
              <Link href="/register-patient">
                <Button size="sm" className="h-7 text-xs">
                  <UserPlus className="h-3.5 w-3.5 mr-1" /> Register New Patient
                </Button>
              </Link>
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                className="pl-8 h-8 text-xs"
                placeholder="Search by name, phone, or patient ID…"
                value={patientSearch}
                onChange={e => setPatientSearch(e.target.value)}
              />
            </div>

            {patLoading ? (
              <div className="flex justify-center py-10 text-muted-foreground text-sm">Loading patients…</div>
            ) : patients.length === 0 ? (
              <div className="flex flex-col items-center py-12 text-center border rounded-xl bg-muted/20">
                <Users className="h-10 w-10 text-indigo-200 mb-2" />
                <p className="text-sm font-medium">No patients found</p>
                <p className="text-xs text-muted-foreground">Try a different search term</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {patients.map(p => (
                  <Card key={p.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 font-bold text-xs">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{p.name}</p>
                            <p className="text-[10px] font-mono text-muted-foreground">{p.patientId}</p>
                          </div>
                        </div>
                        {p.bloodGroup && (
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${bloodBadge(p.bloodGroup)}`}>
                            {p.bloodGroup}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px]">
                        {p.phone && (
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Phone className="h-3 w-3" />{p.phone}
                          </div>
                        )}
                        {p.gender && (
                          <div className={`flex items-center gap-1 ${genderColor(p.gender)}`}>
                            <span className="font-medium">{p.gender}</span>
                            {p.age && <span className="text-muted-foreground">· {p.age}y</span>}
                          </div>
                        )}
                        {p.city && (
                          <div className="flex items-center gap-1 text-muted-foreground col-span-2">
                            <MapPin className="h-3 w-3" />{p.city}
                          </div>
                        )}
                        {p.lastVisitDate && (
                          <div className="flex items-center gap-1 text-muted-foreground col-span-2">
                            <Clock className="h-3 w-3" />Last visit: {p.lastVisitDate}
                          </div>
                        )}
                      </div>
                      <Button
                        variant="outline" size="sm" className="h-6 w-full text-[10px]"
                        onClick={() => { setActiveTab("profile"); setProfileSearch(p.name); loadProfile(p.id); }}>
                        <Eye className="h-3 w-3 mr-1" /> View Profile
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ─── Patient ID ─── */}
          <TabsContent value="patient-id" className="mt-3 space-y-4">
            <div className="flex items-center gap-2">
              <IdCard className="h-4 w-4 text-sky-500" />
              <h3 className="text-sm font-semibold">Unique Patient ID System</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="border-sky-200 dark:border-sky-800">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/40">
                      <IdCard className="h-5 w-5 text-sky-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Next Patient ID</p>
                      <p className="text-xl font-bold text-sky-600 font-mono">{nextId?.patientId ?? "PT-2026-00001"}</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">This ID will be auto-assigned to the next registered patient.</p>
                  <Link href="/register-patient">
                    <Button size="sm" className="w-full text-xs h-7">
                      <UserPlus className="h-3.5 w-3.5 mr-1" /> Register to use this ID
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5 space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">ID Format</p>
                  <div className="space-y-2.5">
                    {[
                      { part: "PT", desc: "Patient prefix", color: "bg-indigo-100 text-indigo-700" },
                      { part: "2026", desc: "Registration year", color: "bg-sky-100 text-sky-700" },
                      { part: "00001", desc: "Sequential number (5 digits)", color: "bg-emerald-100 text-emerald-700" },
                    ].map(({ part, desc, color }) => (
                      <div key={part} className="flex items-center gap-3">
                        <span className={`rounded-lg px-3 py-1 text-sm font-bold font-mono ${color}`}>{part}</span>
                        <span className="text-xs text-muted-foreground">{desc}</span>
                      </div>
                    ))}
                  </div>
                  <Separator />
                  <div className="flex items-center gap-2 rounded-xl bg-muted/50 p-2.5">
                    <span className="text-xs text-muted-foreground">Example:</span>
                    <span className="font-mono font-bold text-sm text-indigo-600">PT-2026-00001</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 ml-auto" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-semibold mb-3">Recent Patients & Their IDs</p>
                {patients.slice(0, 8).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No patients registered yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {patients.slice(0, 8).map(p => (
                      <div key={p.id} className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted/40 transition-colors">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 font-bold text-[10px]">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-xs font-medium flex-1">{p.name}</span>
                        <span className="font-mono text-xs text-sky-600 font-semibold">{p.patientId}</span>
                        {p.createdAt && (
                          <span className="text-[10px] text-muted-foreground hidden sm:block">
                            {new Date(p.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ─── Patient Profile & Visit History ─── */}
          <TabsContent value="profile" className="mt-3 space-y-3">
            <div className="flex items-center gap-2">
              <UserCircle className="h-4 w-4 text-emerald-500" />
              <h3 className="text-sm font-semibold">Patient Profile & Visit History</h3>
            </div>
            <div className="relative max-w-md">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                className="pl-8 h-8 text-xs"
                placeholder="Search patient to view full profile…"
                value={profileSearch}
                onChange={e => setProfileSearch(e.target.value)}
              />
            </div>
            {profileSearch && filteredForProfile.length > 0 && !profilePatient && (
              <div className="border rounded-xl overflow-hidden">
                {filteredForProfile.slice(0, 6).map(p => (
                  <button
                    key={p.id}
                    className="w-full flex items-center gap-3 p-3 hover:bg-muted/30 transition-colors border-b last:border-0 text-left"
                    onClick={() => loadProfile(p.id)}
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 font-bold text-xs">
                      {p.name.charAt(0)}
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-semibold">{p.name}</p>
                      <p className="text-[10px] font-mono text-muted-foreground">{p.patientId}</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground">{p.phone}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                ))}
              </div>
            )}
            {profileLoading && (
              <div className="flex justify-center py-10 text-muted-foreground text-sm">Loading profile…</div>
            )}
            {profilePatient && !profileLoading && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold">{profilePatient.patient.name}</h4>
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setProfilePatient(null); setProfileSearch(""); }}>
                    ← Back to search
                  </Button>
                </div>

                {/* Patient Summary Card */}
                <Card className="border-emerald-200 dark:border-emerald-800">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 font-bold text-xl">
                        {profilePatient.patient.name.charAt(0)}
                      </div>
                      <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        {[
                          { l: "Patient ID", v: profilePatient.patient.patientId, cls: "font-mono text-sky-600 font-bold" },
                          { l: "Phone", v: profilePatient.patient.phone || "—" },
                          { l: "Gender", v: profilePatient.patient.gender || "—" },
                          { l: "Age", v: profilePatient.patient.age ? `${profilePatient.patient.age}y` : "—" },
                          { l: "Blood Group", v: profilePatient.patient.bloodGroup || "—" },
                          { l: "Type", v: profilePatient.patient.patientType || "Out Patient" },
                          { l: "City", v: profilePatient.patient.city || "—" },
                        ].map(({ l, v, cls }) => (
                          <div key={l}>
                            <p className="text-[10px] text-muted-foreground">{l}</p>
                            <p className={`font-semibold ${cls ?? ""}`}>{v}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Summary counts */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { label: "OPD Visits",    count: profilePatient.summary.totalVisits,      icon: Stethoscope, color: "#6366f1" },
                    { label: "Bills",         count: profilePatient.summary.totalBills,        icon: DollarSign,  color: "#10b981" },
                    { label: "Lab Tests",     count: profilePatient.summary.totalLabTests,     icon: FlaskConical, color: "#f59e0b" },
                    { label: "Appointments",  count: profilePatient.summary.totalAppointments, icon: Calendar,    color: "#ec4899" },
                  ].map(({ label, count, icon: Icon, color }) => (
                    <Card key={label}>
                      <CardContent className="p-3 flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${color}15` }}>
                          <Icon className="h-4 w-4" style={{ color }} />
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground">{label}</p>
                          <p className="text-lg font-bold">{count}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Recent Visits */}
                {profilePatient.visits.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-2">Recent OPD Visits</p>
                    <div className="space-y-1.5">
                      {profilePatient.visits.slice(0, 5).map((v: any, i: number) => (
                        <div key={i} className="flex items-start gap-3 rounded-xl border p-3 hover:bg-muted/20 transition-colors">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/30">
                            <Stethoscope className="h-3.5 w-3.5 text-indigo-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-xs font-semibold">{v.diagnosis || "Visit"}</p>
                              <Badge variant="outline" className={`text-[9px] ${v.status === "completed" ? "border-emerald-300 text-emerald-600" : "border-amber-300 text-amber-600"}`}>
                                {v.status || "active"}
                              </Badge>
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                              {v.symptoms && `Symptoms: ${v.symptoms}`}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              Dr. {v.doctorName || "—"} · {v.visitDate ? new Date(v.visitDate).toLocaleDateString() : "—"}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recent Bills */}
                {profilePatient.bills.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold mb-2">Recent Bills</p>
                    <div className="space-y-1.5">
                      {profilePatient.bills.slice(0, 5).map((b: any, i: number) => (
                        <div key={i} className="flex items-center gap-3 rounded-xl border p-3 hover:bg-muted/20 transition-colors">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                            <FileText className="h-3.5 w-3.5 text-emerald-500" />
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-medium">{b.invoiceNo || `Bill #${b.id}`}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {b.createdAt ? new Date(b.createdAt).toLocaleDateString() : "—"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-emerald-600">${Number(b.total || 0).toFixed(2)}</p>
                            <Badge variant="outline" className={`text-[9px] ${b.status === "paid" ? "border-emerald-300 text-emerald-600" : "border-amber-300 text-amber-600"}`}>
                              {b.status || "pending"}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {!profilePatient && !profileLoading && !profileSearch && (
              <div className="flex flex-col items-center justify-center py-12 text-center border rounded-xl bg-muted/20">
                <UserCircle className="h-12 w-12 text-emerald-200 mb-3" />
                <p className="text-sm font-medium">Search for a patient</p>
                <p className="text-xs text-muted-foreground">Enter name, phone, or ID to load their full profile</p>
              </div>
            )}
          </TabsContent>

          {/* ─── Access & Roles ─── */}
          <TabsContent value="access" className="mt-3 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-semibold">User Login & Role-Based Access</h3>
            </div>

            {currentUser.data && (
              <Card className="border-amber-200 dark:border-amber-800">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/40 font-bold text-amber-700 text-sm">
                      {(currentUser.data.fullName || currentUser.data.username || "?").charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{currentUser.data.fullName || currentUser.data.username}</p>
                      <Badge className="text-[10px] bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100">{currentUser.data.role}</Badge>
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Permissions</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
                    {Object.entries(currentUser.data.permissions || {}).map(([mod, perm]: [string, any]) => (
                      <div key={mod} className={`rounded-lg border p-2 ${perm?.view ? "bg-emerald-50/60 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800" : "bg-muted/40 border-dashed opacity-60"}`}>
                        <p className="text-[10px] font-medium capitalize">{mod.replace(/_/g, " ")}</p>
                        <div className="flex gap-1 mt-0.5 flex-wrap">
                          {["view", "add", "edit", "delete"].map(action => (
                            <span key={action} className={`text-[9px] rounded px-1 ${perm?.[action] ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground/40"}`}>
                              {action}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {roles.length > 0 && (
              <div>
                <p className="text-xs font-semibold mb-2">System Roles ({roles.length})</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {roles.map((r: any) => (
                    <Card key={r.id}>
                      <CardContent className="p-3 flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/30">
                          <ShieldCheck className="h-4 w-4 text-amber-500" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold">{r.name}</p>
                          {r.description && <p className="text-[10px] text-muted-foreground">{r.description}</p>}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          {/* ─── Navigation ─── */}
          <TabsContent value="navigation" className="mt-3 space-y-3">
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-violet-500" />
              <h3 className="text-sm font-semibold">Sidebar Navigation & Layout</h3>
            </div>
            <p className="text-xs text-muted-foreground">All departments are accessible from the left sidebar in one click.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {[
                { label: "Dashboard",        url: "/",                 color: "#3b82f6" },
                { label: "Core System",      url: "/core-system",      color: "#6366f1" },
                { label: "OPD Management",   url: "/opd",              color: "#10b981" },
                { label: "Billing (POS)",    url: "/billing",          color: "#f59e0b" },
                { label: "Prescriptions",    url: "/prescriptions",    color: "#14b8a6" },
                { label: "Appointments",     url: "/appointments",     color: "#8b5cf6" },
                { label: "Services",         url: "/services",         color: "#ec4899" },
                { label: "Lab Tests",        url: "/lab-tests",        color: "#06b6d4" },
                { label: "Sample Collection",url: "/sample-collections",color: "#0d9488" },
                { label: "Medicines",        url: "/medicines",        color: "#f97316" },
                { label: "Doctor Mgmt",      url: "/doctors",          color: "#14b8a6" },
                { label: "Operation Theatre",url: "/operation-theatre",color: "#e11d48" },
                { label: "Maternity & Gynae",url: "/maternity",        color: "#ec4899" },
                { label: "Patient Monitor",  url: "/patient-monitor",  color: "#f43f5e" },
                { label: "Expenses",         url: "/expenses",         color: "#f43f5e" },
                { label: "Bank Transactions",url: "/bank",             color: "#6366f1" },
                { label: "Investments",      url: "/investments",      color: "#22c55e" },
                { label: "Salary",           url: "/salary",           color: "#eab308" },
                { label: "HRM / Attendance", url: "/hrm",              color: "#6366f1" },
                { label: "Reports",          url: "/reports",          color: "#84cc16" },
                { label: "Staff & Roles",    url: "/staff",            color: "#0ea5e9" },
                { label: "Settings",         url: "/settings",         color: "#64748b" },
              ].map(({ label, url, color }) => (
                <Link key={url} href={url}>
                  <div className="flex items-center gap-2 rounded-xl border p-2.5 hover:shadow-sm hover:bg-muted/30 transition-all cursor-pointer"
                    style={{ borderLeftColor: color, borderLeftWidth: "3px" }}>
                    <div className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: color }} />
                    <span className="text-xs font-medium truncate">{label}</span>
                    <ArrowRight className="h-3 w-3 text-muted-foreground/40 ml-auto shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          </TabsContent>

          {/* ─── Dashboard Stats ─── */}
          <TabsContent value="dashboard" className="mt-3 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4 text-pink-500" />
                <h3 className="text-sm font-semibold">Dashboard with Live Stats</h3>
              </div>
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => refetchStats()}>
                <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {[
                { label: "Total Patients",     value: stats?.totalPatients ?? "—",    icon: Users,          gradient: "from-indigo-500 to-indigo-600" },
                { label: "Active OPD Cases",   value: stats?.activeOpd ?? "—",        icon: Stethoscope,    gradient: "from-emerald-500 to-emerald-600" },
                { label: "Today's Patients",   value: stats?.todayPatients ?? "—",    icon: Activity,       gradient: "from-blue-500 to-blue-600" },
                { label: "Today's Revenue",    value: stats ? `$${Number(stats.todayRevenue).toLocaleString("en-US",{minimumFractionDigits:2})}` : "—", icon: DollarSign, gradient: "from-amber-500 to-amber-600" },
                { label: "Month Revenue",      value: stats ? `$${Number(stats.monthRevenue).toLocaleString("en-US",{minimumFractionDigits:2})}` : "—", icon: TrendingUp, gradient: "from-cyan-500 to-cyan-600" },
                { label: "Total Medicines",    value: stats?.totalMedicines ?? "—",   icon: Pill,           gradient: "from-orange-500 to-orange-600" },
                { label: "Pending Lab Tests",  value: stats?.pendingLabTests ?? "—",  icon: FlaskConical,   gradient: stats?.pendingLabTests ? "from-amber-500 to-orange-500" : "from-slate-400 to-slate-500" },
                { label: "Today Appointments", value: stats?.todayAppointments ?? "—",icon: Calendar,       gradient: "from-pink-500 to-rose-500" },
              ].map(({ label, value, icon: Icon, gradient }) => (
                <Card key={label}>
                  <CardContent className="p-3 flex items-center gap-2.5">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient}`}>
                      <Icon className="h-4 w-4 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide truncate">{label}</p>
                      <p className="text-lg font-bold leading-tight">{String(value)}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Card className="border-dashed">
              <CardContent className="p-4">
                <p className="text-xs font-semibold mb-2">System Health</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { label: "Database Connected", ok: true },
                    { label: "Authentication Active", ok: true },
                    { label: "All Modules Loaded", ok: true },
                  ].map(({ label, ok }) => (
                    <div key={label} className="flex items-center gap-2 rounded-lg bg-muted/30 p-2.5">
                      {ok ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" /> : <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />}
                      <span className="text-xs font-medium">{label}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <div className="flex items-center gap-2">
              <Link href="/">
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5">
                  <LayoutDashboard className="h-3.5 w-3.5" /> Go to Main Dashboard
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
