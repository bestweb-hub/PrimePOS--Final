import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/i18n";
import { PageHeader } from "@/components/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SearchableSelect } from "@/components/searchable-select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient, getApiUrl, fetchPaginated, fetchStats, downloadFile } from "@/lib/queryClient";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Plus, Search, Trash2, DollarSign, Percent, FileText, Printer, CreditCard, ArrowLeft, X, MoreHorizontal, Eye, Pencil, Receipt, TrendingUp, Clock, CheckCircle2, Banknote, Wallet, Building2, Globe, Smartphone, Barcode, User as UserIcon, Stethoscope, ShoppingBag, Pill, CalendarDays, Hash, Tag, Package, RotateCcw, Download, FileSpreadsheet, Shield, ChevronRight, Layers, PiggyBank, ArrowRightLeft, AlertTriangle } from "lucide-react";
import { SearchInputWithBarcode } from "@/components/search-input-with-barcode";
import { TablePagination } from "@/components/table-pagination";
import { useGlobalBarcodeScanner } from "@/hooks/use-global-barcode-scanner";
import { usePermissions } from "@/contexts/auth-context";
import { DateFilterBar, useDateFilter, getDateRange } from "@/components/date-filter";
import { billNoMatches } from "@/lib/bill-utils";
import { capitalizeGender } from "@/lib/utils";
import type { Patient, Service, Injection, Medicine, BillItem, User as UserType, ClinicSettings, Package as PackageType, Doctor, OpdVisit } from "@shared/schema";

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$", EUR: "\u20AC", GBP: "\u00A3", JPY: "\u00A5", KHR: "\u17DB",
  THB: "\u0E3F", VND: "\u20AB", CNY: "\u00A5", MYR: "RM", SGD: "S$",
  INR: "\u20B9", AUD: "A$", CAD: "C$", CHF: "CHF", KRW: "\u20A9",
};

function getCurrencyParts(amount: number, settings?: ClinicSettings | null) {
  const primary = settings?.currency || "USD";
  const pSym = CURRENCY_SYMBOLS[primary] || primary;
  const secondary = settings?.secondaryCurrency;
  const rate = Number(settings?.exchangeRate) || 1;
  const pDecimals = ["JPY", "KRW", "VND", "KHR"].includes(primary) ? 0 : 2;
  const primaryStr = `${pSym}${amount.toFixed(pDecimals)}`;
  if (!secondary || secondary === primary) return { primaryStr, secondaryStr: null };
  const sSym = CURRENCY_SYMBOLS[secondary] || secondary;
  const converted = amount * rate;
  const sDecimals = ["JPY", "KRW", "VND", "KHR"].includes(secondary) ? 0 : 2;
  return { primaryStr, secondaryStr: `${sSym}${converted.toFixed(sDecimals)}` };
}

function formatDualCurrency(amount: number, settings?: ClinicSettings | null) {
  const { primaryStr, secondaryStr } = getCurrencyParts(amount, settings);
  if (!secondaryStr) return primaryStr;
  return `${primaryStr} / ${secondaryStr}`;
}

function dualCurrencyHTML(amount: number, settings?: ClinicSettings | null) {
  const { primaryStr, secondaryStr } = getCurrencyParts(amount, settings);
  if (!secondaryStr) return primaryStr;
  return `${primaryStr} <span style="color:#6b7280;font-size:0.85em;">/ ${secondaryStr}</span>`;
}

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash Pay", icon: Banknote, color: "text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20" },
  { value: "aba", label: "ABA", icon: Building2, color: "text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/20" },
  { value: "acleda", label: "Acleda", icon: Building2, color: "text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20" },
  { value: "other_bank", label: "Other Bank", icon: Building2, color: "text-slate-700 dark:text-slate-300 bg-slate-500/10 border-slate-500/20" },
  { value: "card", label: "Card Pay", icon: CreditCard, color: "text-violet-700 dark:text-violet-300 bg-violet-500/10 border-violet-500/20" },
  { value: "due", label: "Due", icon: Clock, color: "text-orange-700 dark:text-orange-300 bg-orange-500/10 border-orange-500/20" },
  { value: "wechat", label: "WeChat Pay", icon: Smartphone, color: "text-green-700 dark:text-green-300 bg-green-500/10 border-green-500/20" },
  { value: "gpay", label: "GPay", icon: Smartphone, color: "text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/20" },
];

export default function BillingPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { canView, canAdd, canEdit, canDelete } = usePermissions("make_payment");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewBill, setViewBill] = useState<any>(null);
  const [editingBill, setEditingBill] = useState<any | null>(null);
  const [returnBill, setReturnBill] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [selectedPatient, setSelectedPatient] = useState("");
  const [discount, setDiscount] = useState("0");
  const [discountType, setDiscountType] = useState<"amount" | "percentage">("amount");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [referenceDoctor, setReferenceDoctor] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const { datePeriod, setDatePeriod, customFromDate, setCustomFromDate, customToDate, setCustomToDate, monthYear, setMonthYear } = useDateFilter();
  const [activeBillingTab, setActiveBillingTab] = useState("bills");
  const [billsPage, setBillsPage] = useState(1);
  const [billsPageSize, setBillsPageSize] = useState(10);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [searchTerm]);

  const dateRange = getDateRange(datePeriod, customFromDate, customToDate, monthYear);
  useEffect(() => { setBillsPage(1); }, [debouncedSearch, dateRange?.from, dateRange?.to]);
  const { data: billsData, isLoading } = useQuery<{ items: any[]; total: number }>({
    queryKey: ["/api/bills-paginated", billsPage, billsPageSize, debouncedSearch, dateRange?.from, dateRange?.to],
    queryFn: () =>
      fetchPaginated<any>("/api/bills-paginated", {
        page: billsPage,
        limit: Math.max(1, billsPageSize),
        search: debouncedSearch.trim() || undefined,
        dateFrom: dateRange?.from,
        dateTo: dateRange?.to,
      }),
  });
  const { data: billsStats } = useQuery<{ total: number; totalRevenue: number; totalPaid: number; paidCount: number; pendingCount: number }>({
    queryKey: ["/api/bills-stats", debouncedSearch, dateRange?.from, dateRange?.to],
    queryFn: () =>
      fetchStats<{ total: number; totalRevenue: number; totalPaid: number; paidCount: number; pendingCount: number }>(
        "/api/bills-stats",
        {
          search: debouncedSearch.trim() || undefined,
          dateFrom: dateRange?.from,
          dateTo: dateRange?.to,
        }
      ),
  });
  const bills = billsData?.items ?? [];
  const billsTotal = billsStats?.total ?? billsData?.total ?? 0;

  const needsModalData = dialogOpen || !!viewBill || !!editingBill || !!returnBill;

  // Load patients eagerly so clicking the dropdown shows all patients instantly
  const { data: patients = [] } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
    staleTime: 60_000,
  });

  // Load all OPD visits (no limit = all) to enrich the patient dropdown with last-visit context
  const { data: opdVisitsAll = [] } = useQuery<OpdVisit[]>({
    queryKey: ["/api/opd-visits"],
    staleTime: 60_000,
  });

  const { data: settings } = useQuery<ClinicSettings>({
    queryKey: ["/api/settings"],
  });

  const { data: services = [] } = useQuery<Service[]>({
    queryKey: ["/api/services"],
    enabled: needsModalData,
  });

  const { data: medicines = [] } = useQuery<Medicine[]>({
    queryKey: ["/api/medicines"],
    enabled: needsModalData,
  });

  const { data: injectionsList = [] } = useQuery<Injection[]>({
    queryKey: ["/api/injections"],
    enabled: needsModalData,
  });

  const { data: packagesList = [] } = useQuery<PackageType[]>({
    queryKey: ["/api/packages"],
    enabled: needsModalData,
  });

  const { data: doctorsList = [] } = useQuery<Doctor[]>({
    queryKey: ["/api/doctors"],
    enabled: needsModalData,
  });

  const doctorOptions = [
    { value: "none", label: "None" },
    ...doctorsList
      .filter((d) => d.status === "active")
      .map((d) => ({
        value: d.name,
        label: d.specialization ? `${d.name} (${d.specialization})` : d.name,
        searchText: [d.name, d.specialization].filter(Boolean).join(" "),
      })),
  ];

  // Build a map: patientId → most recent OPD visit (sorted by id desc)
  const lastOpdVisitMap = useMemo<Map<number, OpdVisit>>(() => {
    const sorted = [...opdVisitsAll].sort((a, b) => b.id - a.id);
    const map = new Map<number, OpdVisit>();
    for (const v of sorted) {
      if (!map.has(v.patientId)) map.set(v.patientId, v);
    }
    return map;
  }, [opdVisitsAll]);

  // Patient options enriched with last OPD visit info
  const patientOptions = useMemo(() => patients.map(p => {
    const lastVisit = lastOpdVisitMap.get(p.id);
    const visitLabel = lastVisit
      ? ` · ${lastVisit.doctorName ? lastVisit.doctorName.split(" ").slice(-1)[0] : "OPD"} · ${lastVisit.visitId}`
      : " · No OPD visit";
    return {
      value: String(p.id),
      label: `${p.name} (${p.patientId})${visitLabel}`,
      searchText: `${p.name} ${p.patientId} ${lastVisit?.doctorName ?? ""} ${lastVisit?.visitId ?? ""}`,
    };
  }), [patients, lastOpdVisitMap]);

  const [billAction, setBillAction] = useState<"create" | "print" | "payment">("create");
  const [showPreview, setShowPreview] = useState(false);
  const [editingBillId, setEditingBillId] = useState<number | null>(null);
  const [statusValue, setStatusValue] = useState<string>("paid");
  const [medicineQty, setMedicineQty] = useState(1);
  const [medicineBarcodeScan, setMedicineBarcodeScan] = useState("");
  const [customItemName, setCustomItemName] = useState("");
  const [customItemPrice, setCustomItemPrice] = useState("");
  const [customItemQty, setCustomItemQty] = useState(1);
  const [deleteBillConfirm, setDeleteBillConfirm] = useState<{ open: boolean; billId?: number }>({ open: false });
  const [returnQuantities, setReturnQuantities] = useState<Record<number, number>>({});
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentSplits, setPaymentSplits] = useState<Array<{ method: string; amount: number }>>([]);
  const [isSplitMode, setIsSplitMode] = useState(false);
  const [newSplitMethod, setNewSplitMethod] = useState("cash");
  const [newSplitAmount, setNewSplitAmount] = useState("");

  const getPaymentLabel = (method: string) => {
    const found = PAYMENT_METHODS.find(p => p.value === method);
    return found ? found.label : method;
  };

  const getPaymentBadge = (method: string) => {
    const found = PAYMENT_METHODS.find(p => p.value === method);
    if (!found) return <Badge variant="outline">{method}</Badge>;
    const Icon = found.icon;
    return (
      <Badge variant="outline" className={`gap-1 text-[11px] ${found.color}`}>
        <Icon className="h-3 w-3" />
        {found.label}
      </Badge>
    );
  };

  const handleExport = async (format: "xlsx" | "csv" | "pdf") => {
    try {
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (dateRange?.from) params.set("dateFrom", dateRange.from);
      if (dateRange?.to) params.set("dateTo", dateRange.to);
      const suffix = params.toString() ? `?${params.toString()}` : "";
      const filename = format === "pdf" ? "bills.pdf" : format === "csv" ? "bills.csv" : "bills.xlsx";
      await downloadFile(`/api/bills/export/${format}${suffix}`, filename);
      toast({ title: "Export completed", description: `Downloaded ${filename}` });
    } catch (err: any) {
      toast({ title: "Export failed", description: err?.message || "Please try again.", variant: "destructive" });
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string; icon: typeof CheckCircle2 }> = {
      paid: { variant: "default", label: t("billing.paid"), icon: CheckCircle2 },
      draft: { variant: "secondary", label: "Draft", icon: FileText },
      partial: { variant: "secondary", label: t("billing.partial"), icon: Clock },
      pending: { variant: "outline", label: t("billing.pending"), icon: Clock },
      cancelled: { variant: "destructive", label: t("billing.cancelled"), icon: X },
    };
    const cfg = statusMap[status] || { variant: "destructive" as const, label: "Unpaid", icon: X };
    const StatusIcon = cfg.icon;
    return (
      <Badge variant={cfg.variant} className="gap-1 text-[11px]">
        <StatusIcon className="h-3 w-3" />
        {cfg.label}
      </Badge>
    );
  };

  const createBillMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/bills", data);
      return res.json();
    },
    onSuccess: (bill: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/medicines"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lab-tests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sample-collections"] });

      if (bill.status === "draft") {
        toast({ title: "Draft saved" });
      } else if (billAction === "print") {
        printReceipt(bill);
        toast({ title: "Bill created and receipt printed" });
      } else if (billAction === "payment") {
        toast({ title: "Bill created with payment recorded" });
      } else {
        toast({ title: "Bill created successfully" });
      }

      setDialogOpen(false);
      resetForm();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteBillMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/bills/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      toast({ title: "Bill deleted successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const updateBillMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/bills/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dues"] });
      setEditingBill(null);
      setEditingBillId(null);
      setDialogOpen(false);
      resetForm();
      toast({ title: "Bill updated successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const returnMedicineMutation = useMutation({
    mutationFn: async ({ billId, returns }: { billId: number; returns: { itemIndex: number; quantity: number }[] }) => {
      const res = await apiRequest("POST", `/api/bills/${billId}/return`, { returns });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bills-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/medicines"] });
      setReturnBill(null);
      setReturnQuantities({});
      toast({ title: "Medicine return processed. Stock and bill updated." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const ageFromDob = (dob: string | null | undefined): number | null => {
    if (!dob || typeof dob !== "string") return null;
    const birth = new Date(dob);
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age >= 0 ? age : null;
  };
  type PrintLayout = "compact" | "full";
  const printReceipt = (bill: any, layout: PrintLayout = "compact") => {
    const patient = patients.find(p => p.id === Number(selectedPatient || bill.patientId));
    const rawItems = Array.isArray(bill.items) ? bill.items : [];
    const medicineItems = rawItems.filter((i: any) => i?.type === "medicine");
    const medicationTotal = medicineItems.reduce((s: number, i: any) => s + (Number(i.total) || 0), 0);
    const packageItems = rawItems.filter((i: any) => i?.packageId != null || i?.packageName);
    const packageGroups = new Map<number, { name: string; total: number; itemCount: number }>();
    for (const i of packageItems) {
      const id = Number(i.packageId) || 0;
      const name = i.packageName || "Package";
      const total = Number(i.total) || 0;
      const cur = packageGroups.get(id);
      if (cur) {
        cur.total += total;
        cur.itemCount += 1;
      } else packageGroups.set(id, { name, total, itemCount: 1 });
    }
    const standaloneItems = rawItems.filter((i: any) => i?.type !== "medicine" && (i?.packageId == null && i?.packageName == null));
    const printItems: { name: string; quantity: number; unitPrice: number; total: number }[] = [
      ...standaloneItems.map((i: any) => ({ name: i.name, quantity: Number(i.quantity) || 1, unitPrice: Number(i.unitPrice) || 0, total: Number(i.total) || 0 })),
      ...Array.from(packageGroups.values()).map((g) => ({ name: g.itemCount > 1 ? `${g.name} (${g.itemCount} items)` : g.name, quantity: 1, unitPrice: g.total, total: g.total })),
      ...(medicationTotal > 0 ? [{ name: "Medication", quantity: 1, unitPrice: medicationTotal, total: medicationTotal }] : []),
    ];

    const printWindow = window.open("", "_blank", layout === "compact" ? "width=400,height=600" : "width=794,height=1123");
    if (!printWindow) return;
    const clinicName = settings?.clinicName || "";
    const clinicEmail = settings?.email || "";
    const clinicNameDisplay = clinicName || "My Clinic";
    const clinicEmailDisplay = clinicEmail || "";
    const clinicPhone = settings?.phone || "";
    const clinicAddress = settings?.address || "";
    const vatTin = settings?.companyTaxId || "";
    const dateStr = bill.paymentDate || new Date().toISOString().split("T")[0];
    const formattedDate = new Date(dateStr).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

    const pSym = CURRENCY_SYMBOLS[settings?.currency || "USD"] || "$";
    const currencyCode = settings?.currency || "USD";
    const isCompact = layout === "compact";
    const pad = isCompact ? "4px 6px" : "6px 8px";
    const padSm = isCompact ? "3px 4px" : "4px 6px";
    const fBase = isCompact ? 9 : 10;
    const fSm = isCompact ? 8 : 9;
    const fLg = isCompact ? 11 : 13;
    const maxW = isCompact ? "340px" : "100%";
    const bodyPad = isCompact ? "6px 8px" : "10px 14px";
    const teal = "#0d9488";
    const tealBg = "#0d948815";
    const accent = "#0f172a";
    const muted = "#475569";
    const border = "#e2e8f0";

    const billNoShort = (bill.billNo || "").replace(/\s/g, "");
    const billNoBarcode = billNoShort.replace(/[^A-Za-z0-9\-]/g, "") || billNoShort;
    const logoHref = settings?.logo
      ? (settings.logo.startsWith("http") ? settings.logo : `${typeof window !== "undefined" ? window.location.origin : ""}${settings.logo.startsWith("/") ? settings.logo : "/" + settings.logo}`)
      : "";
    const barcodeSize = isCompact ? 16 : 22;
    const totalDue = Number(bill.total) || 0;
    const paidAmt = Number(bill.paidAmount) || 0;
    const amountOwed = Math.max(0, totalDue - paidAmt);
    const subtotalVal = (Number(bill.subtotal) || 0).toFixed(2);
    const discountVal = (Number(bill.discount) || 0).toFixed(2);

    const statusLabel = bill.status === "paid" ? "PAID" : "PENDING";
    const statusColor = bill.status === "paid" ? "#059669" : "#d97706";

    const secSym = settings?.secondaryCurrency ? (CURRENCY_SYMBOLS[settings.secondaryCurrency] || settings.secondaryCurrency) : "";
    const exRate = Number(settings?.exchangeRate) || 1;
    const hasSecondary = !!(settings?.secondaryCurrency && settings.secondaryCurrency !== settings.currency && exRate !== 1);
    const toSec = (v: number) => (v * exRate).toFixed(hasSecondary && exRate > 100 ? 0 : 2);

    printWindow.document.write(`
      <html><head><title>Invoice ${billNoShort}</title>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <script src="https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js"><\/script>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: ${accent}; padding: 0; width: 100%; max-width: ${maxW}; margin: 0 auto; font-size: ${fBase}px; line-height: 1.5; text-align: justify; }
        .invoice-barcode-svg { display: block; max-width: 100%; height: auto; }
        table { border-collapse: collapse; width: 100%; }
        @media print { @page { size: ${settings?.printPageSize || "A5"}; margin: 8mm; } html, body { min-height: 100%; margin: 0; padding: 0; width: 100% !important; max-width: 100% !important; } body { padding: 0; text-align: justify; } .invoice-print-page, .invoice-print-body, .invoice-print-footer { max-width: 100% !important; } * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
        .invoice-print-page { min-height: 100vh; display: flex; flex-direction: column; width: 100%; }
        .invoice-print-body { flex: 1; width: 100%; }
        .invoice-print-footer { margin-top: auto; }
      </style></head><body>

        <div class="invoice-print-page" style="padding:${bodyPad};">

          <div class="invoice-print-body">
          <!-- HEADER (compact) -->
          <div style="text-align:center;margin-bottom:${isCompact ? "4px" : "8px"};padding-bottom:${isCompact ? "4px" : "6px"};border-bottom:2px solid ${border};width:100%;">
            ${logoHref ? `<img src="${logoHref}" alt="Logo" style="max-height:${isCompact ? "28px" : "36px"};margin:0 auto 4px;display:block;" />` : ""}
            <div style="font-size:${isCompact ? "13px" : "16px"};font-weight:900;color:${teal};text-transform:uppercase;letter-spacing:0.05em;margin-bottom:2px;">${clinicNameDisplay}</div>
            <div style="font-size:${isCompact ? "8px" : "9px"};color:${muted};line-height:1.5;">
              ${clinicAddress ? `<div>${clinicAddress}</div>` : ""}
              <div>${[clinicPhone, clinicEmailDisplay].filter(Boolean).join(", ")}</div>
            </div>
          </div>

          <!-- TWO-COLUMN: Patient info (left) | Invoice info (right) - like lab report -->
          <table style="width:100%;margin-bottom:${isCompact ? "5px" : "8px"};font-size:${isCompact ? "10px" : "11px"};border-collapse:collapse;">
            <tr>
              <td style="width:50%;vertical-align:top;padding:${isCompact ? "4px 10px 4px 0" : "6px 12px 6px 0"};">
                <div style="margin-bottom:${isCompact ? "3px" : "4px"};"><strong>Patient Name:</strong> ${patient?.name || "-"}</div>
                ${patient?.patientId ? `<div style="margin-bottom:${isCompact ? "3px" : "4px"};"><strong>UHID:</strong> ${patient.patientId}</div>` : ""}
                <div style="margin-bottom:${isCompact ? "3px" : "4px"};"><strong>Age/Gender:</strong> ${patient?.age != null ? patient.age : (ageFromDob(patient?.dateOfBirth) ?? "-")} / ${capitalizeGender(patient?.gender)}</div>
                <div><strong>Referrer Name:</strong> ${bill.referenceDoctor || "-"}</div>
              </td>
              <td style="width:50%;vertical-align:top;padding:${isCompact ? "4px 0 4px 10px" : "6px 0 6px 12px"};border-left:1px solid ${border};">
                <div style="display:flex;align-items:flex-start;gap:6px;margin-bottom:${isCompact ? "3px" : "4px"};">
                  <div><strong>${billNoShort}</strong></div>
                  ${billNoBarcode ? `<div id="invoice-barcode" style="flex-shrink:0;max-height:${barcodeSize}px;overflow:hidden;"></div>` : ""}
                </div>
                <div><strong>Date:</strong> ${formattedDate}</div>
                ${billNoBarcode ? `<div style="font-size:${isCompact ? "7px" : "8px"};color:${muted};margin-top:2px;">invoice code: ${billNoShort}</div>` : ""}
              </td>
            </tr>
          </table>

          <!-- ITEMS TABLE -->
          <table style="width:100%;margin-bottom:${isCompact ? "5px" : "8px"};">
            <thead>
              <tr style="background:${teal};-webkit-print-color-adjust:exact;print-color-adjust:exact;">
                <th style="padding:${isCompact ? "6px 8px" : "10px 12px"};text-align:center;font-size:${isCompact ? "8px" : "10px"};text-transform:uppercase;letter-spacing:0.08em;color:#fff;font-weight:700;width:${isCompact ? "36px" : "54px"};border-radius:${isCompact ? "4px" : "6px"} 0 0 0;">Item</th>
                <th style="padding:${isCompact ? "6px 8px" : "10px 12px"};text-align:justify;font-size:${isCompact ? "8px" : "10px"};text-transform:uppercase;letter-spacing:0.08em;color:#fff;font-weight:700;">Description</th>
                <th style="padding:${isCompact ? "6px 8px" : "10px 12px"};text-align:right;font-size:${isCompact ? "8px" : "10px"};text-transform:uppercase;letter-spacing:0.08em;color:#fff;font-weight:700;width:${isCompact ? "55px" : "80px"};">Price</th>
                <th style="padding:${isCompact ? "6px 8px" : "10px 12px"};text-align:center;font-size:${isCompact ? "8px" : "10px"};text-transform:uppercase;letter-spacing:0.08em;color:#fff;font-weight:700;width:${isCompact ? "36px" : "54px"};">Qty</th>
                <th style="padding:${isCompact ? "6px 8px" : "10px 12px"};text-align:right;font-size:${isCompact ? "8px" : "10px"};text-transform:uppercase;letter-spacing:0.08em;color:#fff;font-weight:700;width:${isCompact ? "60px" : "90px"};border-radius:0 ${isCompact ? "4px" : "6px"} 0 0;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${printItems.map((item: any, idx: number) => `
                <tr style="border-bottom:1px solid ${border};">
                  <td style="padding:${isCompact ? "5px 8px" : "8px 12px"};text-align:center;font-size:${isCompact ? "9px" : "11px"};font-weight:700;color:${accent};">${String(idx + 1).padStart(2, "0")}</td>
                  <td style="padding:${isCompact ? "5px 8px" : "8px 12px"};font-size:${isCompact ? "9px" : "11px"};color:${accent};text-align:justify;">${item.name}</td>
                  <td style="padding:${isCompact ? "5px 8px" : "8px 12px"};text-align:right;font-size:${isCompact ? "9px" : "11px"};color:${muted};">${pSym}${Number(item.unitPrice).toFixed(2)}</td>
                  <td style="padding:${isCompact ? "5px 8px" : "8px 12px"};text-align:center;font-size:${isCompact ? "9px" : "11px"};color:${accent};">${item.quantity}</td>
                  <td style="padding:${isCompact ? "5px 8px" : "8px 12px"};text-align:right;font-size:${isCompact ? "9px" : "11px"};font-weight:700;color:${accent};">${pSym}${Number(item.total).toFixed(2)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>

          <!-- TOTALS -->
          <div style="display:flex;justify-content:flex-end;margin-bottom:${isCompact ? "5px" : "8px"};width:100%;">
            <div style="width:${isCompact ? "200px" : "260px"};">
              <div style="display:flex;justify-content:space-between;padding:${isCompact ? "2px" : "3px"} 0;font-size:${isCompact ? "9px" : "10px"};">
                <span style="font-weight:600;">Subtotal:</span>
                <span style="font-weight:500;">${pSym}${subtotalVal}${hasSecondary ? ` / ${secSym}${toSec(Number(subtotalVal))}` : ""}</span>
              </div>
              ${Number(discountVal) > 0 ? `<div style="display:flex;justify-content:space-between;padding:${isCompact ? "2px" : "3px"} 0;font-size:${isCompact ? "9px" : "10px"};"><span style="font-weight:600;">Discount:</span><span style="font-weight:500;">-${pSym}${discountVal}${hasSecondary ? ` / ${secSym}${toSec(Number(discountVal))}` : ""}</span></div>` : ""}
              <div style="border-top:2px solid ${accent};margin-top:3px;padding-top:4px;">
                <div style="display:flex;justify-content:space-between;align-items:baseline;padding:2px 0;">
                  <span style="font-weight:800;color:${teal};font-size:${isCompact ? "10px" : "12px"};">Grand Total:</span>
                  <span style="font-weight:900;font-size:${isCompact ? "12px" : "15px"};letter-spacing:-0.02em;">${pSym}${totalDue.toFixed(2)}</span>
                </div>
                ${hasSecondary ? `<div style="display:flex;justify-content:space-between;align-items:baseline;padding:2px 0;"><span style="font-weight:800;color:${teal};font-size:${isCompact ? "10px" : "12px"};">Grand Total:</span><span style="font-weight:900;font-size:${isCompact ? "12px" : "15px"};letter-spacing:-0.02em;">${secSym}${toSec(totalDue)}</span></div>` : ""}
              </div>
              <div style="display:flex;justify-content:space-between;padding:3px 0;margin-top:4px;font-size:${isCompact ? "8px" : "9px"};"><span style="color:${muted};">Amount Paid</span><span style="font-weight:700;color:#059669;">${pSym}${paidAmt.toFixed(2)}</span></div>
              <div style="display:flex;justify-content:space-between;padding:2px 0;font-size:${isCompact ? "8px" : "9px"};"><span style="color:${muted};">Paid By</span><span style="font-weight:600;color:${accent};">${getPaymentLabel(bill.paymentMethod)}</span></div>
              ${amountOwed > 0 ? `<div style="display:flex;justify-content:space-between;padding:2px 0;font-size:${isCompact ? "8px" : "9px"};"><span style="color:${muted};">Balance Due</span><span style="font-weight:700;color:#ef4444;">${pSym}${amountOwed.toFixed(2)}</span></div>` : ""}
            </div>
          </div>

          </div>

          <div class="invoice-print-footer" style="width:100%;">
          <!-- FOOTER -->
          <div style="text-align:center;margin-top:${isCompact ? "5px" : "8px"};padding-top:${isCompact ? "4px" : "6px"};border-top:2px solid ${border};width:100%;">
            <div style="font-size:${isCompact ? "8px" : "10px"};font-weight:800;color:${teal};text-transform:uppercase;letter-spacing:0.05em;line-height:1.4;">Thank you for choosing ${clinicNameDisplay}!</div>
            ${clinicEmailDisplay ? `<div style="font-size:${isCompact ? "7px" : "8px"};color:${muted};margin-top:2px;text-transform:uppercase;font-weight:500;">For questions, contact ${clinicEmailDisplay}</div>` : ""}
          </div>
          </div>
        </div>

        <script>
        (function() {
          var barcodeVal = ${JSON.stringify(billNoBarcode)};
          window.onload = function() {
            try {
              var el = document.getElementById("invoice-barcode");
              if (el && barcodeVal && typeof JsBarcode !== "undefined") {
                var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                el.appendChild(svg);
                JsBarcode(svg, barcodeVal, { format: "CODE128", width: 1.2, height: ${barcodeSize}, displayValue: false, margin: 2, lineColor: "#000000", background: "#ffffff" });
              }
            } catch (e) {}
            setTimeout(function() { window.print(); }, 150);
          };
        })();
        <\/script>
      </body></html>
    `);
    printWindow.document.close();
  };

  const resetForm = () => {
    setBillItems([]);
    setSelectedPatient("");
    setCustomItemName("");
    setCustomItemPrice("");
    setCustomItemQty(1);
    setDiscount("0");
    setDiscountType("amount");
    setPaymentMethod("cash");
    setReferenceDoctor("");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setShowPreview(false);
    setEditingBill(null);
    setEditingBillId(null);
    setAmountPaid("");
    setPaymentSplits([]);
    setIsSplitMode(false);
    setNewSplitMethod("cash");
    setNewSplitAmount("");
  };

  const addServiceItem = (serviceId: string) => {
    const service = services.find(s => s.id === Number(serviceId));
    if (!service) return;
    setBillItems(prev => [...prev, {
      name: service.name,
      type: "service",
      quantity: 1,
      unitPrice: Number(service.price),
      total: Number(service.price),
      serviceId: service.id,
    }]);
  };

  const addInjectionItem = (injectionId: string) => {
    const injection = injectionsList.find(inj => inj.id === Number(injectionId));
    if (!injection) return;
    setBillItems(prev => [...prev, {
      name: injection.name,
      type: "injection",
      quantity: 1,
      unitPrice: Number(injection.price),
      total: Number(injection.price),
    }]);
  };

  const addPackageToBill = (packageId: string) => {
    const pkg = packagesList.find(p => p.id === Number(packageId));
    if (!pkg || !Array.isArray(pkg.items)) return;
    const newItems: BillItem[] = pkg.items.map((item) => {
      const qty = Number(item.quantity) || 1;
      const unitPrice = Number(item.unitPrice) || 0;
      const billType = item.type === "custom" ? "service" : item.type as "service" | "medicine" | "injection";
      return {
        name: item.name,
        type: billType,
        quantity: qty,
        unitPrice,
        total: qty * unitPrice,
        ...(billType === "medicine" && item.refId != null ? { medicineId: item.refId } : {}),
        ...(billType === "service" && item.refId != null ? { serviceId: item.refId } : {}),
        packageId: pkg.id,
        packageName: pkg.name,
      };
    });
    setBillItems(prev => [...prev, ...newItems]);
  };

  /** Selling price per piece (use for bills). Prefer local; fallback to foreigner or legacy sellingPrice. */
  const getSellingPricePerPiece = (med: Medicine) => {
    const local = Number(med.sellingPriceLocal) ?? 0;
    const foreign = Number(med.sellingPriceForeigner) ?? 0;
    const legacy = Number(med.sellingPrice) ?? 0;
    if (local > 0) return Math.round(local * 100) / 100;
    if (foreign > 0) return Math.round(foreign * 100) / 100;
    return Math.round(legacy * 100) / 100;
  };

  const addMedicineFromObject = (med: Medicine) => {
    const unitPrice = getSellingPricePerPiece(med);
    if (unitPrice <= 0) {
      toast({ title: "This medicine has no selling price set (Local or Foreigner)", variant: "destructive" });
      return;
    }
    const addQty = Math.max(1, Math.floor(medicineQty));
    const availableStock = Number(med.stockCount ?? 0);
    const alreadyInBill = billItems
      .filter(it => it.type === "medicine" && it.medicineId === med.id)
      .reduce((sum, it) => sum + it.quantity, 0);
    if (addQty + alreadyInBill > availableStock) {
      toast({ title: `Not enough stock. Available: ${availableStock} pcs, already in bill: ${alreadyInBill} pcs`, variant: "destructive" });
      return;
    }
    const total = Math.round(unitPrice * addQty * 100) / 100;
    setBillItems(prev => [...prev, { name: med.name, type: "medicine", quantity: addQty, unitPrice, total, medicineId: med.id }]);
  };

  const addMedicineByBarcode = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    let med: Medicine | undefined;
    if (/^MED-\d+$/i.test(trimmed)) {
      const id = parseInt(trimmed.replace(/^MED-/i, ""), 10);
      med = medicines.find(m => m.id === id);
    } else {
      med = medicines.find(m => (m.batchNo || "").toLowerCase() === trimmed.toLowerCase() || (m.batchNo || "").toLowerCase().includes(trimmed.toLowerCase()));
      if (!med) med = medicines.find(m => String(m.id) === trimmed);
    }
    if (med) {
      addMedicineFromObject(med);
      setMedicineBarcodeScan("");
      return;
    }
    try {
      const res = await apiRequest("GET", `/api/medicines/lookup?code=${encodeURIComponent(trimmed)}`);
      const fromApi = await res.json() as Medicine;
      addMedicineFromObject(fromApi);
      setMedicineBarcodeScan("");
      queryClient.invalidateQueries({ queryKey: ["/api/medicines"] });
    } catch {
      toast({ title: "Medicine not found", description: `No medicine for barcode: ${trimmed}`, variant: "destructive" });
    }
  };

  const addMedicineItem = (medicineId: string) => {
    const med = medicines.find(m => m.id === Number(medicineId));
    if (!med) return;
    addMedicineFromObject(med);
  };

  const addCustomItem = () => {
    const name = customItemName.trim();
    const price = Number(customItemPrice) || 0;
    const qty = Math.max(1, Math.floor(customItemQty));
    if (!name) {
      toast({ title: "Enter item name", variant: "destructive" });
      return;
    }
    if (price < 0) {
      toast({ title: "Price must be positive", variant: "destructive" });
      return;
    }
    const total = Math.round(price * qty * 100) / 100;
    setBillItems(prev => [...prev, { name, type: "custom", quantity: qty, unitPrice: price, total }]);
    setCustomItemName("");
    setCustomItemPrice("");
    setCustomItemQty(1);
  };

  const updateItemQuantity = (index: number, qty: number) => {
    setBillItems(prev => {
      const item = prev[index];
      if (!item) return prev;
      if (item.type === "medicine" && item.medicineId != null) {
        const med = medicines.find(m => m.id === item.medicineId);
        if (med) {
          const availableStock = Number(med.stockCount ?? 0);
          const otherQty = prev
            .filter((it, idx) => idx !== index && it.type === "medicine" && it.medicineId === item.medicineId)
            .reduce((sum, it) => sum + it.quantity, 0);
          if (qty + otherQty > availableStock) {
            toast({ title: `Not enough stock. Available: ${availableStock} pcs`, variant: "destructive" });
            return prev;
          }
        }
      }
      return prev.map((it, i) =>
        i === index ? { ...it, quantity: qty, total: it.unitPrice * qty } : it
      );
    });
  };

  const removeItem = (index: number) => {
    setBillItems(prev => prev.filter((_, i) => i !== index));
  };

  const subtotal = billItems.reduce((sum, item) => sum + item.total, 0);
  const discountValue = Number(discount) || 0;
  const discountAmount = discountType === "percentage"
    ? (subtotal * discountValue) / 100
    : discountValue;
  const total = Math.max(0, subtotal - discountAmount);

  useEffect(() => {
    if (editingBillId == null && !isSplitMode && paymentSplits.length === 0) {
      setAmountPaid(total > 0 ? total.toFixed(2) : "");
    }
  }, [total, editingBillId, isSplitMode, paymentSplits.length]);

  const handleCreateBill = () => {
    if (!selectedPatient || billItems.length === 0) {
      toast({ title: "Please select a patient and add items", variant: "destructive" });
      return;
    }
    if (editingBillId != null) {
      const paid = paymentSplits.length > 0
        ? paymentSplits.reduce((s, sp) => s + sp.amount, 0)
        : parseFloat(amountPaid || "0") || 0;
      updateBillMutation.mutate({
        id: editingBillId,
        data: {
          patientId: Number(selectedPatient),
          items: billItems,
          subtotal: subtotal.toFixed(2),
          discount: discountAmount.toFixed(2),
          discountType,
          tax: "0.00",
          total: total.toFixed(2),
          paidAmount: Math.min(paid, total).toFixed(2),
          status: statusValue,
          paymentMethod: paymentSplits.length > 0 ? "split" : paymentMethod,
          paymentSplits: paymentSplits.length > 0 ? paymentSplits : undefined,
          referenceDoctor: referenceDoctor?.trim() || null,
          paymentDate: paymentDate || null,
        },
      });
      return;
    }
    const paid = paymentSplits.length > 0
      ? paymentSplits.reduce((s, sp) => s + sp.amount, 0)
      : parseFloat(amountPaid || "0") || 0;
    const status = paid >= total ? "paid" : paid > 0 ? "partial" : "unpaid";
    const method = paymentSplits.length > 0 ? "split" : paymentMethod;
    const splits = paymentSplits.length > 0 ? paymentSplits : undefined;
    createBillMutation.mutate({
      billNo: "_",
      patientId: Number(selectedPatient),
      items: billItems,
      subtotal: subtotal.toFixed(2),
      discount: discountAmount.toFixed(2),
      discountType,
      tax: "0.00",
      total: total.toFixed(2),
      paidAmount: Math.min(paid, total).toFixed(2),
      paymentMethod: method,
      paymentSplits: splits,
      referenceDoctor: referenceDoctor?.trim() || null,
      paymentDate: paymentDate || null,
      status,
    });
  };

  const handleSaveDraft = () => {
    if (!selectedPatient || billItems.length === 0) {
      toast({ title: "Please select a patient and add items", variant: "destructive" });
      return;
    }
    createBillMutation.mutate({
      billNo: "_",
      patientId: Number(selectedPatient),
      items: billItems,
      subtotal: subtotal.toFixed(2),
      discount: discountAmount.toFixed(2),
      discountType,
      tax: "0.00",
      total: total.toFixed(2),
      paidAmount: "0.00",
      paymentMethod,
      referenceDoctor: referenceDoctor?.trim() || null,
      paymentDate: paymentDate || null,
      status: "draft",
    });
  };

  useEffect(() => {
    if (debouncedSearch && bills.length === 1) setViewBill(bills[0]);
  }, [debouncedSearch, bills]);

  const handleBarcodeSearch = async (v: string) => {
    const val = v?.trim() ?? "";
    if (!val) return;
    try {
      const billRes = await fetch(getApiUrl(`/api/bills/by-billno?billNo=${encodeURIComponent(val)}`), { credentials: "include" });
      if (billRes.ok) {
        const bill = await billRes.json();
        setSearchTerm(val);
        setViewBill(bill);
        return;
      }
    } catch { /* fall through */ }
    try {
      const patRes = await fetch(getApiUrl(`/api/patients/by-patient-id?patientId=${encodeURIComponent(val)}`), { credentials: "include" });
      if (patRes.ok) {
        const pat = await patRes.json();
        setSearchTerm(pat.name || val);
        const billRes2 = await fetch(getApiUrl(`/api/bills-paginated?page=1&limit=10&patientId=${pat.id}`), { credentials: "include" });
        if (billRes2.ok) {
          const data = await billRes2.json();
          const byPatient = data.items || [];
          if (byPatient.length === 1) setViewBill(byPatient[0]);
        }
        return;
      }
    } catch { /* fall through */ }
    setSearchTerm(val);
  };

  useGlobalBarcodeScanner(handleBarcodeSearch);

  const startEditBill = (bill: any) => {
    if (!bill) return;
    setEditingBill(bill);
    setEditingBillId(bill.id ?? null);
    const items: BillItem[] = Array.isArray(bill.items)
      ? bill.items.map((it: any) => {
          const qty = Number(it.quantity) || 0;
          const unitPrice = Number(it.unitPrice) || 0;
          const totalValue = it.total != null ? Number(it.total) : qty * unitPrice;
          return {
            ...it,
            quantity: qty,
            unitPrice,
            total: totalValue,
          };
        })
      : [];
    setBillItems(items);
    setSelectedPatient(bill.patientId != null ? String(bill.patientId) : "");
    const discType = bill.discountType === "percentage" ? "percentage" : "amount";
    setDiscountType(discType);
    const numericDiscount = Number(bill.discount) || 0;
    const subtotalFromItems = items.reduce((sum, it) => sum + it.total, 0);
    if (discType === "percentage" && subtotalFromItems > 0) {
      const pct = (numericDiscount / subtotalFromItems) * 100;
      setDiscount(String(Number(pct.toFixed(2))));
    } else {
      setDiscount(String(numericDiscount.toFixed(2)));
    }
    setPaymentMethod(bill.paymentMethod || "cash");
    setReferenceDoctor(bill.referenceDoctor || "");
    setStatusValue(typeof bill.status === "string" && bill.status.trim() ? bill.status : "paid");
    const splits = Array.isArray((bill as any).paymentSplits) ? (bill as any).paymentSplits : [];
    setPaymentSplits(splits);
    setIsSplitMode(splits.length > 0);
    setAmountPaid(String(Number(bill.paidAmount ?? 0).toFixed(2)));
    if (bill.paymentDate) {
      setPaymentDate(String(bill.paymentDate).split("T")[0]);
    } else if (bill.createdAt) {
      setPaymentDate(new Date(bill.createdAt).toISOString().split("T")[0]);
    } else {
      setPaymentDate(new Date().toISOString().split("T")[0]);
    }
    setShowPreview(false);
    setBillAction("create");
    setDialogOpen(true);
  };

  const totalRevenue = billsStats?.totalRevenue ?? 0;
  const totalPaid = billsStats?.totalPaid ?? 0;
  const paidCount = billsStats?.paidCount ?? 0;
  const pendingCount = billsStats?.pendingCount ?? 0;

  const getBillBreakdown = (row: any) => {
    const items = Array.isArray(row.items) ? row.items : [];
    const standalone = items.filter((i: any) => i?.packageId == null && i?.packageName == null);
    const pkgItems = items.filter((i: any) => i?.packageId != null || i?.packageName != null);
    const medQty = standalone.filter((i: any) => i?.type === "medicine").reduce((s: number, i: any) => s + (Number(i.quantity) || 0), 0);
    const svcTotal = standalone.filter((i: any) => i?.type === "service").reduce((s: number, i: any) => s + (Number(i.total) || 0), 0);
    const injTotal = standalone.filter((i: any) => i?.type === "injection").reduce((s: number, i: any) => s + (Number(i.total) || 0), 0);
    const pkgTotal = pkgItems.reduce((s: number, i: any) => s + (Number(i.total) || 0), 0);
    return { medQty, svcTotal, injTotal, pkgTotal };
  };

  const billColumns = [
    { header: t("billing.billNo"), accessor: (row: any) => (
      <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">{row.billNo}</span>
    )},
    { header: t("common.date"), accessor: (row: any) => {
      const d = row.paymentDate || (row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "-");
      return <span className="text-xs text-muted-foreground whitespace-nowrap">{d}</span>;
    }},
    { header: t("billing.patient"), accessor: (row: any) => (
      <span className="font-medium text-sm">{row.patientName}</span>
    )},
    { header: "Qty (Med)", accessor: (row: any) => {
      const { medQty } = getBillBreakdown(row);
      return medQty > 0
        ? <Badge variant="secondary" className="text-[11px]">{medQty} pcs</Badge>
        : <span className="text-xs text-muted-foreground">-</span>;
    }},
    { header: "Services", accessor: (row: any) => {
      const { svcTotal } = getBillBreakdown(row);
      return svcTotal > 0
        ? <span className="text-xs font-medium text-sky-600 dark:text-sky-400">{formatDualCurrency(svcTotal, settings)}</span>
        : <span className="text-xs text-muted-foreground">-</span>;
    }},
    { header: "Injection", accessor: (row: any) => {
      const { injTotal } = getBillBreakdown(row);
      return injTotal > 0
        ? <span className="text-xs font-medium text-violet-600 dark:text-violet-400">{formatDualCurrency(injTotal, settings)}</span>
        : <span className="text-xs text-muted-foreground">-</span>;
    }},
    { header: "Packages", accessor: (row: any) => {
      const { pkgTotal } = getBillBreakdown(row);
      return pkgTotal > 0
        ? <span className="text-xs font-medium text-amber-600 dark:text-amber-400">{formatDualCurrency(pkgTotal, settings)}</span>
        : <span className="text-xs text-muted-foreground">-</span>;
    }},
    { header: t("common.total"), accessor: (row: any) => <span className="font-semibold text-sm text-emerald-600 dark:text-emerald-400">{formatDualCurrency(Number(row.total), settings)}</span> },
    { header: t("billing.paid"), accessor: (row: any) => (
      <span className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">{formatDualCurrency(Number(row.paidAmount), settings)}</span>
    )},
    { header: t("billing.paymentMethod"), accessor: (row: any) => getPaymentBadge(row.paymentMethod) },
    { header: t("common.status"), accessor: (row: any) => getStatusBadge(row.status) },
    { header: t("common.actions"), accessor: (row: any) => (
      (canView || canEdit || canDelete) ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" data-testid={`button-actions-${row.id}`} onClick={(e) => e.stopPropagation()}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canView && (
          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setViewBill(row); }} data-testid={`action-view-${row.id}`} className="gap-2">
            <Eye className="h-4 w-4 text-blue-500 dark:text-blue-400" /> {t("common.view")}
          </DropdownMenuItem>
          )}
          {canView && (
          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); printReceipt(row, "compact"); }} data-testid={`action-print-compact-${row.id}`} className="gap-2">
            <Printer className="h-4 w-4 text-violet-500 dark:text-violet-400" /> Print (Compact)
          </DropdownMenuItem>
          )}
          {canView && (
          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); printReceipt(row, "full"); }} data-testid={`action-print-full-${row.id}`} className="gap-2">
            <Printer className="h-4 w-4 text-violet-500 dark:text-violet-400" /> Print (Full size)
          </DropdownMenuItem>
          )}
          {canEdit && (
          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); startEditBill(row); }} data-testid={`action-edit-${row.id}`} className="gap-2">
            <Pencil className="h-4 w-4 text-amber-500 dark:text-amber-400" /> {t("common.edit")}
          </DropdownMenuItem>
          )}
          {canEdit && row.status === "paid" && (row.items || []).some((i: any) => i?.type === "medicine") && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setReturnBill(row); setReturnQuantities({}); }} data-testid={`action-return-${row.id}`} className="gap-2">
              <RotateCcw className="h-4 w-4 text-teal-500 dark:text-teal-400" /> {t("billing.returnMedicine")}
            </DropdownMenuItem>
          )}
          {canDelete && (
          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setDeleteBillConfirm({ open: true, billId: row.id }); }} className="text-red-600 dark:text-red-400 gap-2" data-testid={`action-delete-${row.id}`}>
            <Trash2 className="h-4 w-4" /> {t("common.delete")}
          </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      ) : <span className="text-xs text-muted-foreground">-</span>
    )},
  ];

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title={t("billing.title")}
        description={t("billing.subtitle")}
        actions={
          <div className="flex items-center gap-2">
            {canView && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" data-testid="button-export-bills">
                    <Download className="h-4 w-4 mr-1" /> {t("common.export")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleExport("xlsx")} data-testid="button-export-bills-excel">
                    <FileSpreadsheet className="h-4 w-4 mr-2" /> Excel (.xlsx)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport("csv")} data-testid="button-export-bills-csv">
                    <FileText className="h-4 w-4 mr-2" /> CSV (.csv)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport("pdf")} data-testid="button-export-bills-pdf">
                    <FileText className="h-4 w-4 mr-2" /> PDF (.pdf)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {canAdd ? (
            <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
              <DialogTrigger asChild>
                <Button data-testid="button-new-bill">
                  <Plus className="h-4 w-4 mr-1" /> {t("billing.createBill")}
                </Button>
              </DialogTrigger>
            <DialogContent className="w-[calc(100%-2rem)] max-w-5xl lg:max-w-6xl max-h-[92vh] overflow-y-auto p-6 sm:p-8">
              <DialogHeader className="pb-4 border-b border-border/50">
                <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight">
                  {showPreview
                    ? t("billing.invoice")
                    : editingBill
                    ? `${t("common.edit")} - ${editingBill.billNo || ""}`
                    : t("billing.createBill")}
                </DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  {showPreview
                    ? t("billing.invoice")
                    : t("billing.subtitle")}
                </DialogDescription>
              </DialogHeader>

              {showPreview ? (
                <div className="space-y-4">
                  <div className="border rounded-md p-5 bg-white dark:bg-card" data-testid="invoice-preview">
                    {/* Header: Logo + Clinic Info | INVOICE + Number */}
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div>
                        {settings?.logo && (
                          <img src={settings.logo} alt="Clinic Logo" className="h-10 mb-1.5 object-contain" data-testid="img-clinic-logo" />
                        )}
                        <h2 className="text-base font-bold text-blue-700 dark:text-blue-400">{settings?.clinicName || ""}</h2>
                        {settings?.address && <p className="text-[10px] text-muted-foreground">{settings.address}</p>}
                        {settings?.phone && <p className="text-[10px] text-muted-foreground">{settings.phone}</p>}
                        {settings?.email && <p className="text-[10px] text-muted-foreground">{settings.email}</p>}
                      </div>
                      <div className="text-right">
                        <h3 className="text-xl font-extrabold tracking-wide">{t("billing.invoice")}</h3>
                        <p className="text-xs text-muted-foreground mt-1">Invoice N°: <span className="font-semibold text-foreground">{(settings?.invoicePrefix || "INV").replace(/\s/g, "").slice(0, 4) || "INV"}{String((bills?.length || 0) + 1).padStart(5, "0")}</span></p>
                        <p className="text-xs text-muted-foreground">Date: {new Date(paymentDate || new Date()).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
                        <Badge className="mt-1.5 bg-amber-500 text-white border-amber-600">{t("billing.pending")}</Badge>
                      </div>
                    </div>

                    {/* Patient & Details */}
                    <div className="grid grid-cols-2 gap-0 rounded-md border bg-muted/30 mb-4">
                      <div className="p-3">
                        <p className="text-[10px] uppercase text-blue-600 dark:text-blue-400 font-semibold tracking-wide mb-1">{t("billing.patient")}</p>
                        <p className="text-sm font-semibold">{patients.find(p => p.id === Number(selectedPatient))?.name || "-"}</p>
                        {(() => { const p = patients.find(pt => pt.id === Number(selectedPatient)); return p ? (
                          <>
                            <p className="text-[11px] text-muted-foreground">ID: {p.patientId}</p>
                            {p.gender && <p className="text-[11px] text-muted-foreground">Gender: {p.gender}</p>}
                          </>
                        ) : null; })()}
                      </div>
                      <div className="p-3 border-l">
                        <p className="text-[10px] uppercase text-amber-600 dark:text-amber-400 font-semibold tracking-wide mb-1">Details</p>
                        {referenceDoctor?.trim() && (
                          <p className="text-[11px]"><span className="text-muted-foreground">Ref Doctor:</span> <span className="font-medium">{referenceDoctor}</span></p>
                        )}
                        <p className="text-[11px]"><span className="text-muted-foreground">Payment:</span> <span className="font-medium">{getPaymentLabel(paymentMethod)}</span></p>
                      </div>
                    </div>

                    {/* Items Table (all items as-is) */}
                    <div className="mb-4 rounded-md overflow-hidden border">
                      <div className="grid grid-cols-[36px,1fr,70px,46px,80px] bg-gradient-to-r from-blue-600 to-violet-600 text-white text-[11px] font-semibold">
                        <span className="p-2 text-center">#</span>
                        <span className="p-2">Description</span>
                        <span className="p-2 text-right">Price</span>
                        <span className="p-2 text-center">Qty</span>
                        <span className="p-2 text-right">Total ({settings?.currency || "USD"})</span>
                      </div>
                      {billItems.map((item, i) => (
                        <div key={i} className="grid grid-cols-[36px,1fr,70px,46px,80px] text-sm border-b last:border-b-0">
                          <span className="p-2 text-center text-muted-foreground text-xs">{i + 1}</span>
                          <span className="p-2">{item.name}</span>
                          <span className="p-2 text-right text-muted-foreground">{(CURRENCY_SYMBOLS[settings?.currency || "USD"] || "$")}{item.unitPrice.toFixed(2)}</span>
                          <span className="p-2 text-center">{item.quantity}</span>
                          <span className="p-2 text-right font-medium text-emerald-600 dark:text-emerald-400">{(CURRENCY_SYMBOLS[settings?.currency || "USD"] || "$")}{item.total.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>

                    {/* Totals */}
                    <div className="flex justify-end mb-4">
                      <div className="w-64 space-y-1 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">{t("common.subtotal")}</span>
                          <span className="text-right text-emerald-600 dark:text-emerald-400">{formatDualCurrency(subtotal, settings)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">{t("billing.discount")}{discountType === "percentage" ? ` (${Number(discount) || 0}%)` : ""}</span>
                          <span className="text-right text-red-500">-{formatDualCurrency(discountAmount, settings)}</span>
                        </div>
                        <Separator />
                        {(() => {
                          const { primaryStr, secondaryStr } = getCurrencyParts(total, settings);
                          return (
                            <>
                              <div className="flex justify-between gap-2 font-bold text-emerald-700 dark:text-emerald-400 text-base pt-0.5">
                                <span>{t("billing.grandTotal")}</span>
                                <span className="text-right">{primaryStr}</span>
                              </div>
                              {secondaryStr && (
                                <div className="flex justify-between gap-2 font-bold text-emerald-700 dark:text-emerald-400 text-base">
                                  <span>{t("billing.grandTotal")}</span>
                                  <span className="text-right">{secondaryStr}</span>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Payment Information */}
                    <div className="rounded-md bg-violet-500/10 border border-violet-500/20 p-3 mb-4">
                      <p className="text-[10px] uppercase text-violet-700 dark:text-violet-400 font-semibold tracking-wide mb-1">{t("billing.paymentMethod")}</p>
                      <p className="text-xs text-muted-foreground">Payment for the above medical services at {settings?.clinicName || ""}.</p>
                      <p className="text-[11px] text-muted-foreground mt-1">{t("common.amount")}: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatDualCurrency(total, settings)}</span> via <span className="font-semibold text-foreground">{getPaymentLabel(paymentMethod)}</span></p>
                    </div>

                    {/* Footer */}
                    <Separator className="mb-3" />
                    <div className="text-center space-y-0.5" data-testid="invoice-footer">
                      <p className="text-sm font-semibold">Thank you for choosing {settings?.clinicName || "us"}!</p>
                      <p className="text-xs text-muted-foreground">For questions, contact {settings?.email || "your clinic"}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setShowPreview(false)}
                      data-testid="button-back-to-form"
                    >
                      <ArrowLeft className="h-4 w-4 mr-1.5" />
                      {t("common.back")}
                    </Button>
                    <Button
                      onClick={() => { setBillAction("print"); handleCreateBill(); }}
                      disabled={createBillMutation.isPending}
                      className="bg-blue-600 hover:bg-blue-600 text-white border-blue-700"
                      data-testid="button-confirm-print"
                    >
                      <Printer className="h-4 w-4 mr-1.5" />
                      {createBillMutation.isPending ? t("common.loading") : t("billing.printInvoice")}
                    </Button>
                  </div>
                </div>
              ) : (

              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Hash className="h-4 w-4 text-blue-500" />
                    <span className="text-sm font-medium text-muted-foreground">Invoice</span>
                    <Badge variant="outline" className="font-mono text-xs">Auto</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                    <Input
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-[160px]"
                      data-testid="input-payment-date"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <UserIcon className="h-4 w-4 text-blue-500" />
                      <Label className="text-sm font-semibold">{t("billing.patient")} *</Label>
                    </div>
                    <SearchableSelect
                      value={selectedPatient}
                      onValueChange={setSelectedPatient}
                      placeholder={t("billing.selectPatient")}
                      searchPlaceholder="Search patient name or ID..."
                      emptyText="No patient found."
                      data-testid="select-bill-patient"
                      options={patientOptions}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Stethoscope className="h-4 w-4 text-violet-500" />
                      <Label className="text-sm font-semibold">Doctor / Refer Name</Label>
                    </div>
                    <Input
                      list="create-bill-doctor-list"
                      value={referenceDoctor}
                      onChange={(e) => setReferenceDoctor(e.target.value)}
                      placeholder="Select or type doctor / refer name..."
                      className="w-full"
                      data-testid="input-reference-doctor"
                    />
                    <datalist id="create-bill-doctor-list">
                      <option value="" />
                      {doctorOptions.filter(o => o.value !== "none").map((o) => (
                        <option key={o.value} value={o.value} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <Card className="border-dashed">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <ShoppingBag className="h-4 w-4 text-blue-500" />
                        <span className="text-sm font-semibold">{t("billing.services")}</span>
                      </div>
                      <SearchableSelect
                        onValueChange={addServiceItem}
                        placeholder={t("billing.selectService")}
                        searchPlaceholder="Search service..."
                        emptyText="No service found."
                        data-testid="select-add-service"
                        resetAfterSelect
                        options={services.filter(s => s.isActive).map(s => ({
                          value: String(s.id),
                          label: `${s.name} - $${s.price}`,
                          searchText: s.name,
                        }))}
                      />
                      <div className="flex items-center gap-2 pt-1">
                        <Pill className="h-4 w-4 text-cyan-500" />
                        <span className="text-sm font-semibold">Injection</span>
                      </div>
                      <SearchableSelect
                        onValueChange={addInjectionItem}
                        placeholder="Select Injection"
                        searchPlaceholder="Search injection..."
                        emptyText="No injection found."
                        data-testid="select-add-injection"
                        resetAfterSelect
                        options={injectionsList.filter(inj => inj.isActive).map(inj => ({
                          value: String(inj.id),
                          label: `${inj.name} - $${inj.price}`,
                          searchText: inj.name,
                        }))}
                      />
                      <div className="flex items-center gap-2 pt-1">
                        <Package className="h-4 w-4 text-fuchsia-500" />
                        <span className="text-sm font-semibold">Packages</span>
                      </div>
                      <SearchableSelect
                        onValueChange={addPackageToBill}
                        placeholder="Select Package"
                        searchPlaceholder="Search package..."
                        emptyText="No package found."
                        data-testid="select-add-package"
                        resetAfterSelect
                        options={packagesList.filter(p => p.isActive).map(p => {
                          const total = (p.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0), 0);
                          return {
                            value: String(p.id),
                            label: `${p.name} - $${total.toFixed(2)} (${(p.items || []).length} items)`,
                            searchText: p.name,
                          };
                        })}
                      />
                      <div className="flex items-center gap-2 pt-1">
                        <Tag className="h-4 w-4 text-amber-500" />
                        <span className="text-sm font-semibold">Custom Item</span>
                      </div>
                      <div className="flex flex-wrap gap-2 items-end">
                        <Input
                          placeholder="Item name"
                          value={customItemName}
                          onChange={e => setCustomItemName(e.target.value)}
                          onKeyDown={e => e.key === "Enter" && addCustomItem()}
                          className="flex-1 min-w-[100px]"
                          data-testid="input-custom-item-name"
                        />
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Price"
                          value={customItemPrice}
                          onChange={e => setCustomItemPrice(e.target.value)}
                          className="w-20"
                          data-testid="input-custom-item-price"
                        />
                        <Input
                          type="number"
                          min={1}
                          value={customItemQty}
                          onChange={e => setCustomItemQty(Number(e.target.value) || 1)}
                          className="w-14"
                        />
                        <Button type="button" variant="outline" size="sm" onClick={addCustomItem} data-testid="button-add-custom-item">
                          Add
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="border-dashed">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Pill className="h-4 w-4 text-emerald-500" />
                        <span className="text-sm font-semibold">{t("billing.medicines")}</span>
                        <span className="text-xs text-muted-foreground">(pieces)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Barcode className="h-4 w-4 text-muted-foreground shrink-0" />
                        <SearchInputWithBarcode
                          placeholder="Scan barcode to add medicine"
                          className="flex-1 h-9 text-sm"
                          value={medicineBarcodeScan}
                          onChange={(e) => setMedicineBarcodeScan(e.target.value)}
                          onSearch={addMedicineByBarcode}
                          data-testid="input-medicine-barcode-scan"
                        />
                      </div>
                      <div className="flex gap-2 items-end">
                        <div className="flex-1 min-w-0">
                          <SearchableSelect
                            onValueChange={addMedicineItem}
                            placeholder={t("billing.selectMedicine")}
                            searchPlaceholder="Search medicine..."
                            emptyText="No medicine found."
                            data-testid="select-add-medicine"
                            resetAfterSelect
                            options={medicines.filter(m => m.isActive).map(m => {
                              const unitPrice = getSellingPricePerPiece(m);
                              const stock = m.stockCount ?? 0;
                              const alert = m.stockAlert ?? 10;
                              const status = stock === 0 ? "Out" : stock < alert ? "Low" : "In stock";
                              return {
                                value: String(m.id),
                                label: `${m.name} · $${unitPrice.toFixed(2)}/pc · ${stock} ${status}`,
                                searchText: `${m.name} ${m.category || ""}`,
                              };
                            })}
                          />
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Label htmlFor="med-qty-add" className="text-xs text-muted-foreground whitespace-nowrap">Qty</Label>
                          <Input
                            id="med-qty-add"
                            type="number"
                            min={1}
                            className="w-20 h-9 text-center"
                            value={medicineQty}
                            onChange={(e) => setMedicineQty(Math.max(1, Number(e.target.value) || 1))}
                            data-testid="input-medicine-qty-add"
                          />
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">Selling price per piece. Quantity is always in pieces.</p>
                    </CardContent>
                  </Card>
                </div>

                {billItems.length > 0 && (
                  <Card>
                    <CardContent className="p-0 overflow-hidden">
                      <div className="grid grid-cols-[1fr,80px,70px,85px,40px] gap-2 px-4 py-2.5 bg-muted/60 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        <span>Item</span>
                        <span className="text-right">Price</span>
                        <span className="text-center">Qty</span>
                        <span className="text-right">Total</span>
                        <span></span>
                      </div>
                      {billItems.map((item, i) => (
                        <div key={i} className="grid grid-cols-[1fr,80px,70px,85px,40px] gap-2 px-4 py-2 items-center border-t text-sm">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0">
                              {item.type === "service" ? "SVC" : item.type === "injection" ? "INJ" : item.type === "custom" ? "CUS" : "MED"}
                            </Badge>
                            <span className="truncate">{item.name}</span>
                          </div>
                          <span className="text-right text-muted-foreground text-xs">{(CURRENCY_SYMBOLS[settings?.currency || "USD"] || "$")}{item.unitPrice.toFixed(2)}</span>
                          <Input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => updateItemQuantity(i, Number(e.target.value))}
                            className="h-7 text-center text-xs"
                            data-testid={`input-bill-qty-${i}`}
                          />
                          <span className="text-right font-semibold text-emerald-600 dark:text-emerald-400 text-xs">{(CURRENCY_SYMBOLS[settings?.currency || "USD"] || "$")}{item.total.toFixed(2)}</span>
                          <Button variant="ghost" size="icon" onClick={() => removeItem(i)} data-testid={`button-remove-item-${i}`}>
                            <Trash2 className="h-3.5 w-3.5 text-red-400" />
                          </Button>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-amber-500" />
                      <Label className="text-sm font-semibold">{t("billing.discount")}</Label>
                    </div>
                    <div className="flex gap-1">
                      <Input
                        type="number"
                        min={0}
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="flex-1"
                        data-testid="input-bill-discount"
                      />
                      <Button
                        type="button"
                        variant={discountType === "amount" ? "default" : "outline"}
                        size="icon"
                        onClick={() => setDiscountType("amount")}
                        data-testid="button-discount-amount"
                      >
                        <DollarSign className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant={discountType === "percentage" ? "default" : "outline"}
                        size="icon"
                        onClick={() => setDiscountType("percentage")}
                        data-testid="button-discount-percentage"
                      >
                        <Percent className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-violet-500" />
                      <Label className="text-sm font-semibold">{t("billing.paymentMethod")}</Label>
                    </div>
                    {(editingBillId != null || (!isSplitMode && paymentSplits.length === 0)) && (
                      <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                        <SelectTrigger data-testid="select-payment-method"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {PAYMENT_METHODS.map(pm => (
                            <SelectItem key={pm.value} value={pm.value}>
                              <div className="flex items-center gap-2">
                                <pm.icon className="h-3.5 w-3.5" />
                                <span>{pm.label}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <>
                        {!isSplitMode && paymentSplits.length === 0 && (
                          <div className="space-y-2 pt-2">
                            <Label className="text-sm">{t("billing.amountPaid")}</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min={0}
                              value={amountPaid}
                              onChange={(e) => setAmountPaid(e.target.value)}
                              placeholder={total.toFixed(2)}
                              className="font-mono"
                              data-testid="input-amount-paid"
                            />
                            {parseFloat(amountPaid || "0") < total && parseFloat(amountPaid || "0") > 0 && (
                              <p className="text-xs text-amber-600 dark:text-amber-400">
                                {t("billing.partialPaymentHint")}
                              </p>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setIsSplitMode(true)}
                              className="w-full"
                              data-testid="button-split-bill"
                            >
                              Split Bill
                            </Button>
                          </div>
                        )}
                        {(isSplitMode || paymentSplits.length > 0) && (
                          <div className="border rounded-md p-3 space-y-3 pt-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">Split Payment</span>
                              {isSplitMode && paymentSplits.length === 0 && (
                                <Button type="button" variant="ghost" size="sm" onClick={() => setIsSplitMode(false)}>
                                  Cancel
                                </Button>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <Select value={newSplitMethod} onValueChange={setNewSplitMethod}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {PAYMENT_METHODS.filter(p => p.value !== "split").map(pm => (
                                    <SelectItem key={pm.value} value={pm.value}>
                                      <span>{pm.label}</span>
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <Input
                                type="number"
                                step="0.01"
                                min={0}
                                placeholder="0.00"
                                value={newSplitAmount}
                                onChange={(e) => setNewSplitAmount(e.target.value)}
                                className="font-mono"
                              />
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const amt = parseFloat(newSplitAmount || "0");
                                if (amt > 0) {
                                  setPaymentSplits(prev => [...prev, { method: newSplitMethod, amount: amt }]);
                                  setNewSplitAmount("");
                                }
                              }}
                              className="w-full"
                            >
                              Add Payment
                            </Button>
                            {paymentSplits.length > 0 && (
                              <div className="space-y-2">
                                {paymentSplits.map((sp, i) => (
                                  <div key={i} className="flex items-center justify-between gap-2 p-2 bg-muted rounded text-sm">
                                    <span>{PAYMENT_METHODS.find(p => p.value === sp.method)?.label ?? sp.method}</span>
                                    <span className="font-mono">{formatDualCurrency(sp.amount, settings)}</span>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setPaymentSplits(prev => prev.filter((_, j) => j !== i))}
                                    >
                                      <X className="h-3 w-3" />
                                    </Button>
                                  </div>
                                ))}
                                <div className="flex justify-between text-sm font-medium pt-2">
                                  <span>Total Paid:</span>
                                  <span className={paymentSplits.reduce((s, sp) => s + sp.amount, 0) >= total ? "text-emerald-600" : "text-amber-600"}>
                                    {formatDualCurrency(paymentSplits.reduce((s, sp) => s + sp.amount, 0), settings)}
                                  </span>
                                </div>
                                {paymentSplits.reduce((s, sp) => s + sp.amount, 0) < total && (
                                  <p className="text-xs text-amber-600">Remaining: {formatDualCurrency(total - paymentSplits.reduce((s, sp) => s + sp.amount, 0), settings)}</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                    </>
                    {editingBillId != null && (
                      <div className="space-y-1 pt-2">
                        <div className="flex items-center gap-2">
                          <Tag className="h-4 w-4 text-emerald-500" />
                          <Label className="text-sm font-semibold">{t("common.status")}</Label>
                        </div>
                        <Select value={statusValue} onValueChange={setStatusValue}>
                          <SelectTrigger data-testid="select-bill-status"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="paid">{t("billing.paid")}</SelectItem>
                            <SelectItem value="partial">{t("billing.partial")}</SelectItem>
                            <SelectItem value="unpaid">{t("billing.pending")}</SelectItem>
                            <SelectItem value="cancelled">{t("billing.cancelled")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                </div>

                <Card className="bg-muted/30 border-border/50">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t("common.subtotal")}</span>
                      <span className="font-medium">{formatDualCurrency(subtotal, settings)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {t("billing.discount")}{discountType === "percentage" ? ` (${discountValue}%)` : ""}
                      </span>
                      <span className="text-red-500 font-medium">-{formatDualCurrency(discountAmount, settings)}</span>
                    </div>
                    <Separator />
                    {(() => {
                      const { primaryStr, secondaryStr } = getCurrencyParts(total, settings);
                      return (
                        <>
                          <div className="flex justify-between items-center pt-1">
                            <span className="text-base font-bold">{t("billing.grandTotal")}</span>
                            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{primaryStr}</span>
                          </div>
                          {secondaryStr && (
                            <div className="flex justify-between items-center">
                              <span className="text-sm text-muted-foreground">{t("billing.grandTotal")}</span>
                              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">{secondaryStr}</span>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </CardContent>
                </Card>

                {editingBillId != null ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <Button
                      onClick={() => { setBillAction("create"); handleCreateBill(); }}
                      disabled={updateBillMutation.isPending}
                      className="bg-emerald-600 hover:bg-emerald-600 text-white border-emerald-700"
                      data-testid="button-save-edit-bill"
                    >
                      <FileText className="h-4 w-4 mr-1.5" />
                      {updateBillMutation.isPending ? t("common.saving") : t("common.save")}
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <Button
                      variant="outline"
                      onClick={() => { handleSaveDraft(); }}
                      disabled={createBillMutation.isPending}
                      data-testid="button-save-draft"
                    >
                      <FileText className="h-4 w-4 mr-1.5" />
                      {createBillMutation.isPending ? t("common.loading") : "Save as Draft"}
                    </Button>
                    <Button
                      onClick={() => {
                        if (!selectedPatient || billItems.length === 0) {
                          toast({ title: "Please select a patient and add items", variant: "destructive" });
                          return;
                        }
                        setShowPreview(true);
                      }}
                      disabled={createBillMutation.isPending}
                      className="bg-blue-600 hover:bg-blue-600 text-white border-blue-700"
                      data-testid="button-print-receipt"
                    >
                      <Printer className="h-4 w-4 mr-1.5" />
                      {t("billing.printInvoice")}
                    </Button>
                    <Button
                      onClick={() => { setBillAction("payment"); handleCreateBill(); }}
                      disabled={createBillMutation.isPending}
                      className="bg-amber-600 hover:bg-amber-600 text-white border-amber-700"
                      data-testid="button-make-payment"
                    >
                      <CreditCard className="h-4 w-4 mr-1.5" />
                      {createBillMutation.isPending && billAction === "payment" ? t("common.loading") : t("billing.title")}
                    </Button>
                  </div>
                )}
              </div>
              )}
            </DialogContent>
            </Dialog>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-auto p-4 md:p-6 space-y-4">
          <div className="rounded-md bg-gradient-to-r from-blue-600 via-violet-600 to-emerald-600 p-4 md:p-5" data-testid="billing-banner">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-white/15 backdrop-blur-sm">
                <Receipt className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">{t("billing.title")}</h2>
                <p className="text-blue-100 text-xs">{t("billing.subtitle")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 rounded-md bg-white/15 backdrop-blur-sm px-3 py-1.5">
                <DollarSign className="h-3.5 w-3.5 text-emerald-300" />
                <span className="text-sm text-white font-semibold" data-testid="stat-total-revenue">{formatDualCurrency(totalRevenue, settings)}</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-md bg-white/15 backdrop-blur-sm px-3 py-1.5">
                <FileText className="h-3.5 w-3.5 text-blue-200" />
                <span className="text-sm text-white font-semibold" data-testid="stat-total-bills">{billsTotal} {t("billing.totalBills")}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── 10 Feature Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {([
            { icon: Layers,          title: "Unified patient invoice",      sub: "OT + Lab + X-Ray + USG + Consult + Pharmacy in one bill",     color: "#0ea5e9", tab: "bills" },
            { icon: FileText,        title: "Itemized billing",             sub: "Every service listed with quantity and unit price",            color: "#6366f1", tab: "bills" },
            { icon: Percent,         title: "Discount support",             sub: "Percentage or fixed amount — requires approval level",         color: "#f59e0b", tab: "bills" },
            { icon: Tag,             title: "Tax / VAT configuration",      sub: "Configurable per service category",                           color: "#10b981", tab: "bills" },
            { icon: Wallet,          title: "Multiple payment methods",     sub: "Cash, card, bKash, Nagad, Rocket, bank transfer",             color: "#8b5cf6", tab: "bills" },
            { icon: PiggyBank,       title: "Advance payment & deposit",    sub: "Collect deposit upfront, adjust in final bill",               color: "#ec4899", tab: "deposits" },
            { icon: Clock,           title: "Partial payment & installment",sub: "Track outstanding dues per patient",                         color: "#ef4444", tab: "bills" },
            { icon: Printer,         title: "A4 invoice + thermal receipt", sub: "A4 formal invoice and 80mm thermal printer receipt",          color: "#f97316", tab: "bills" },
            { icon: ArrowRightLeft,  title: "Refund management",            sub: "Refund with reason log — all records immutable",              color: "#14b8a6", tab: "refunds" },
            { icon: Shield,          title: "Insurance / NHIS billing",     sub: "Claim submission, tracking, and settlement",                  color: "#22c55e", tab: "insurance" },
          ] as const).map(({ icon: Icon, title, sub, color, tab }) => (
            <button
              key={title}
              onClick={() => setActiveBillingTab(tab)}
              className="flex items-start gap-3 rounded-xl border border-border/60 p-4 text-left hover:shadow-md transition-all hover:-translate-y-0.5 bg-card"
              style={{ borderLeftColor: color, borderLeftWidth: "3px" }}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                <Icon className="h-4 w-4" style={{ color }} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">{title}</p>
                <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{sub}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground/40" />
            </button>
          ))}
        </div>

        <Tabs value={activeBillingTab} onValueChange={setActiveBillingTab}>
          <TabsList className="h-9 w-full justify-start gap-0.5 rounded-xl overflow-x-auto">
            <TabsTrigger value="bills"     className="rounded-lg text-xs gap-1.5"><Receipt        className="h-3.5 w-3.5" /> Bills</TabsTrigger>
            <TabsTrigger value="deposits"  className="rounded-lg text-xs gap-1.5"><PiggyBank      className="h-3.5 w-3.5" /> Deposits</TabsTrigger>
            <TabsTrigger value="refunds"   className="rounded-lg text-xs gap-1.5"><ArrowRightLeft className="h-3.5 w-3.5" /> Refunds</TabsTrigger>
            <TabsTrigger value="insurance" className="rounded-lg text-xs gap-1.5"><Shield         className="h-3.5 w-3.5" /> Insurance</TabsTrigger>
          </TabsList>

          <TabsContent value="bills" className="mt-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="billing-stats">
          <Card>
            <CardContent className="p-3 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-blue-500/10">
                <Receipt className="h-5 w-5 text-blue-500 dark:text-blue-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">{t("billing.totalBills")}</p>
                <p className="text-xl font-bold text-blue-700 dark:text-blue-300 tabular-nums" data-testid="stat-total-bills-count">{billsTotal}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-violet-500/10">
                <TrendingUp className="h-5 w-5 text-violet-500 dark:text-violet-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">{t("billing.paid")}</p>
                <p className="text-xl font-bold text-violet-700 dark:text-violet-300 tabular-nums">{formatDualCurrency(totalPaid, settings)}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-emerald-500/10">
                <CheckCircle2 className="h-5 w-5 text-emerald-500 dark:text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">{t("billing.paidBills")}</p>
                <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums" data-testid="stat-paid">{paidCount}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-500/10">
                <Clock className="h-5 w-5 text-amber-500 dark:text-amber-400" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">{t("billing.pending")}</p>
                <p className="text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums" data-testid="stat-pending">{pendingCount}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Date Filter Bar */}
        <DateFilterBar datePeriod={datePeriod} setDatePeriod={setDatePeriod} customFromDate={customFromDate} setCustomFromDate={setCustomFromDate} customToDate={customToDate} setCustomToDate={setCustomToDate} monthYear={monthYear} setMonthYear={setMonthYear} dateRange={dateRange} />

        {/* Bills Table */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-sm font-semibold">{t("billing.totalBills")}</CardTitle>
              <Badge variant="secondary" className="text-[10px]">{billsTotal}</Badge>
            </div>
            <div className="w-64">
              <SearchInputWithBarcode
                placeholder={t("common.search") + " / Scan invoice or patient"}
                className="h-8 text-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onSearch={handleBarcodeSearch}
                data-testid="input-search-bills"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <DataTable columns={billColumns} data={bills} isLoading={isLoading} emptyMessage={t("common.noData")} onRowClick={(row) => setViewBill(row)} />
          </CardContent>
        </Card>
          </TabsContent>

          {/* ── Deposits Tab ── */}
          <TabsContent value="deposits" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><PiggyBank className="h-4 w-4 text-pink-500" /> Advance Payment &amp; Deposit Ledger</p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="border-pink-200 dark:border-pink-800">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-pink-700 dark:text-pink-400">Collect Deposit</p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Patient</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="Search patient…" /></div>
                    <div><Label className="text-[11px]">Deposit Amount</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="0.00" type="number" /></div>
                    <div><Label className="text-[11px]">Payment Method</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select…" /></SelectTrigger>
                        <SelectContent>
                          {["Cash", "Card", "bKash", "Nagad", "Rocket", "Bank Transfer"].map(m => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Notes</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="Purpose of deposit…" /></div>
                    <Button className="w-full h-8 text-xs bg-pink-500 hover:bg-pink-600 text-white">
                      <PiggyBank className="h-3.5 w-3.5 mr-1" /> Collect Deposit
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Deposit Ledger</p>
                  <div className="space-y-2">
                    {[
                      { patient: "James Wilson",  amount: 100, method: "Cash",          purpose: "Pre-admission deposit",    date: "Today",     status: "active",   balance: 100 },
                      { patient: "Maria Garcia",  amount: 250, method: "Card",          purpose: "OT booking deposit",       date: "Yesterday", status: "adjusted", balance: 50 },
                      { patient: "Robert Chen",   amount: 150, method: "bKash",         purpose: "Lab package advance",      date: "2 days ago",status: "active",   balance: 150 },
                      { patient: "Lisa Thompson", amount: 200, method: "Bank Transfer",  purpose: "Surgery advance",         date: "3 days ago",status: "used",     balance: 0 },
                    ].map(d => (
                      <div key={d.patient + d.date} className="flex items-center gap-3 rounded-xl border p-2.5 hover:bg-muted/20 transition-colors">
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${d.status === "active" ? "bg-pink-50 dark:bg-pink-950/30" : d.status === "adjusted" ? "bg-amber-50 dark:bg-amber-950/30" : "bg-muted"}`}>
                          <PiggyBank className={`h-4 w-4 ${d.status === "active" ? "text-pink-500" : d.status === "adjusted" ? "text-amber-500" : "text-muted-foreground"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold">{d.patient}</p>
                          <p className="text-[10px] text-muted-foreground">{d.purpose} · {d.method} · {d.date}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-bold">${d.amount}</p>
                          <p className={`text-[10px] font-medium ${d.balance > 0 ? "text-pink-600" : "text-muted-foreground"}`}>
                            Balance: ${d.balance}
                          </p>
                        </div>
                        <Badge className={`text-[9px] border shrink-0 ${d.status === "active" ? "bg-emerald-100 text-emerald-700 border-emerald-200" : d.status === "adjusted" ? "bg-amber-100 text-amber-700 border-amber-200" : "bg-muted text-muted-foreground"}`}>
                          {d.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Refunds Tab ── */}
          <TabsContent value="refunds" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><ArrowRightLeft className="h-4 w-4 text-teal-500" /> Refund Management — Immutable Audit Log</p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="border-teal-200 dark:border-teal-800">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">New Refund Request</p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Invoice No.</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="BILL-XXXX" /></div>
                    <div><Label className="text-[11px]">Refund Amount</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="0.00" type="number" /></div>
                    <div><Label className="text-[11px]">Reason</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select reason…" /></SelectTrigger>
                        <SelectContent>
                          {["Service not rendered", "Duplicate charge", "Patient discharged early", "Insurance covered", "Price error", "Other"].map(r => <SelectItem key={r} value={r} className="text-xs">{r}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Additional Notes</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="Details…" /></div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 p-2.5">
                      <p className="text-[10px] text-amber-700 dark:text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Refunds are logged permanently and cannot be edited.
                      </p>
                    </div>
                    <Button className="w-full h-8 text-xs bg-teal-500 hover:bg-teal-600 text-white">
                      <ArrowRightLeft className="h-3.5 w-3.5 mr-1" /> Process Refund
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Refund Audit Log</p>
                  <div className="space-y-2">
                    {[
                      { invoice: "BILL-003", patient: "Robert Chen",   amount: 40,  reason: "Service not rendered",  by: "Admin",  date: "Today 11:30",   method: "Cash" },
                      { invoice: "BILL-001", patient: "James Wilson",  amount: 18,  reason: "Price error",           by: "Admin",  date: "Yesterday",     method: "Cash" },
                      { invoice: "BILL-002", patient: "Maria Garcia",  amount: 12,  reason: "Duplicate charge",      by: "Cashier",date: "2 days ago",    method: "Card" },
                      { invoice: "BILL-004", patient: "Lisa Thompson", amount: 5,   reason: "Service not rendered",  by: "Admin",  date: "3 days ago",    method: "Bank Transfer" },
                    ].map(r => (
                      <div key={r.invoice + r.date} className="rounded-xl border p-3 space-y-1.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-muted-foreground">{r.invoice}</span>
                            <p className="text-xs font-semibold">{r.patient}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-teal-600">-${r.amount}</p>
                            <Badge className="text-[9px] bg-teal-100 text-teal-700 border border-teal-200">Refunded</Badge>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 text-[10px] text-muted-foreground">
                          <span>Reason: <span className="text-foreground font-medium">{r.reason}</span></span>
                          <span>Method: {r.method}</span>
                          <span>By: {r.by}</span>
                          <span>{r.date}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-amber-600">
                          <AlertTriangle className="h-3 w-3" /> Immutable record
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Insurance / NHIS Tab ── */}
          <TabsContent value="insurance" className="mt-3 space-y-3">
            <p className="text-xs font-semibold flex items-center gap-1.5"><Shield className="h-4 w-4 text-emerald-500" /> Insurance / NHIS Billing — Claim Submission &amp; Settlement</p>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="border-emerald-200 dark:border-emerald-800">
                <CardContent className="p-4 space-y-3">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">New Insurance Claim</p>
                  <div className="space-y-2">
                    <div><Label className="text-[11px]">Patient</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="Search patient…" /></div>
                    <div><Label className="text-[11px]">Insurance Provider</Label>
                      <Select><SelectTrigger className="h-8 text-xs mt-0.5"><SelectValue placeholder="Select provider…" /></SelectTrigger>
                        <SelectContent>
                          {["NHIS", "MetLife", "AIA", "Prudential", "COBA Health", "Forte Insurance", "Other"].map(p => <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div><Label className="text-[11px]">Policy / Member No.</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="Policy number…" /></div>
                    <div><Label className="text-[11px]">Claim Amount</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="0.00" type="number" /></div>
                    <div><Label className="text-[11px]">Diagnosis Code (ICD-10)</Label>
                      <input className="flex h-8 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm mt-0.5" placeholder="e.g. J06.9, K29.7" /></div>
                    <Button className="w-full h-8 text-xs bg-emerald-500 hover:bg-emerald-600 text-white">
                      <Shield className="h-3.5 w-3.5 mr-1" /> Submit Claim
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold mb-3">Claims Tracker</p>
                  <div className="space-y-2">
                    {[
                      { patient: "James Wilson",  provider: "NHIS",       claim: "CLM-001", amount: 180, covered: 144, copay: 36,  status: "Approved",  date: "Today" },
                      { patient: "Maria Garcia",  provider: "MetLife",    claim: "CLM-002", amount: 250, covered: 200, copay: 50,  status: "Pending",   date: "Yesterday" },
                      { patient: "Robert Chen",   provider: "AIA",        claim: "CLM-003", amount: 320, covered: 0,   copay: 320, status: "Rejected",  date: "2 days ago" },
                      { patient: "Lisa Thompson", provider: "Prudential", claim: "CLM-004", amount: 150, covered: 120, copay: 30,  status: "Settled",   date: "3 days ago" },
                      { patient: "Ahmed Hassan",  provider: "NHIS",       claim: "CLM-005", amount: 85,  covered: 68,  copay: 17,  status: "Submitted", date: "Today" },
                    ].map(c => (
                      <div key={c.claim} className="rounded-xl border p-3">
                        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-muted-foreground">{c.claim}</span>
                            <p className="text-xs font-semibold">{c.patient}</p>
                            <Badge variant="outline" className="text-[9px]">{c.provider}</Badge>
                          </div>
                          <Badge className={`text-[9px] border ${
                            c.status === "Approved" || c.status === "Settled" ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
                            c.status === "Pending" || c.status === "Submitted" ? "bg-amber-100 text-amber-700 border-amber-200" :
                            "bg-red-100 text-red-700 border-red-200"
                          }`}>{c.status}</Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-[10px]">
                          <div className="rounded-lg bg-muted/30 p-1.5 text-center">
                            <p className="text-muted-foreground">Claim</p>
                            <p className="font-bold">${c.amount}</p>
                          </div>
                          <div className="rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 p-1.5 text-center">
                            <p className="text-muted-foreground">Covered</p>
                            <p className="font-bold text-emerald-600">${c.covered}</p>
                          </div>
                          <div className="rounded-lg bg-amber-50/50 dark:bg-amber-950/20 p-1.5 text-center">
                            <p className="text-muted-foreground">Co-pay</p>
                            <p className="font-bold text-amber-600">${c.copay}</p>
                          </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-1.5">{c.date}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

        </Tabs>
        </div>
        {activeBillingTab === "bills" && (
        <div className="shrink-0 bg-background px-4 md:px-6 py-3">
          <TablePagination
            page={billsPage}
            pageSize={billsPageSize}
            total={billsTotal}
            onPageChange={setBillsPage}
            onPageSizeChange={(v) => { setBillsPageSize(v); setBillsPage(1); }}
            fixedAtBottom
          />
        </div>
        )}
      </div>

      {/* View Invoice Dialog */}
      <Dialog open={!!viewBill} onOpenChange={(open) => { if (!open) setViewBill(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-3xl max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>{t("billing.invoice")} - {viewBill?.billNo}</DialogTitle>
            <DialogDescription>{t("billing.subtitle")}</DialogDescription>
          </DialogHeader>
          {viewBill && (() => {
            const patient = patients.find(p => p.id === viewBill.patientId);
            const items: any[] = Array.isArray(viewBill.items) ? viewBill.items : [];
            const vSubtotal = Number(viewBill.subtotal) || 0;
            const vDiscount = Number(viewBill.discount) || 0;
            const vTotal = Number(viewBill.total) || 0;
            const vPaid = Number(viewBill.paidAmount) || 0;
            const vOwed = Math.max(0, vTotal - vPaid);
            const dateStr = viewBill.paymentDate || (viewBill.createdAt ? new Date(viewBill.createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]);
            const pSym = CURRENCY_SYMBOLS[settings?.currency || "USD"] || "$";
            const isPaid = viewBill.status === "paid";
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
                      <p className="text-sm"><span className="text-teal-600 dark:text-teal-400 font-bold uppercase text-[11px] tracking-wide">Invoice No #:</span> <span className="font-bold font-mono text-sm">{viewBill.billNo}</span></p>
                      <p className="text-sm"><span className="text-teal-600 dark:text-teal-400 font-bold uppercase text-[11px] tracking-wide">Date:</span> <span className="font-semibold">{new Date(dateStr).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span></p>
                      <p className="text-sm text-muted-foreground">Paid By: <span className="font-semibold text-foreground">{getPaymentLabel(viewBill.paymentMethod)}</span></p>
                    </div>
                    {(viewBill.billNo || "").replace(/[^A-Za-z0-9\-]/g, "") && (
                      <div className="text-right shrink-0">
                        <p className="text-teal-600 dark:text-teal-400 font-bold text-[10px] uppercase tracking-wider mb-0.5">invoice code:</p>
                        <div style={{ fontFamily: "'Libre Barcode 128', monospace", fontSize: 42, letterSpacing: 2, lineHeight: 1, color: "var(--foreground)" }}>
                          {(viewBill.billNo || "").replace(/[^A-Za-z0-9\-]/g, "")}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-8 flex-wrap">
                    <div>
                      <p className="text-base font-extrabold text-teal-600 dark:text-teal-400 mb-1.5">Patient :</p>
                      <p className="font-bold text-sm">{viewBill.patientName || patient?.name || "-"}</p>
                      {patient?.patientId && <p className="text-muted-foreground text-xs mt-0.5">ID : {patient.patientId}</p>}
                      {patient?.gender && <p className="text-muted-foreground text-xs mt-0.5">Gender: {patient.gender}{patient?.age != null ? `, Age: ${patient.age}` : ""}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-teal-600 dark:text-teal-400 mb-1.5">Referrer Name:</p>
                      <p className="font-bold text-sm">{viewBill.referenceDoctor || "-"}</p>
                    </div>
                  </div>

                  <div className="rounded-md overflow-hidden border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-teal-600 dark:bg-teal-700 text-white">
                          <th className="text-center py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-14">Item</th>
                          <th className="text-left py-3 px-3 text-[10px] uppercase tracking-widest font-bold">Description</th>
                          <th className="text-right py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-20">Price</th>
                          <th className="text-center py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-14">Qty</th>
                          <th className="text-right py-3 px-3 text-[10px] uppercase tracking-widest font-bold w-24">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item: any, i: number) => (
                          <tr key={i} className="border-b border-border/40 last:border-b-0">
                            <td className="py-3 px-3 text-center font-bold tabular-nums text-xs">{String(i + 1).padStart(2, "0")}</td>
                            <td className="py-3 px-3 text-sm">{item.name}</td>
                            <td className="py-3 px-3 text-right text-muted-foreground tabular-nums">{pSym}{Number(item.unitPrice).toFixed(2)}</td>
                            <td className="py-3 px-3 text-center tabular-nums">{item.quantity}</td>
                            <td className="py-3 px-3 text-right font-bold tabular-nums">{pSym}{Number(item.total).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {(() => {
                    const vSecSym = settings?.secondaryCurrency ? (CURRENCY_SYMBOLS[settings.secondaryCurrency] || settings.secondaryCurrency) : "";
                    const vExRate = Number(settings?.exchangeRate) || 1;
                    const vHasSec = !!(settings?.secondaryCurrency && settings.secondaryCurrency !== settings.currency && vExRate !== 1);
                    const vToSec = (v: number) => (v * vExRate).toFixed(vHasSec && vExRate > 100 ? 0 : 2);
                    return (
                      <div className="flex justify-end">
                        <div className="w-80">
                          <div className="space-y-1.5 text-sm">
                            <div className="flex justify-between gap-4 px-1 py-1">
                              <span className="font-semibold">Subtotal:</span>
                              <span className="tabular-nums font-medium">{pSym}{vSubtotal.toFixed(2)}{vHasSec ? ` / ${vSecSym}${vToSec(vSubtotal)}` : ""}</span>
                            </div>
                            {vDiscount > 0 && (
                              <div className="flex justify-between gap-4 px-1 py-1">
                                <span className="font-semibold">Discount:</span>
                                <span className="tabular-nums font-medium">-{pSym}{vDiscount.toFixed(2)}{vHasSec ? ` / ${vSecSym}${vToSec(vDiscount)}` : ""}</span>
                              </div>
                            )}
                            <div className="border-t-[3px] border-foreground pt-3 mt-3">
                              <div className="flex justify-between items-baseline gap-4 px-1 py-0.5">
                                <span className="font-extrabold text-teal-600 dark:text-teal-400 text-base">Grand Total:</span>
                                <span className="font-black text-xl tabular-nums tracking-tight">{pSym}{vTotal.toFixed(2)}</span>
                              </div>
                              {vHasSec && (
                                <div className="flex justify-between items-baseline gap-4 px-1 py-0.5">
                                  <span className="font-extrabold text-teal-600 dark:text-teal-400 text-base">Grand Total:</span>
                                  <span className="font-black text-xl tabular-nums tracking-tight">{vSecSym}{vToSec(vTotal)}</span>
                                </div>
                              )}
                            </div>
                            <div className="flex justify-between gap-4 px-1 pt-2">
                              <span className="text-muted-foreground">Amount Paid</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{pSym}{vPaid.toFixed(2)}</span>
                            </div>
                            {vOwed > 0 && (
                              <div className="flex justify-between gap-4 px-1">
                                <span className="text-muted-foreground">Balance Due</span>
                                <span className="font-bold text-red-500 tabular-nums">{pSym}{vOwed.toFixed(2)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="text-center pt-6 pb-2 space-y-1.5 border-t">
                    <p className="text-xs font-extrabold text-teal-600 dark:text-teal-400 uppercase tracking-wider leading-relaxed">Thank you for choosing {settings?.clinicName || "our clinic"}!</p>
                    {settings?.email && <p className="text-[10px] text-muted-foreground uppercase font-medium">For questions, contact {settings.email}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 px-6 pb-5">
                  <Button onClick={() => { printReceipt(viewBill, "compact"); }} variant="outline" data-testid="button-view-print-compact">
                    <Printer className="h-4 w-4 mr-1.5" /> Print (Compact)
                  </Button>
                  <Button onClick={() => { printReceipt(viewBill, "full"); }} data-testid="button-view-print-full">
                    <Printer className="h-4 w-4 mr-1.5" /> Print (Full size)
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Return medicine dialog */}
      <Dialog open={!!returnBill} onOpenChange={(open) => { if (!open) { setReturnBill(null); setReturnQuantities({}); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("billing.returnMedicineTitle")}</DialogTitle>
            <DialogDescription>{t("billing.returnMedicineDesc")}</DialogDescription>
          </DialogHeader>
          {returnBill && (() => {
            const items: any[] = Array.isArray(returnBill.items) ? returnBill.items : [];
            const medicineRows = items
              .map((item: any, index: number) => ({ item, index }))
              .filter(({ item }: { item: any }) => item?.type === "medicine" && item.medicineId != null);
            const hasAnyReturn = medicineRows.some(({ index }: { index: number }) => (returnQuantities[index] ?? 0) > 0);
            return (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {returnBill.billNo} · {patients.find(p => p.id === Number(returnBill.patientId))?.name ?? "-"}
                </p>
                <div className="space-y-3">
                  {medicineRows.map(({ item, index }: { item: any; index: number }) => {
                    const sold = typeof item.quantity === "number" ? item.quantity : Number(item.quantity) || 0;
                    const ret = Math.min(sold, Math.max(0, returnQuantities[index] ?? 0));
                    return (
                      <div key={index} className="flex items-center justify-between gap-4 rounded-lg border p-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium truncate">{item.name}</p>
                          <p className="text-xs text-muted-foreground">Sold: {sold} · {formatDualCurrency(Number(item.unitPrice || 0) * ret, settings)} refund</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Label htmlFor={`return-qty-${index}`} className="text-xs whitespace-nowrap">{t("billing.returnQty")}</Label>
                          <Input
                            id={`return-qty-${index}`}
                            type="number"
                            min={0}
                            max={sold}
                            className="w-20 h-9 text-center"
                            value={returnQuantities[index] ?? 0}
                            onChange={(e) => setReturnQuantities(prev => ({ ...prev, [index]: Math.max(0, Math.min(sold, Math.floor(Number(e.target.value) || 0))) }))}
                            data-testid={`input-return-qty-${index}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => { setReturnBill(null); setReturnQuantities({}); }}>{t("common.cancel")}</Button>
                  <Button
                    disabled={!hasAnyReturn || returnMedicineMutation.isPending}
                    onClick={() => {
                      const returns = medicineRows
                        .filter(({ index }: { index: number }) => (returnQuantities[index] ?? 0) > 0)
                        .map(({ index }: { index: number }) => ({ itemIndex: index, quantity: returnQuantities[index] ?? 0 }));
                      if (returns.length > 0) returnMedicineMutation.mutate({ billId: returnBill.id, returns });
                    }}
                    data-testid="button-process-return"
                  >
                    {returnMedicineMutation.isPending ? t("common.updating") + "..." : t("billing.processReturn")}
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteBillConfirm.open}
        onOpenChange={(open) => setDeleteBillConfirm((c) => ({ ...c, open }))}
        title={t("common.delete") || "Delete bill"}
        description="Are you sure you want to delete this bill? This cannot be undone."
        confirmLabel={t("common.delete") || "Delete"}
        cancelLabel={t("common.cancel") || "Cancel"}
        variant="destructive"
        onConfirm={() => { if (deleteBillConfirm.billId != null) deleteBillMutation.mutate(deleteBillConfirm.billId); }}
      />

    </div>
  );
}
