import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/i18n";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FileText, Printer, Pill, Stethoscope, MoreVertical, Filter, Pencil, Plus, X, Trash2, Eye, ChevronRight, Copy, History, QrCode, Smartphone, UserCheck, BellRing, FlaskConical, BookTemplate, Scan, ArrowRight, ClipboardList, Microscope } from "lucide-react";
import { useLocation } from "wouter";
import { apiRequest, queryClient, getApiUrl, normalizePaginatedResponse } from "@/lib/queryClient";
import { printPrescription, type PrescriptionLine } from "@/lib/prescription-print";
import { useAuth, usePermissions } from "@/contexts/auth-context";
import { SearchInputWithBarcode } from "@/components/search-input-with-barcode";
import { TablePagination } from "@/components/table-pagination";
import { SearchableSelect } from "@/components/searchable-select";
import { useToast } from "@/hooks/use-toast";
import { useGlobalBarcodeScanner } from "@/hooks/use-global-barcode-scanner";
import { billNoMatches } from "@/lib/bill-utils";
import type { Patient, Doctor, ClinicSettings, Service, Injection, Medicine, Package as PackageType } from "@shared/schema";

const dateToYMD = (d: Date) => d.toISOString().split("T")[0];

function parsePrescriptionJson(prescription: string | null | undefined): { lines: PrescriptionLine[]; notes: string } {
  if (!prescription || !prescription.trim()) return { lines: [], notes: "" };
  const t = prescription.trim();
  if (t.startsWith("{")) {
    try {
      const p = JSON.parse(t) as { lines?: Array<Record<string, unknown>>; notes?: string };
      const rawLines = Array.isArray(p.lines) ? p.lines : [];
      const lines: PrescriptionLine[] = rawLines.map((line) => {
        const name = [line.name, line.medicineName, line.itemName].find((v) => typeof v === "string" && v.trim()) as string | undefined;
        return {
          medicineId: line.medicineId != null ? Number(line.medicineId) : undefined,
          serviceId: line.serviceId != null ? Number(line.serviceId) : undefined,
          injectionId: line.injectionId != null ? Number(line.injectionId) : undefined,
          packageId: line.packageId != null ? Number(line.packageId) : undefined,
          type: typeof line.type === "string" ? line.type : undefined,
          name: name?.trim() ?? "",
          dosage: typeof line.dosage === "string" ? line.dosage : "",
          duration: typeof line.duration === "string" ? line.duration : "",
          frequency: typeof line.frequency === "string" ? line.frequency : "",
          instructions: typeof line.instructions === "string" ? line.instructions : "",
        };
      });
      return {
        lines,
        notes: typeof p.notes === "string" ? p.notes : "",
      };
    } catch {
      return { lines: [], notes: t };
    }
  }
  return { lines: [], notes: t };
}

export default function PrescriptionsPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const auth = useAuth();
  const { canView, canAdd, canEdit, canDelete } = usePermissions("opd");
  const [, setLocation] = useLocation();
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return dateToYMD(d);
  });
  const [toDate, setToDate] = useState(() => dateToYMD(new Date()));
  const [doctorFilter, setDoctorFilter] = useState<string>("all");
  const [editVisit, setEditVisit] = useState<any | null>(null);
  const [editDoctor, setEditDoctor] = useState("");
  const [editSymptoms, setEditSymptoms] = useState("");
  const [editDiagnosis, setEditDiagnosis] = useState("");
  const [editLines, setEditLines] = useState<PrescriptionLine[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [editBarcodeInput, setEditBarcodeInput] = useState("");
  const [editSearchValue, setEditSearchValue] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedVisitIds, setSelectedVisitIds] = useState<Set<number>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; ids: number[] }>({ open: false, ids: [] });
  const [viewVisit, setViewVisit] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchTerm]);
  useEffect(() => { setPage(1); }, [debouncedSearch, fromDate, toDate, doctorFilter]);

  const prescriptionBarcodeValue = (viewVisit?.visitId || "").replace(/[^A-Za-z0-9\-]/g, "") || "";

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    p.set("fromDate", fromDate);
    p.set("toDate", toDate);
    p.set("hasPrescription", "true");
    if (doctorFilter && doctorFilter !== "all") p.set("doctorName", doctorFilter);
    return p.toString();
  }, [fromDate, toDate, doctorFilter]);

  const visitsQueryKey = ["/api/prescriptions-paginated", page, pageSize, fromDate, toDate, doctorFilter, debouncedSearch];
  const { data: visitsData, isLoading: visitsLoading } = useQuery<{ items: any[]; total: number }>({
    queryKey: visitsQueryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(Math.max(1, pageSize)));
      params.set("fromDate", fromDate);
      params.set("toDate", toDate);
      if (doctorFilter && doctorFilter !== "all") params.set("doctorName", doctorFilter);
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      const res = await fetch(getApiUrl(`/api/prescriptions-paginated?${params}`), { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      const raw = await res.json();
      return normalizePaginatedResponse(raw);
    },
  });
  const visits = visitsData?.items ?? [];
  const visitsTotal = visitsData?.total ?? 0;

  const { data: stats } = useQuery<any>({
    queryKey: ["/api/prescriptions-stats", fromDate, toDate, doctorFilter],
    queryFn: async () => {
      const p = new URLSearchParams();
      p.set("fromDate", fromDate);
      p.set("toDate", toDate);
      if (doctorFilter && doctorFilter !== "all") p.set("doctorName", doctorFilter);
      const res = await fetch(getApiUrl(`/api/prescriptions-stats?${p}`), { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
  });

  const needsModalData = !!editVisit || !!viewVisit;
  const { data: patients = [] } = useQuery<Patient[]>({ queryKey: ["/api/patients"] });
  const { data: doctors = [] } = useQuery<Doctor[]>({ queryKey: ["/api/doctors"] });
  const doctorsList = (doctors as Doctor[]) || [];
  const getDoctorSpec = (doctorName: string) => {
    const d = doctorsList.find((doc) => doc.name === doctorName);
    return d?.specialization ? (d.specialization as string).split(",").map((x) => x.trim()).filter(Boolean) : [];
  };
  const { data: settings } = useQuery<ClinicSettings | null>({ queryKey: ["/api/settings"] });
  const { data: services = [] } = useQuery<Service[]>({ queryKey: ["/api/services"], enabled: needsModalData });
  const { data: injections = [] } = useQuery<Injection[]>({ queryKey: ["/api/injections"], enabled: needsModalData });
  const { data: medicines = [] } = useQuery<Medicine[]>({ queryKey: ["/api/medicines"], enabled: needsModalData });
  const { data: packagesList = [] } = useQuery<PackageType[]>({ queryKey: ["/api/packages"], enabled: needsModalData });

  const handlePrint = (row: any) => {
    const patient = patients.find((p) => p.id === row.patientId);
    const printedAtStr = new Date().toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const specStr = getDoctorSpec(row.doctorName || "").join(", ") || undefined;
    const doctorOption = row.doctorUser
      ? { ...row.doctorUser, specialization: (specStr || row.doctorUser.specialization) ?? null }
      : (row.doctorName ? { fullName: row.doctorName, qualification: null, signatureUrl: null, specialization: specStr || null } : undefined);
    printPrescription(
      {
        visitId: row.visitId,
        doctorName: row.doctorName,
        visitDate: row.visitDate,
        prescription: row.prescription,
        diagnosis: row.diagnosis,
        symptoms: row.symptoms,
      },
      patient ?? null,
      settings ? { clinicName: settings.clinicName ?? undefined, address: settings.address ?? undefined, phone: settings.phone ?? undefined, email: settings.email ?? undefined, logo: settings.logo ?? undefined, printPageSize: settings.printPageSize ?? undefined } : null,
      {
        doctor: doctorOption,
        printedBy: auth?.fullName ?? "—",
        printedAt: printedAtStr,
      }
    );
  };

  const updateVisitMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, string> }) => {
      const res = await apiRequest("PATCH", `/api/opd-visits/${id}`, data);
      return res.json();
    },
    onSuccess: (updated: any, variables: { id: number; data: Record<string, string>; printAfterSave?: boolean }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/opd-visits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-stats"] });
      if (variables.printAfterSave && editVisit) {
        const patient = patients.find((p: Patient) => p.id === editVisit.patientId);
        const settingsForPrint = settings ? { clinicName: settings.clinicName ?? undefined, address: settings.address ?? undefined, phone: settings.phone ?? undefined, email: settings.email ?? undefined, logo: settings.logo ?? undefined, printPageSize: settings.printPageSize ?? undefined } : null;
        const printedAtStr = new Date().toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
        const specStr = getDoctorSpec(updated.doctorName || "").join(", ") || undefined;
        const doctorOption = editVisit.doctorUser
          ? { ...editVisit.doctorUser, specialization: (specStr || (editVisit.doctorUser as any).specialization) ?? null }
          : (updated.doctorName ? { fullName: updated.doctorName, qualification: null, signatureUrl: null, specialization: specStr || null } : undefined);
        printPrescription(
          { visitId: editVisit.visitId, doctorName: updated.doctorName, visitDate: updated.visitDate, prescription: updated.prescription, diagnosis: updated.diagnosis, symptoms: updated.symptoms },
          patient ?? null,
          settingsForPrint,
          {
            doctor: doctorOption,
            printedBy: auth?.fullName ?? "—",
            printedAt: printedAtStr,
          }
        );
      }
      setEditVisit(null);
      toast({ title: "Prescription updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const bulkDeleteVisitsMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const res = await apiRequest("POST", "/api/opd-visits/bulk-delete", { ids });
      return res.json();
    },
    onSuccess: (_data: { deleted: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/opd-visits"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prescriptions-stats"] });
      setSelectedVisitIds(new Set());
      setDeleteConfirm({ open: false, ids: [] });
      toast({ title: "Prescriptions deleted", description: `${_data.deleted ?? 0} item(s) removed.` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const openEdit = (row: any) => {
    setEditVisit(row);
    setEditDoctor(row.doctorName || "");
    setEditSymptoms(row.symptoms || "");
    setEditDiagnosis(row.diagnosis || "");
    const { lines, notes } = parsePrescriptionJson(row.prescription);
    setEditLines(lines);
    setEditNotes(notes);
    setEditBarcodeInput("");
  };

  const handleEditSave = (printAfterSave?: boolean) => {
    if (!editVisit) return;
    const prescriptionPayload = JSON.stringify({
      lines: editLines.map((l) => ({
        medicineId: l.medicineId,
        serviceId: l.serviceId,
        injectionId: l.injectionId,
        packageId: l.packageId,
        type: l.type,
        name: l.name ?? "",
        dosage: l.dosage || "",
        duration: l.duration || "",
        frequency: l.frequency || "",
        instructions: l.instructions || "",
      })),
      notes: editNotes,
    });
    updateVisitMutation.mutate({
      id: editVisit.id,
      data: {
        doctorName: editDoctor,
        symptoms: editSymptoms,
        diagnosis: editDiagnosis,
        prescription: prescriptionPayload,
        notes: editNotes,
      },
      printAfterSave,
    });
  };

  const handleEditBarcodeSearch = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    try {
      const res = await apiRequest("GET", `/api/medicines/lookup?code=${encodeURIComponent(trimmed)}`);
      const med = await res.json();
      if (med && med.name) {
        setEditLines((prev) => [...prev, { medicineId: med.id, name: med.name, dosage: "", duration: "", frequency: "", instructions: "" }]);
        setEditBarcodeInput("");
        toast({ title: "Medicine added", description: med.name });
      } else {
        toast({ title: "Not found", description: "No medicine for this code", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Lookup failed", variant: "destructive" });
    }
  };

  const handlePrescriptionBarcodeSearch = (v: string) => {
    if (!canView) return;
    const val = (v || "").trim();
    if (!val) return;
    const byVisit = visits.find((row: any) => row.visitId && billNoMatches(val, row.visitId));
    if (byVisit) {
      setSearchTerm(val);
      setViewVisit(byVisit);
      toast({ title: "Prescription found", description: byVisit.visitId });
      return;
    }
    const pat = patients.find((p: Patient) => (p.patientId || "").toLowerCase() === val.toLowerCase());
    if (pat) {
      setSearchTerm(pat.name || val);
      const byPatient = visits.filter((row: any) => row.patientId === pat.id);
      if (byPatient.length === 1) {
        setViewVisit(byPatient[0]);
        toast({ title: "Prescription found", description: byPatient[0].visitId });
      } else if (byPatient.length > 1) {
        toast({ title: "Multiple prescriptions", description: `${byPatient.length} for ${pat.name}. Refine search.` });
      }
      return;
    }
    setSearchTerm(val);
  };

  useGlobalBarcodeScanner(handlePrescriptionBarcodeSearch);

  const columns = [
    { header: "Visit ID", accessor: (row: any) => <span className="font-mono text-xs font-medium">{row.visitId}</span> },
    { header: "Date", accessor: (row: any) => <span className="text-sm">{row.visitDate ? new Date(row.visitDate).toLocaleDateString() : "-"}</span> },
    { header: "Patient", accessor: (row: any) => <span className="font-medium">{row.patientName || "-"}</span> },
    {
      header: "Doctor",
      accessor: (row: any) => {
        const name = row.doctorName || "-";
        const specs = getDoctorSpec(row.doctorName || "");
        if (specs.length === 0) return <span className="text-muted-foreground">{name}</span>;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground font-medium">{name}</span>
            <span className="text-[11px] text-muted-foreground/80">{specs.join(", ")}</span>
          </div>
        );
      },
    },
    { header: "Diagnosis", accessor: (row: any) => <span className="text-sm text-muted-foreground max-w-[180px] truncate block" title={row.diagnosis || ""}>{row.diagnosis || "-"}</span> },
    {
      header: "Actions",
      accessor: (row: any) => (
        <div className="flex items-center gap-1">
          {canView && (
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={(e) => { e.stopPropagation(); setViewVisit(row); }} data-testid={`action-view-${row.id}`} title={t("common.view")}>
            <Eye className="h-4 w-4 text-blue-500 dark:text-blue-400" /> {t("common.view")}
          </Button>
          )}
          {(canView || canEdit || canDelete) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" onClick={(e) => e.stopPropagation()}><MoreVertical className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canView && (
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handlePrint(row); }} className="gap-2">
                <Printer className="h-4 w-4" /> Print prescription
              </DropdownMenuItem>
              )}
              {canEdit && (
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openEdit(row); setViewVisit(null); }} className="gap-2">
                <Pencil className="h-4 w-4" /> Edit prescription
              </DropdownMenuItem>
              )}
              {canDelete && (
              <DropdownMenuItem
                onClick={(e) => { e.stopPropagation(); setDeleteConfirm({ open: true, ids: [row.id] }); }}
                className="gap-2 text-red-600 dark:text-red-400"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Prescriptions"
        description="Digital prescription writing, medicine management, print & share"
        actions={
          canAdd ? (
          <Button variant="default" onClick={() => setLocation("/opd")} className="bg-gradient-to-r from-violet-600 to-purple-600">
            <Plus className="h-4 w-4 mr-1.5" /> New Prescription
          </Button>
          ) : null
        }
      />

      <div className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-auto p-4 md:p-6 space-y-5">

          {/* ── Purple Banner ── */}
          <div className="relative overflow-hidden rounded-2xl p-5 text-white shadow-lg"
            style={{ background: "linear-gradient(135deg,#7c3aed 0%,#6d28d9 50%,#4c1d95 100%)" }}>
            <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }} />
            <div className="pointer-events-none absolute right-24 bottom-0 h-32 w-32 rounded-full" style={{ background: "rgba(255,255,255,0.04)" }} />
            <div className="flex items-center gap-4 mb-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 shrink-0">
                <FileText className="h-7 w-7 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold leading-tight">Prescription Module</h2>
                <p className="text-white/70 text-sm mt-0.5">Digital prescription writing, medicine management, print &amp; share</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { label: "Total (filtered)", value: stats?.total ?? visitsTotal },
                { label: "By doctor",        value: Array.isArray(stats?.byDoctor) ? stats.byDoctor.length : 0 },
                { label: "Medicines linked", value: visits.filter((v: any) => v.prescription && v.prescription !== "{}").length },
                { label: "Printed today",    value: 0 },
              ].map(s => (
                <div key={s.label} className="rounded-xl bg-white/10 p-2.5 text-center">
                  <p className="text-xl font-bold">{s.value}</p>
                  <p className="text-[10px] text-white/70 leading-tight">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── Patient Flow ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5">Patient flow</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { icon: UserCheck,    label: "Patient arrives" },
                { icon: ClipboardList,label: "Token issued" },
                { icon: Stethoscope, label: "Doctor consultation" },
                { icon: FileText,    label: "Prescription written" },
                { icon: Printer,     label: "Print / share" },
                { icon: Pill,        label: "Pharmacy dispenses" },
              ].map(({ icon: Icon, label }, i, arr) => (
                <div key={label} className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1.5 rounded-full border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/30 px-3 py-1.5">
                    <Icon className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    <span className="text-xs font-medium text-violet-700 dark:text-violet-300">{label}</span>
                  </div>
                  {i < arr.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />}
                </div>
              ))}
            </div>
          </div>

          {/* ── Prescription form fields ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5">Prescription form fields</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                { title: "Chief complaint",    desc: "Patient's main problem in their own words",                color: "#7c3aed" },
                { title: "History",            desc: "Duration, previous treatment, related history",            color: "#6366f1" },
                { title: "Examination findings",desc: "BP, temperature, pulse, weight, doctor's findings",       color: "#0ea5e9" },
                { title: "Diagnosis",          desc: "Disease name — ICD-10 code support optional",             color: "#10b981" },
                { title: "Investigations",     desc: "Lab tests, X-ray, USG ordered from here",                 color: "#f59e0b" },
                { title: "Advice",             desc: "Diet, rest, lifestyle instructions from doctor",           color: "#ec4899" },
                { title: "Follow-up date",     desc: "Next visit date — auto SMS reminder sent",                 color: "#8b5cf6" },
                { title: "Doctor signature",   desc: "Digital signature appears on printed prescription",        color: "#14b8a6" },
                { title: "Prescription date",  desc: "Auto-filled — cannot be backdated",                       color: "#ef4444" },
              ].map(({ title, desc, color }) => (
                <div key={title} className="flex items-start gap-3 rounded-xl border border-border/60 bg-card p-3.5"
                  style={{ borderLeftColor: color, borderLeftWidth: "3px" }}>
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg mt-0.5"
                    style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                    <FileText className="h-3.5 w-3.5" style={{ color }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-tight">{title}</p>
                    <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Medicine entry table (demo) ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5">Medicine entry table</p>
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-violet-600 text-white">
                      {["Medicine name", "Dosage", "Frequency", "Duration", "Instructions"].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left font-semibold text-[11px] tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { name: "Paracetamol 500mg",  dosage: "1 tablet", freq: "3× daily", dur: "5 days",  inst: "After meal"  },
                      { name: "Amoxicillin 500mg",  dosage: "1 capsule",freq: "2× daily", dur: "7 days",  inst: "With water"  },
                    ].map((row, i) => (
                      <tr key={i} className="border-b border-border/40 hover:bg-muted/20 transition-colors">
                        <td className="px-3 py-2.5 font-medium text-violet-700 dark:text-violet-300">{row.name}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{row.dosage}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{row.freq}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{row.dur}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{row.inst}</td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={5} className="px-3 py-2">
                        <button className="flex items-center gap-1.5 text-xs text-violet-600 dark:text-violet-400 font-medium hover:opacity-70 transition-opacity"
                          onClick={() => canAdd && setLocation("/opd")}>
                          <Plus className="h-3.5 w-3.5" /> Add medicine row
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          {/* ── All features ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5">All features</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { icon: Scan,         title: "Medicine auto-suggest",          desc: "Type 2–3 letters — system shows matching medicine names from master list. Prevents spelling mistakes",   color: "#7c3aed" },
                { icon: BookTemplate, title: "Prescription templates",          desc: "Doctor saves common prescriptions as templates. Next time, select template and done in seconds",         color: "#6366f1" },
                { icon: Copy,         title: "Copy previous prescription",      desc: "Returning patient? Load last prescription and modify — no need to type everything again",                color: "#0ea5e9" },
                { icon: Microscope,   title: "Order tests from prescription",   desc: "Doctor ticks Lab / X-Ray / USG — order goes directly to that department automatically",                color: "#10b981" },
                { icon: History,      title: "Prescription version history",    desc: "Every edit saved — old versions viewable. Medico-legal requirement",                                    color: "#f59e0b" },
                { icon: Printer,      title: "Print prescription (A5 / A4)",   desc: "Clinic logo, doctor name, BMDC number — professional format ready to print instantly",                  color: "#ec4899" },
                { icon: FileText,     title: "PDF export",                      desc: "Download as PDF — send to patient by WhatsApp, email, or save to records",                              color: "#8b5cf6" },
                { icon: BellRing,     title: "Follow-up date & SMS reminder",  desc: "Doctor sets next visit date — patient gets auto SMS reminder on that day",                              color: "#ef4444" },
                { icon: Pill,         title: "Pharmacy auto-link",              desc: "Pharmacist scans patient ID — today's prescription loads automatically for dispensing",                  color: "#14b8a6" },
                { icon: Eye,          title: "Patient visit history view",      desc: "Doctor sees all past prescriptions of this patient before writing new one",                             color: "#f97316" },
                { icon: UserCheck,    title: "Doctor-only edit access",         desc: "Only the prescribing doctor can edit their own prescription. No unauthorized changes",                  color: "#0284c7" },
                { icon: QrCode,       title: "QR code on prescription",         desc: "Patient scans QR to view digital prescription on their phone anytime",                                  color: "#22c55e" },
              ].map(({ icon: Icon, title, desc, color }) => (
                <div key={title} className="flex items-start gap-3 rounded-xl border border-border/60 bg-card p-3.5"
                  style={{ borderLeftColor: color, borderLeftWidth: "3px" }}>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl mt-0.5"
                    style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                    <Icon className="h-4 w-4" style={{ color }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-tight">{title}</p>
                    <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Printed prescription preview ── */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5">Printed prescription preview</p>
            <Card className="max-w-xl border-2 border-border/60 shadow-sm">
              <CardContent className="p-5 space-y-3">
                {/* Clinic header */}
                <div className="flex items-start justify-between border-b pb-3">
                  <div>
                    <p className="text-sm font-black text-violet-700 dark:text-violet-400">{settings?.clinicName || "MediCare Clinic & Hospital"}</p>
                    <p className="text-[10px] text-muted-foreground">{settings?.address || "123 Medical Road, Dhaka — +880 1XXX-XXXXXX"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold">Dr. A. Rahman MBBS</p>
                    <p className="text-[10px] text-muted-foreground">BMDC Reg: 12345 — General Medicine</p>
                  </div>
                </div>
                {/* Patient row */}
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <span><span className="text-muted-foreground">Patient: </span><span className="font-semibold">Rahim Mia</span></span>
                  <span><span className="text-muted-foreground">Age: </span>45 yrs / Male</span>
                  <span><span className="text-muted-foreground">ID: </span>PT-2026-00048</span>
                  <span><span className="text-muted-foreground">BP: </span>130/85</span>
                  <span><span className="text-muted-foreground">Date: </span>{new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>
                  <span><span className="text-muted-foreground">Wt: </span>72 kg</span>
                </div>
                {/* Diagnosis */}
                <p className="text-xs"><span className="text-muted-foreground">Diagnosis: </span><span className="font-semibold">Upper respiratory tract infection (URTI)</span></p>
                {/* Rx */}
                <div className="space-y-1.5 pl-1">
                  <p className="text-[10px] font-bold text-muted-foreground">℞</p>
                  {[
                    "Paracetamol 500mg — 1 tab × 3 times daily × 5 days (after meal)",
                    "Amoxicillin 500mg — 1 cap × 2 times daily × 7 days (with water)",
                    "Cetirizine 10mg — 1 tab × 1 time daily × 5 days (at night)",
                  ].map((rx, i) => (
                    <p key={i} className="text-xs">{i + 1}. {rx}</p>
                  ))}
                </div>
                {/* Footer */}
                <div className="border-t pt-2 space-y-0.5 text-[10px] text-muted-foreground">
                  <p>Advice: Drink plenty of water, rest, avoid cold food</p>
                  <p>Investigations: CBC, CXR (if not improved in 3 days)</p>
                  <div className="flex items-center justify-between pt-1">
                    <p>Follow-up: 21 Jun 2026</p>
                    <p className="font-medium text-foreground">Dr. A. Rahman ___________</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Divider before live list ── */}
          <div className="flex items-center gap-3 pt-1">
            <div className="flex-1 h-px bg-border" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Prescription records</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* ── Filters ── */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Filter className="h-4 w-4" /> Filters
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-4">
              <div className="space-y-1">
                <Label className="text-xs">From date</Label>
                <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">To date</Label>
                <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Doctor</Label>
                <Select value={doctorFilter} onValueChange={setDoctorFilter}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="All doctors" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All doctors</SelectItem>
                    {doctorsList.map((d) => (
                      <SelectItem key={d.id} value={d.name || ""}>
                        {d.specialization ? `${d.name} (${(d.specialization as string).trim()})` : d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* ── By-doctor breakdown ── */}
          {Array.isArray(stats?.byDoctor) && stats.byDoctor.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">By doctor</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {stats.byDoctor.map((item: { doctorName: string; count: number }) => (
                    <Badge key={item.doctorName} variant="secondary" className="text-xs">
                      {item.doctorName}: {item.count}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── Table ── */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm font-semibold">Prescriptions</CardTitle>
                <Badge variant="secondary" className="text-[10px]">{visitsTotal}</Badge>
                {canDelete && selectedVisitIds.size > 0 && (
                  <Button variant="destructive" size="sm" className="h-8 gap-1"
                    onClick={() => setDeleteConfirm({ open: true, ids: Array.from(selectedVisitIds) })}
                    data-testid="button-delete-selected-prescriptions">
                    <Trash2 className="h-3.5 w-3.5" /> Delete selected ({selectedVisitIds.size})
                  </Button>
                )}
              </div>
              <div className="w-64">
                <SearchInputWithBarcode
                  placeholder="Search / Scan visit or patient"
                  className="h-8 text-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onSearch={handlePrescriptionBarcodeSearch}
                  data-testid="input-search-prescriptions"
                />
              </div>
            </CardHeader>
            <CardContent>
              {visitsLoading ? (
                <div className="text-sm text-muted-foreground py-8 text-center">Loading...</div>
              ) : visits.length === 0 ? (
                <div className="text-sm text-muted-foreground py-8 text-center">No prescriptions in the selected range.</div>
              ) : (
                <DataTable columns={columns} data={visits} onRowClick={(row) => setViewVisit(row)}
                  selectedIds={selectedVisitIds} onSelectionChange={setSelectedVisitIds} />
              )}
            </CardContent>
          </Card>

        </div>
        {visitsTotal > 0 && (
          <div className="shrink-0 bg-background px-4 py-3">
            <TablePagination page={page} pageSize={pageSize} total={visitsTotal} onPageChange={setPage} onPageSizeChange={(v) => { setPageSize(v); setPage(1); }} fixedAtBottom />
          </div>
        )}
      </div>

      {/* View prescription modal - layout matches billing view invoice */}
      <Dialog open={!!viewVisit} onOpenChange={(open) => { if (!open) setViewVisit(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-3xl max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Prescription — {viewVisit?.visitId}</DialogTitle>
            <DialogDescription>{viewVisit && `${viewVisit.patientName || ""} · ${viewVisit.doctorName || ""}`}</DialogDescription>
          </DialogHeader>
          {viewVisit && (() => {
            const { lines, notes } = parsePrescriptionJson(viewVisit.prescription);
            const patient = patients.find((p) => p.id === viewVisit.patientId);
            const dateStr = viewVisit.visitDate ? new Date(viewVisit.visitDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0];
            return (
              <div>
                <div className="bg-card border-b">
                  <div className="px-6 pt-6 pb-4 text-center border-b">
                    {settings?.logo && <img src={settings.logo} alt="Logo" className="h-12 object-contain mx-auto mb-2" />}
                    <h2 className="text-xl font-black tracking-wider uppercase text-teal-600 dark:text-teal-400">{settings?.clinicName || "Clinic"}</h2>
                    <div className="text-[11px] text-muted-foreground leading-relaxed mt-1.5">
                      {settings?.address && <p>{settings.address}</p>}
                      <p>{[settings?.phone, settings?.email].filter(Boolean).join(", ")}</p>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-5 space-y-5">
                  <div className="flex items-start justify-between gap-6 flex-wrap">
                    <div className="space-y-1.5">
                      <p className="text-sm"><span className="text-teal-600 dark:text-teal-400 font-bold uppercase text-[11px] tracking-wide">Prescription No #:</span> <span className="font-bold font-mono text-sm">{viewVisit.visitId || "-"}</span></p>
                      <p className="text-sm"><span className="text-teal-600 dark:text-teal-400 font-bold uppercase text-[11px] tracking-wide">Date:</span> <span className="font-semibold">{new Date(dateStr).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span></p>
                      <p className="text-sm text-muted-foreground">Prescribed by: <span className="font-semibold text-foreground">{viewVisit.doctorName || "-"}</span></p>
                      {getDoctorSpec(viewVisit.doctorName || "").length > 0 && (
                        <p className="text-xs text-muted-foreground mt-0.5">{getDoctorSpec(viewVisit.doctorName || "").join(", ")}</p>
                      )}
                    </div>
                    {prescriptionBarcodeValue && (
                      <div className="text-right shrink-0">
                        <p className="text-teal-600 dark:text-teal-400 font-bold text-[10px] uppercase tracking-wider mb-0.5">Prescription code:</p>
                        <div style={{ fontFamily: "'Libre Barcode 128', monospace", fontSize: 42, letterSpacing: 2, lineHeight: 1, color: "var(--foreground)" }}>
                          {prescriptionBarcodeValue}
                        </div>
                        <p className="text-[10px] font-mono mt-0.5 text-muted-foreground">{prescriptionBarcodeValue}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-8 flex-wrap">
                    <div>
                      <p className="text-base font-extrabold text-teal-600 dark:text-teal-400 mb-1.5">Patient :</p>
                      <p className="font-bold text-sm">{viewVisit.patientName || patient?.name || "-"}</p>
                      {patient?.patientId && <p className="text-muted-foreground text-xs mt-0.5">ID : {patient.patientId}</p>}
                      {patient?.gender && <p className="text-muted-foreground text-xs mt-0.5">Gender: {patient.gender}{patient?.age != null ? `, Age: ${patient.age}` : ""}</p>}
                      {patient?.phone && <p className="text-muted-foreground text-xs mt-0.5">Phone: {patient.phone}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-teal-600 dark:text-teal-400 mb-1.5">Doctor :</p>
                      <p className="font-bold text-sm">{viewVisit.doctorName || "-"}</p>
                      {getDoctorSpec(viewVisit.doctorName || "").length > 0 && (
                        <p className="text-xs text-muted-foreground mt-0.5">{getDoctorSpec(viewVisit.doctorName || "").join(", ")}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-teal-600 dark:text-teal-400 font-bold uppercase text-[11px] tracking-wide mb-1">Symptoms</p>
                      <p className="text-sm">{viewVisit.symptoms || "-"}</p>
                    </div>
                    <div>
                      <p className="text-teal-600 dark:text-teal-400 font-bold uppercase text-[11px] tracking-wide mb-1">Diagnosis</p>
                      <p className="text-sm">{viewVisit.diagnosis || "-"}</p>
                    </div>
                  </div>

                  <div className="rounded-md overflow-hidden border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-teal-600 dark:bg-teal-700 text-white">
                          <th className="text-center py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-14">Item</th>
                          <th className="text-left py-3 px-3 text-[10px] uppercase tracking-widest font-bold">Description</th>
                          <th className="text-left py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-24">Dosage</th>
                          <th className="text-left py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-20">Duration</th>
                          <th className="text-left py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-24">Frequency</th>
                          <th className="text-left py-3 px-3 text-[10px] uppercase tracking-widest font-bold">Instructions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lines.length === 0 ? (
                          <tr><td colSpan={6} className="py-8 text-center text-muted-foreground text-sm">No prescription lines</td></tr>
                        ) : (
                          lines.map((line, i) => (
                            <tr key={i} className="border-b border-border/40 last:border-b-0">
                              <td className="py-3 px-3 text-center font-bold tabular-nums text-xs">{String(i + 1).padStart(2, "0")}</td>
                              <td className="py-3 px-3 text-sm font-medium">{line.name || "-"}</td>
                              <td className="py-3 px-3 text-sm text-muted-foreground">{line.dosage || "-"}</td>
                              <td className="py-3 px-3 text-sm text-muted-foreground">{line.duration || "-"}</td>
                              <td className="py-3 px-3 text-sm text-muted-foreground">{line.frequency || "-"}</td>
                              <td className="py-3 px-3 text-sm text-muted-foreground">{line.instructions || "-"}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {notes && (
                    <div>
                      <p className="text-teal-600 dark:text-teal-400 font-bold uppercase text-[11px] tracking-wide mb-1">Notes</p>
                      <p className="text-sm">{notes}</p>
                    </div>
                  )}

                  <div className="text-center pt-6 pb-2 space-y-1.5 border-t">
                    <p className="text-xs font-extrabold text-teal-600 dark:text-teal-400 uppercase tracking-wider leading-relaxed">Thank you for choosing {settings?.clinicName || "our clinic"}!</p>
                    {settings?.email && <p className="text-[10px] text-muted-foreground uppercase font-medium">For questions, contact {settings.email}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 px-6 pb-5">
                  <Button variant="outline" onClick={() => setViewVisit(null)} data-testid="button-view-cancel">
                    Cancel
                  </Button>
                  {canEdit && (
                  <Button onClick={() => { openEdit(viewVisit); setViewVisit(null); }} className="bg-teal-600 hover:bg-teal-700" data-testid="button-view-edit">
                    <Pencil className="h-4 w-4 mr-1.5" /> Edit
                  </Button>
                  )}
                  {canView && (
                  <Button onClick={() => { handlePrint(viewVisit); setViewVisit(null); }} variant="secondary" data-testid="button-view-print">
                    <Printer className="h-4 w-4 mr-1.5" /> Print
                  </Button>
                  )}
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Edit prescription dialog */}
      <Dialog open={!!editVisit} onOpenChange={(open) => { if (!open) setEditVisit(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-teal-500" /> Edit prescription
            </DialogTitle>
            <DialogDescription>
              {editVisit && `${editVisit.patientName || ""} — ${editVisit.visitId}`}
            </DialogDescription>
          </DialogHeader>
          {editVisit && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Doctor</Label>
                  <Select value={editDoctor} onValueChange={setEditDoctor}>
                    <SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger>
                    <SelectContent>
                      {doctorsList.map((d) => (
                        <SelectItem key={d.id} value={d.name || ""}>
                          {d.specialization ? `${d.name} (${(d.specialization as string).trim()})` : d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Symptoms</Label>
                <Textarea value={editSymptoms} onChange={(e) => setEditSymptoms(e.target.value)} rows={2} className="resize-none" />
              </div>
              <div>
                <Label>Diagnosis</Label>
                <Textarea value={editDiagnosis} onChange={(e) => setEditDiagnosis(e.target.value)} rows={2} className="resize-none" />
              </div>
              <div>
                <Label className="flex items-center gap-2">Prescription — scan barcode or search items</Label>
                <div className="flex flex-col gap-2 mb-2">
                  <div className="flex gap-2">
                    <SearchInputWithBarcode
                      placeholder="Scan or enter medicine code..."
                      value={editBarcodeInput}
                      onChange={(e) => setEditBarcodeInput(e.target.value)}
                      onSearch={handleEditBarcodeSearch}
                      className="flex-1"
                    />
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditLines((p) => [...p, { name: "", dosage: "", duration: "", frequency: "", instructions: "" }])}>
                      <Plus className="h-4 w-4 mr-1" /> Add line
                    </Button>
                  </div>
                  <SearchableSelect
                    value={editSearchValue}
                    onValueChange={(v) => {
                      setEditSearchValue("");
                      if (!v) return;
                      const [kind, idStr] = v.split(":");
                      const id = Number(idStr);
                      const base = { dosage: "", duration: "", frequency: "", instructions: "" as string };
                      if (kind === "svc") {
                        const s = (services as Service[]).find((sv) => sv.id === id);
                        if (s) setEditLines((prev) => [...prev, { ...base, type: "service", serviceId: id, name: s.name ?? "" }]);
                      } else if (kind === "inj") {
                        const inj = (injections as Injection[]).find((i) => i.id === id);
                        if (inj) setEditLines((prev) => [...prev, { ...base, type: "injection", injectionId: id, name: inj.name ?? "" }]);
                      } else if (kind === "med") {
                        const med = (medicines as Medicine[]).find((m) => m.id === id);
                        if (med) setEditLines((prev) => [...prev, { ...base, type: "medicine", medicineId: id, name: med.name ?? "" }]);
                      } else if (kind === "pkg") {
                        const pkg = (packagesList as PackageType[]).find((p) => p.id === id);
                        if (pkg) setEditLines((prev) => [...prev, { ...base, type: "package", packageId: id, name: pkg.name ?? "" }]);
                      }
                    }}
                    placeholder="Search services, medicines, injections, packages..."
                    searchPlaceholder="Type name..."
                    emptyText="No items found."
                    className="w-full"
                    options={[
                      ...(services as Service[]).filter((s) => s.isActive).map((s) => ({
                        value: `svc:${s.id}`,
                        label: `Service · ${s.name}`,
                        searchText: s.name,
                      })),
                      ...(medicines as Medicine[]).filter((m) => m.isActive).map((m) => ({
                        value: `med:${m.id}`,
                        label: `Medicine · ${m.name}`,
                        searchText: m.name,
                      })),
                      ...(injections as Injection[]).filter((i) => i.isActive).map((i) => ({
                        value: `inj:${i.id}`,
                        label: `Injection · ${i.name}`,
                        searchText: i.name,
                      })),
                      ...(packagesList as PackageType[]).filter((p) => p.isActive).map((p) => ({
                        value: `pkg:${p.id}`,
                        label: `Package · ${p.name}`,
                        searchText: p.name,
                      })),
                    ]}
                  />
                </div>
                <div className="border rounded-md divide-y max-h-48 overflow-y-auto">
                  {editLines.map((line, idx) => (
                    <div key={idx} className="p-2 grid grid-cols-12 gap-1 items-center text-sm">
                      <input placeholder="Item / Service / Medicine" value={line.name ?? ""} onChange={(e) => setEditLines((p) => p.map((l, i) => i === idx ? { ...l, name: e.target.value } : l))} className="col-span-3 border rounded px-2 py-1" />
                      <input placeholder="Dosage" value={line.dosage || ""} onChange={(e) => setEditLines((p) => p.map((l, i) => i === idx ? { ...l, dosage: e.target.value } : l))} className="col-span-2 border rounded px-2 py-1" />
                      <input placeholder="Duration" value={line.duration || ""} onChange={(e) => setEditLines((p) => p.map((l, i) => i === idx ? { ...l, duration: e.target.value } : l))} className="col-span-2 border rounded px-2 py-1" />
                      <input placeholder="Frequency" value={line.frequency || ""} onChange={(e) => setEditLines((p) => p.map((l, i) => i === idx ? { ...l, frequency: e.target.value } : l))} className="col-span-2 border rounded px-2 py-1" />
                      <input placeholder="Instructions" value={line.instructions || ""} onChange={(e) => setEditLines((p) => p.map((l, i) => i === idx ? { ...l, instructions: e.target.value } : l))} className="col-span-2 border rounded px-2 py-1" />
                      <Button type="button" variant="ghost" size="icon" className="col-span-1 h-8 w-8" onClick={() => setEditLines((p) => p.filter((_, i) => i !== idx))}>
                        <X className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                  {editLines.length === 0 && (
                    <div className="p-4 text-center text-muted-foreground text-sm">No medicines. Scan barcode or add line.</div>
                  )}
                </div>
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea value={editNotes} onChange={(e) => setEditNotes(e.target.value)} rows={2} className="resize-none" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditVisit(null)}>Cancel</Button>
                <Button onClick={() => handleEditSave(true)} disabled={updateVisitMutation.isPending} className="bg-teal-600 hover:bg-teal-700">
                  <Printer className="h-4 w-4 mr-1" /> Save &amp; print
                </Button>
                <Button onClick={() => handleEditSave()} disabled={updateVisitMutation.isPending} variant="secondary">
                  Save only
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm((c) => ({ ...c, open }))}
        title="Delete prescriptions"
        description={deleteConfirm.ids.length === 1
          ? "Are you sure you want to delete this prescription? This cannot be undone."
          : `Are you sure you want to delete ${deleteConfirm.ids.length} prescriptions? This cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="destructive"
        onConfirm={() => {
          if (deleteConfirm.ids.length > 0) bulkDeleteVisitsMutation.mutate(deleteConfirm.ids);
        }}
      />
    </div>
  );
}
