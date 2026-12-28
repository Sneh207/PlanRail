import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  Database,
  Layers,
  MapPin,
  Network,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrainFront,
  Wrench,
  Boxes,
  FileCheck,
  Plus,
  Edit2,
  Trash2,
  Search,
  Filter,
  Info,
  CheckSquare,
  BarChart3,
  Gauge,
  Cpu,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  api,
  apiErrorMessage,
  asRecords,
  readNumber,
  readText,
  type JsonRecord,
} from "@/lib/api";
import {
  AdminConfigUpdateRequest,
  AdminHealthResponse,
  AdminOverviewResponse,
  DatasetHealthItem,
  DataQualityCheck,
  TrainCreateRequest,
  TrainUpdateRequest,
  SectionCreateRequest,
  SectionUpdateRequest,
  StationCreateRequest,
  StationUpdateRequest,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { ErrorState, PageIntro, PlanRailShell } from "@/components/planrail";

export function AdminDashboardPage() {
  const queryClient = useQueryClient();

  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const adminOverviewQuery = useQuery({
    queryKey: ["planrail", "admin", "overview"],
    queryFn: api.adminOverview,
    refetchInterval: 15000,
  });

  const adminHealthQuery = useQuery({
    queryKey: ["planrail", "admin", "health"],
    queryFn: api.adminHealth,
    refetchInterval: 15000,
  });

  const adminConfigQuery = useQuery({
    queryKey: ["planrail", "admin", "config"],
    queryFn: api.adminConfig,
  });

  const stationsQuery = useQuery({
    queryKey: ["planrail", "stations", "admin"],
    queryFn: () => api.stations({ page_size: 100 }),
  });

  const sectionsQuery = useQuery({
    queryKey: ["planrail", "sections", "admin"],
    queryFn: () => api.sections({ page_size: 100 }),
  });

  const trainsQuery = useQuery({
    queryKey: ["planrail", "trains", "admin"],
    queryFn: () => api.trains({ page_size: 100 }),
  });

  const freightQuery = useQuery({
    queryKey: ["planrail", "freightTrains", "admin"],
    queryFn: () => api.freightTrains({ page_size: 100 }),
  });

  const assetsSummaryQuery = useQuery({
    queryKey: ["planrail", "admin", "assetsSummary"],
    queryFn: api.adminAssetsSummary,
  });

  const maintenanceHealthQuery = useQuery({
    queryKey: ["planrail", "admin", "maintenanceHealth"],
    queryFn: api.adminMaintenanceHealth,
  });

  const stations = asRecords(stationsQuery.data);
  const sections = asRecords(sectionsQuery.data);
  const trains = asRecords(trainsQuery.data);
  const freight = asRecords(freightQuery.data);
  const overviewData = adminOverviewQuery.data;
  const healthData = adminHealthQuery.data;
  const configData = adminConfigQuery.data;
  const assetsSummary = assetsSummaryQuery.data;
  const maintHealth = maintenanceHealthQuery.data;

  const [activeTab, setActiveTab] = useState<
    "config" | "stations" | "sections" | "trains" | "freight" | "assets" | "maintenance"
  >("config");

  // Config Form State
  const [maxBlockDuration, setMaxBlockDuration] = useState<number>(4.0);
  const [emergencyMultiplier, setEmergencyMultiplier] = useState<number>(1.5);
  const [criticalFreightMultiplier, setCriticalFreightMultiplier] = useState<number>(1.5);
  const [corridorSpeedLimit, setCorridorSpeedLimit] = useState<number>(160);
  const [dispatchMode, setDispatchMode] = useState<string>("AUTOMATIC_OPTIMIZATION");
  const [autoApprovalThreshold, setAutoApprovalThreshold] = useState<number>(80.0);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Search & Filters State
  const [stationSearch, setStationSearch] = useState("");
  const [sectionSearch, setSectionSearch] = useState("");
  const [trainSearch, setTrainSearch] = useState("");
  const [trainTypeFilter, setTrainTypeFilter] = useState("ALL");
  const [freightSearch, setFreightSearch] = useState("");
  const [freightPriorityFilter, setFreightPriorityFilter] = useState("ALL");

  // Add Section Modal State
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [isCreatingSection, setIsCreatingSection] = useState(false);
  const [sectionFormError, setSectionFormError] = useState<string | null>(null);
  const [sectionFormSuccess, setSectionFormSuccess] = useState<string | null>(null);
  const [sectionForm, setSectionForm] = useState<SectionCreateRequest>({
    section_id: "",
    from_station_code: "",
    to_station_code: "",
    distance_km: 10.0,
    track_configuration: "DOUBLE",
    electrification: "25kV AC",
    traffic_class: "HEAVY",
  });

  // Edit Section Modal State
  const [editSectionOpen, setEditSectionOpen] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [isUpdatingSection, setIsUpdatingSection] = useState(false);
  const [editSectionError, setEditSectionError] = useState<string | null>(null);
  const [editSectionForm, setEditSectionForm] = useState<SectionUpdateRequest>({
    distance_km: 10.0,
    track_configuration: "DOUBLE",
    electrification: "25kV AC",
    traffic_class: "HEAVY",
    from_station_code: "",
    to_station_code: "",
  });

  // Add Train Modal State
  const [addTrainOpen, setAddTrainOpen] = useState(false);
  const [isCreatingTrain, setIsCreatingTrain] = useState(false);
  const [trainFormError, setTrainFormError] = useState<string | null>(null);
  const [trainFormSuccess, setTrainFormSuccess] = useState<string | null>(null);
  const [trainForm, setTrainForm] = useState<TrainCreateRequest>({
    train_number: "",
    train_name: "",
    train_type: "EXPRESS",
    origin_code: "",
    destination_code: "",
    service_pattern: "DAILY",
  });

  // Edit Train Modal State
  const [editTrainOpen, setEditTrainOpen] = useState(false);
  const [editingTrainNumber, setEditingTrainNumber] = useState<string | null>(null);
  const [isUpdatingTrain, setIsUpdatingTrain] = useState(false);
  const [editTrainError, setEditTrainError] = useState<string | null>(null);
  const [editTrainForm, setEditTrainForm] = useState<TrainUpdateRequest>({
    train_name: "",
    train_type: "EXPRESS",
    origin_code: "",
    destination_code: "",
    service_pattern: "DAILY",
  });

  // Add Station Modal State
  const [addStationOpen, setAddStationOpen] = useState(false);
  const [isCreatingStation, setIsCreatingStation] = useState(false);
  const [stationFormError, setStationFormError] = useState<string | null>(null);
  const [stationFormSuccess, setStationFormSuccess] = useState<string | null>(null);
  const [stationForm, setStationForm] = useState<StationCreateRequest>({
    station_code: "",
    station_name: "",
    latitude: 28.5000,
    longitude: 77.3000,
    km_from_ndls: 20.0,
  });

  // Edit Station Modal State
  const [editStationOpen, setEditStationOpen] = useState(false);
  const [editingStationId, setEditingStationId] = useState<string | null>(null);
  const [isUpdatingStation, setIsUpdatingStation] = useState(false);
  const [editStationError, setEditStationError] = useState<string | null>(null);
  const [editStationForm, setEditStationForm] = useState<StationUpdateRequest>({
    station_name: "",
    latitude: 28.5000,
    longitude: 77.3000,
    km_from_ndls: 20.0,
  });

  // Deletion feedback state
  const [actionNotice, setActionNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Sync config from backend when loaded
  useEffect(() => {
    if (configData) {
      if (configData.max_block_duration_hours != null) setMaxBlockDuration(configData.max_block_duration_hours);
      if (configData.emergency_priority_multiplier != null) setEmergencyMultiplier(configData.emergency_priority_multiplier);
      if (configData.critical_freight_multiplier != null) setCriticalFreightMultiplier(configData.critical_freight_multiplier);
      if (configData.corridor_speed_limit_kmh != null) setCorridorSpeedLimit(configData.corridor_speed_limit_kmh);
      if (configData.dispatch_mode) setDispatchMode(configData.dispatch_mode);
      if (configData.auto_approval_threshold != null) setAutoApprovalThreshold(configData.auto_approval_threshold);
    }
  }, [configData]);

  // Global Refetch Action
  async function handleRefreshAll() {
    setLastRefreshed(new Date());
    await Promise.all([
      adminOverviewQuery.refetch(),
      adminHealthQuery.refetch(),
      adminConfigQuery.refetch(),
      stationsQuery.refetch(),
      sectionsQuery.refetch(),
      trainsQuery.refetch(),
      freightQuery.refetch(),
      assetsSummaryQuery.refetch(),
      maintenanceHealthQuery.refetch(),
    ]);
  }

  // Handle Save Configuration
  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      const payload: AdminConfigUpdateRequest = {
        max_block_duration_hours: Number(maxBlockDuration),
        emergency_priority_multiplier: Number(emergencyMultiplier),
        critical_freight_multiplier: Number(criticalFreightMultiplier),
        corridor_speed_limit_kmh: Number(corridorSpeedLimit),
        dispatch_mode: dispatchMode,
        auto_approval_threshold: Number(autoApprovalThreshold),
      };
      await api.updateAdminConfig(payload);
      setSaveSuccess(true);
      void queryClient.invalidateQueries({ queryKey: ["planrail", "admin", "config"] });
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      setSaveError(apiErrorMessage(err, "Failed to save configuration"));
    } finally {
      setIsSaving(false);
    }
  }

  // Handle Create Section
  async function handleCreateSection(e: React.FormEvent) {
    e.preventDefault();
    setIsCreatingSection(true);
    setSectionFormError(null);
    setSectionFormSuccess(null);
    try {
      if (!sectionForm.from_station_code || !sectionForm.to_station_code) {
        throw new Error("Both Start Station and End Station must be selected from the existing station list.");
      }
      if (sectionForm.from_station_code === sectionForm.to_station_code) {
        throw new Error("Start Station and End Station cannot be identical.");
      }
      if (Number(sectionForm.distance_km) <= 0) {
        throw new Error("Section distance must be greater than 0 km.");
      }
      const payload: SectionCreateRequest = {
        from_station_code: sectionForm.from_station_code.trim(),
        to_station_code: sectionForm.to_station_code.trim(),
        distance_km: Number(sectionForm.distance_km),
        track_configuration: sectionForm.track_configuration || "DOUBLE",
        electrification: sectionForm.electrification || "25kV AC",
        traffic_class: sectionForm.traffic_class || "HEAVY",
      };
      if (sectionForm.section_id?.trim()) {
        payload.section_id = sectionForm.section_id.trim();
      }
      const res = await api.createSection(payload);
      if (res.status === 201 || (res.data && res.data.section_id)) {
        setSectionFormSuccess(`Section ${res.data.section_id} created successfully!`);
        void queryClient.invalidateQueries({ queryKey: ["planrail", "sections"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setTimeout(() => {
          setAddSectionOpen(false);
          setSectionFormSuccess(null);
          setSectionForm({
            section_id: "",
            from_station_code: "",
            to_station_code: "",
            distance_km: 10.0,
            track_configuration: "DOUBLE",
            electrification: "25kV AC",
            traffic_class: "HEAVY",
          });
        }, 1200);
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Failed to create section";
        setSectionFormError(typeof err === "string" ? err : JSON.stringify(err));
      }
    } catch (err: any) {
      setSectionFormError(apiErrorMessage(err, err?.message || "Failed to create section"));
    } finally {
      setIsCreatingSection(false);
    }
  }

  // Handle Edit Section
  function openEditSection(sec: JsonRecord) {
    const sId = readText(sec, ["section_id"]) || "";
    setEditingSectionId(sId);
    setEditSectionForm({
      from_station_code: readText(sec, ["from_station_code"]) || "",
      to_station_code: readText(sec, ["to_station_code"]) || "",
      distance_km: readNumber(sec, ["distance_km"]) || 10.0,
      track_configuration: readText(sec, ["track_configuration"]) || "DOUBLE",
      electrification: readText(sec, ["electrification"]) || "25kV AC",
      traffic_class: readText(sec, ["traffic_class"]) || "HEAVY",
    });
    setEditSectionError(null);
    setEditSectionOpen(true);
  }

  async function handleUpdateSection(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSectionId) return;
    setIsUpdatingSection(true);
    setEditSectionError(null);
    try {
      const payload: SectionUpdateRequest = {
        distance_km: Number(editSectionForm.distance_km),
        track_configuration: editSectionForm.track_configuration,
        electrification: editSectionForm.electrification,
        traffic_class: editSectionForm.traffic_class,
        from_station_code: editSectionForm.from_station_code,
        to_station_code: editSectionForm.to_station_code,
      };
      const res = await api.updateSection(editingSectionId, payload);
      if (res.status === 200 || (res.data && res.data.section_id)) {
        void queryClient.invalidateQueries({ queryKey: ["planrail", "sections"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setEditSectionOpen(false);
        setActionNotice({ type: "success", message: `Section ${editingSectionId} updated successfully in database.` });
        setTimeout(() => setActionNotice(null), 4000);
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Failed to update section";
        setEditSectionError(typeof err === "string" ? err : JSON.stringify(err));
      }
    } catch (err: any) {
      setEditSectionError(apiErrorMessage(err, "Failed to update section"));
    } finally {
      setIsUpdatingSection(false);
    }
  }

  // Handle Delete Section
  async function handleDeleteSection(sectionId: string) {
    if (!confirm(`Are you sure you want to delete section ${sectionId}? Dependent records will be validated.`)) return;
    try {
      const res = await api.deleteSection(sectionId);
      if (res.status === 200) {
        void queryClient.invalidateQueries({ queryKey: ["planrail", "sections"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setActionNotice({ type: "success", message: `Section ${sectionId} deleted successfully.` });
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Cannot delete section";
        setActionNotice({ type: "error", message: typeof err === "string" ? err : JSON.stringify(err) });
      }
      setTimeout(() => setActionNotice(null), 5000);
    } catch (err) {
      setActionNotice({ type: "error", message: apiErrorMessage(err, `Cannot delete section ${sectionId}`) });
      setTimeout(() => setActionNotice(null), 5000);
    }
  }

  // Handle Create Train
  async function handleCreateTrain(e: React.FormEvent) {
    e.preventDefault();
    setIsCreatingTrain(true);
    setTrainFormError(null);
    setTrainFormSuccess(null);
    try {
      if (!trainForm.train_number.trim()) throw new Error("Train number is required.");
      if (!trainForm.train_name.trim()) throw new Error("Train name is required.");
      if (!trainForm.origin_code || !trainForm.destination_code) {
        throw new Error("Both Origin Station and Destination Station are required.");
      }
      if (trainForm.origin_code === trainForm.destination_code) {
        throw new Error("Origin and Destination stations cannot be identical.");
      }
      const payload: TrainCreateRequest = {
        train_number: trainForm.train_number.trim(),
        train_name: trainForm.train_name.trim(),
        train_type: trainForm.train_type || "EXPRESS",
        origin_code: trainForm.origin_code.trim(),
        destination_code: trainForm.destination_code.trim(),
        service_pattern: trainForm.service_pattern || "DAILY",
      };
      const res = await api.createTrain(payload);
      if (res.status === 201 || (res.data && res.data.train_number)) {
        setTrainFormSuccess(`Train ${res.data.train_number} created successfully!`);
        void queryClient.invalidateQueries({ queryKey: ["planrail", "trains"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setTimeout(() => {
          setAddTrainOpen(false);
          setTrainFormSuccess(null);
          setTrainForm({
            train_number: "",
            train_name: "",
            train_type: "EXPRESS",
            origin_code: "",
            destination_code: "",
            service_pattern: "DAILY",
          });
        }, 1200);
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Failed to create train";
        setTrainFormError(typeof err === "string" ? err : JSON.stringify(err));
      }
    } catch (err: any) {
      setTrainFormError(apiErrorMessage(err, err?.message || "Failed to create train"));
    } finally {
      setIsCreatingTrain(false);
    }
  }

  // Handle Edit Train
  function openEditTrain(trn: JsonRecord) {
    const tNum = readText(trn, ["train_number"]) || "";
    setEditingTrainNumber(tNum);
    setEditTrainForm({
      train_name: readText(trn, ["train_name"]) || "",
      train_type: readText(trn, ["train_type"]) || "EXPRESS",
      origin_code: readText(trn, ["origin_code"]) || "",
      destination_code: readText(trn, ["destination_code"]) || "",
      service_pattern: readText(trn, ["service_pattern"]) || "DAILY",
    });
    setEditTrainError(null);
    setEditTrainOpen(true);
  }

  async function handleUpdateTrain(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTrainNumber) return;
    setIsUpdatingTrain(true);
    setEditTrainError(null);
    try {
      const payload: TrainUpdateRequest = {
        train_name: editTrainForm.train_name,
        train_type: editTrainForm.train_type,
        origin_code: editTrainForm.origin_code,
        destination_code: editTrainForm.destination_code,
        service_pattern: editTrainForm.service_pattern,
      };
      const res = await api.updateTrain(editingTrainNumber, payload);
      if (res.status === 200 || (res.data && res.data.train_number)) {
        void queryClient.invalidateQueries({ queryKey: ["planrail", "trains"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setEditTrainOpen(false);
        setActionNotice({ type: "success", message: `Train ${editingTrainNumber} updated successfully in database.` });
        setTimeout(() => setActionNotice(null), 4000);
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Failed to update train";
        setEditTrainError(typeof err === "string" ? err : JSON.stringify(err));
      }
    } catch (err: any) {
      setEditTrainError(apiErrorMessage(err, "Failed to update train"));
    } finally {
      setIsUpdatingTrain(false);
    }
  }

  // Handle Delete Train
  async function handleDeleteTrain(trainNumber: string) {
    if (!confirm(`Are you sure you want to delete train ${trainNumber}? Active schedule stops will be validated.`)) return;
    try {
      const res = await api.deleteTrain(trainNumber);
      if (res.status === 200) {
        void queryClient.invalidateQueries({ queryKey: ["planrail", "trains"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setActionNotice({ type: "success", message: `Train ${trainNumber} deleted successfully.` });
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Cannot delete train";
        setActionNotice({ type: "error", message: typeof err === "string" ? err : JSON.stringify(err) });
      }
      setTimeout(() => setActionNotice(null), 5000);
    } catch (err) {
      setActionNotice({ type: "error", message: apiErrorMessage(err, `Cannot delete train ${trainNumber}`) });
      setTimeout(() => setActionNotice(null), 5000);
    }
  }

  // Handle Create Station
  async function handleCreateStation(e: React.FormEvent) {
    e.preventDefault();
    setIsCreatingStation(true);
    setStationFormError(null);
    setStationFormSuccess(null);
    try {
      if (!stationForm.station_code.trim()) throw new Error("Station code is required.");
      if (!stationForm.station_name.trim()) throw new Error("Station name is required.");
      const payload: StationCreateRequest = {
        station_code: stationForm.station_code.trim().toUpperCase(),
        station_name: stationForm.station_name.trim(),
        latitude: Number(stationForm.latitude),
        longitude: Number(stationForm.longitude),
        km_from_ndls: stationForm.km_from_ndls ? Number(stationForm.km_from_ndls) : 0,
      };
      const res = await api.createStation(payload);
      if (res.status === 201 || (res.data && res.data.station_code)) {
        setStationFormSuccess(`Station ${res.data.station_code} created successfully!`);
        void queryClient.invalidateQueries({ queryKey: ["planrail", "stations"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setTimeout(() => {
          setAddStationOpen(false);
          setStationFormSuccess(null);
          setStationForm({
            station_code: "",
            station_name: "",
            latitude: 28.5000,
            longitude: 77.3000,
            km_from_ndls: 20.0,
          });
        }, 1200);
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Failed to create station";
        setStationFormError(typeof err === "string" ? err : JSON.stringify(err));
      }
    } catch (err: any) {
      setStationFormError(apiErrorMessage(err, err?.message || "Failed to create station"));
    } finally {
      setIsCreatingStation(false);
    }
  }

  // Handle Edit Station
  function openEditStation(stn: JsonRecord) {
    const sId = readText(stn, ["station_id"]) || readText(stn, ["station_code"]) || "";
    setEditingStationId(sId);
    setEditStationForm({
      station_name: readText(stn, ["station_name"]) || "",
      latitude: readNumber(stn, ["latitude"]) || 28.5000,
      longitude: readNumber(stn, ["longitude"]) || 77.3000,
      km_from_ndls: readNumber(stn, ["km_from_ndls"]) || 0.0,
    });
    setEditStationError(null);
    setEditStationOpen(true);
  }

  async function handleUpdateStation(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStationId) return;
    setIsUpdatingStation(true);
    setEditStationError(null);
    try {
      const payload: StationUpdateRequest = {
        station_name: editStationForm.station_name,
        latitude: Number(editStationForm.latitude),
        longitude: Number(editStationForm.longitude),
        km_from_ndls: Number(editStationForm.km_from_ndls),
      };
      const res = await api.updateStation(editingStationId, payload);
      if (res.status === 200 || (res.data && res.data.station_code)) {
        void queryClient.invalidateQueries({ queryKey: ["planrail", "stations"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setEditStationOpen(false);
        setActionNotice({ type: "success", message: `Station ${editingStationId} updated successfully in database.` });
        setTimeout(() => setActionNotice(null), 4000);
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Failed to update station";
        setEditStationError(typeof err === "string" ? err : JSON.stringify(err));
      }
    } catch (err: any) {
      setEditStationError(apiErrorMessage(err, "Failed to update station"));
    } finally {
      setIsUpdatingStation(false);
    }
  }

  // Handle Delete Station
  async function handleDeleteStation(stationId: string) {
    if (!confirm(`Are you sure you want to delete station ${stationId}? Sections and schedules referencing this station will be checked.`)) return;
    try {
      const res = await api.deleteStation(stationId);
      if (res.status === 200) {
        void queryClient.invalidateQueries({ queryKey: ["planrail", "stations"] });
        void queryClient.invalidateQueries({ queryKey: ["planrail", "admin"] });
        setActionNotice({ type: "success", message: `Station ${stationId} deleted successfully.` });
      } else {
        const err = (res.data as any)?.detail || (res.data as any)?.message || "Cannot delete station";
        setActionNotice({ type: "error", message: typeof err === "string" ? err : JSON.stringify(err) });
      }
      setTimeout(() => setActionNotice(null), 5000);
    } catch (err) {
      setActionNotice({ type: "error", message: apiErrorMessage(err, `Cannot delete station ${stationId}`) });
      setTimeout(() => setActionNotice(null), 5000);
    }
  }

  // Filtered Lists
  const filteredStations = useMemo(() => {
    return stations.filter((s) => {
      const code = (readText(s, ["station_code"]) || "").toLowerCase();
      const name = (readText(s, ["station_name"]) || "").toLowerCase();
      const q = stationSearch.toLowerCase();
      return code.includes(q) || name.includes(q);
    });
  }, [stations, stationSearch]);

  const filteredSections = useMemo(() => {
    return sections.filter((s) => {
      const sId = (readText(s, ["section_id"]) || "").toLowerCase();
      const from = (readText(s, ["from_station_code"]) || "").toLowerCase();
      const to = (readText(s, ["to_station_code"]) || "").toLowerCase();
      const fromName = (readText(s, ["from_station_name"]) || "").toLowerCase();
      const toName = (readText(s, ["to_station_name"]) || "").toLowerCase();
      const q = sectionSearch.toLowerCase();
      return sId.includes(q) || from.includes(q) || to.includes(q) || fromName.includes(q) || toName.includes(q);
    });
  }, [sections, sectionSearch]);

  const filteredTrains = useMemo(() => {
    return trains.filter((t) => {
      const num = (readText(t, ["train_number"]) || "").toLowerCase();
      const name = (readText(t, ["train_name"]) || "").toLowerCase();
      const type = readText(t, ["train_type"]) || "";
      const q = trainSearch.toLowerCase();
      const matchesSearch = num.includes(q) || name.includes(q);
      const matchesType = trainTypeFilter === "ALL" || type === trainTypeFilter;
      return matchesSearch && matchesType;
    });
  }, [trains, trainSearch, trainTypeFilter]);

  const filteredFreight = useMemo(() => {
    return freight.filter((f) => {
      const id = (readText(f, ["freight_train_id"]) || "").toLowerCase();
      const comm = (readText(f, ["commodity"]) || "").toLowerCase();
      const prio = readText(f, ["traffic_priority"]) || "";
      const q = freightSearch.toLowerCase();
      const matchesSearch = id.includes(q) || comm.includes(q);
      const matchesPrio = freightPriorityFilter === "ALL" || prio === freightPriorityFilter;
      return matchesSearch && matchesPrio;
    });
  }, [freight, freightSearch, freightPriorityFilter]);

  const kpis = overviewData?.kpis;

  // 9 Mandatory Live KPI Cards calculated dynamically from backend/database records
  const mandatoryKpis = [
    { label: "Stations", value: kpis?.stations ?? null, icon: MapPin, tone: "blue", sublabel: "Junctions & Terminals" },
    { label: "Sections", value: kpis?.sections ?? null, icon: Network, tone: "blue", sublabel: "Double-Track Blocks" },
    { label: "Assets", value: kpis?.assets ?? null, icon: Layers, tone: "ink", sublabel: "Track, OHE, Signals" },
    { label: "Maintenance Requests", value: kpis?.maintenance_requests ?? null, icon: Wrench, tone: "amber", sublabel: "Backlog & Defects" },
    { label: "Passenger / Service Trains", value: kpis?.passenger_trains ?? null, icon: TrainFront, tone: "ink", sublabel: "Timetable Services" },
    { label: "Freight Movements", value: kpis?.freight_movements ?? null, icon: Boxes, tone: "amber", sublabel: "Planning Paths" },
    { label: "Maintenance Windows", value: kpis?.maintenance_windows ?? null, icon: Activity, tone: "green", sublabel: "Possession Windows" },
    { label: "Traffic Windows", value: kpis?.traffic_windows ?? null, icon: Clock3, tone: "blue", sublabel: "Corridor Headways" },
    { label: "Blocks", value: kpis?.blocks ?? null, icon: ShieldCheck, tone: "green", sublabel: "Optimizer Blocks" },
  ];

  // 6 Mandatory Live System Health Subsystems
  const systemHealthItems = [
    {
      id: "backend",
      name: "Backend / API",
      icon: Server,
      status: healthData?.backend?.healthy ? "HEALTHY" : (healthData?.backend?.status ?? "CHECKING"),
      statusLabel: healthData?.backend?.healthy ? "Healthy" : "Error",
      message: healthData?.backend?.message ?? (adminHealthQuery.isPending ? "Connecting to backend ASGI..." : "Backend API unreachable"),
      healthy: healthData?.backend?.healthy ?? false,
      detail: `${healthData?.backend?.framework ?? "FastAPI"} • v${healthData?.backend?.version ?? "2.0"}`,
    },
    {
      id: "database",
      name: "Database / Supabase",
      icon: Database,
      status: healthData?.database?.healthy ? "CONNECTED" : (healthData?.database?.status ?? "CHECKING"),
      statusLabel: healthData?.database?.healthy ? "Connected" : "Error",
      message: healthData?.database?.message ?? (adminHealthQuery.isPending ? "Executing live SQL query..." : "Database connection failed"),
      healthy: healthData?.database?.healthy ?? false,
      detail: `${(healthData?.database?.dialect || "SQL").toUpperCase()} Live Connection`,
    },
    {
      id: "xgboost",
      name: "XGBoost",
      icon: Activity,
      status: healthData?.xgboost?.healthy ? "LOADED" : (healthData?.xgboost?.status ?? "CHECKING"),
      statusLabel: healthData?.xgboost?.healthy ? "Loaded" : "Error",
      message: healthData?.xgboost?.message ?? (adminHealthQuery.isPending ? "Verifying XGBoost artifact..." : "XGBoost model could not be loaded"),
      healthy: healthData?.xgboost?.healthy ?? false,
      detail: `${healthData?.xgboost?.feature_count ?? 11} Features • Thr: ${(healthData?.xgboost?.decision_threshold ?? 0.5684).toFixed(4)}`,
    },
    {
      id: "shap",
      name: "SHAP",
      icon: Sparkles,
      status: healthData?.shap?.healthy ? "AVAILABLE" : (healthData?.shap?.status ?? "CHECKING"),
      statusLabel: healthData?.shap?.healthy ? "Available" : "Error",
      message: healthData?.shap?.message ?? (adminHealthQuery.isPending ? "Verifying SHAP TreeExplainer..." : "SHAP explainability engine unavailable"),
      healthy: healthData?.shap?.healthy ?? false,
      detail: "TreeExplainer Feature Attributions",
    },
    {
      id: "cp_sat",
      name: "CP-SAT",
      icon: ShieldCheck,
      status: healthData?.cp_sat?.healthy ? "AVAILABLE" : (healthData?.cp_sat?.status ?? "CHECKING"),
      statusLabel: healthData?.cp_sat?.healthy ? "Available" : "Error",
      message: healthData?.cp_sat?.message ?? (adminHealthQuery.isPending ? "Initializing OR-Tools CP-SAT..." : "OR-Tools solver unavailable"),
      healthy: healthData?.cp_sat?.healthy ?? false,
      detail: "Google OR-Tools Constraint Solver",
    },
    {
      id: "what_if",
      name: "What-If Engine",
      icon: Sliders,
      status: healthData?.what_if?.healthy ? "AVAILABLE" : (healthData?.what_if?.status ?? "CHECKING"),
      statusLabel: healthData?.what_if?.healthy ? "Available" : "Error",
      message: healthData?.what_if?.message ?? (adminHealthQuery.isPending ? "Verifying scenario evaluator..." : "Simulation engine unavailable"),
      healthy: healthData?.what_if?.healthy ?? false,
      detail: `${healthData?.what_if?.supported_scenarios?.length ?? 3} Supported Scenario Presets`,
    },
  ];

  const isRefreshing = adminOverviewQuery.isFetching || adminHealthQuery.isFetching;

  return (
    <PlanRailShell>
      <div className="space-y-5">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <PageIntro
            eyebrow="SYSTEM &amp; DATA HEALTH GOVERNANCE — DELHI–AGRA"
            title="Admin Overview &amp; System Health"
            description="Authoritative database inventory, live decision-support services health, dataset telemetry, infrastructure registry and corridor parameters."
          />
          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshAll}
              disabled={isRefreshing}
              className="border-rail-ink/15 bg-rail-panel text-xs font-mono font-semibold text-rail-ink gap-1.5 shadow-sm"
            >
              <RefreshCw className={cn("size-3.5", isRefreshing && "animate-spin")} />
              <span>{isRefreshing ? "Refetching…" : "Refresh Telemetry"}</span>
            </Button>
            <div className="flex items-center gap-1.5 rounded-md border border-rail-green/30 bg-rail-green/10 px-2.5 py-1 text-[11px] font-mono text-rail-green">
              <span className="size-2 rounded-full bg-rail-green animate-pulse" />
              <span>
                {healthData?.database?.healthy
                  ? `${(healthData.database.dialect || "SQL").toUpperCase()} CONNECTED`
                  : overviewData?.database_connected
                  ? `${overviewData.database_dialect.toUpperCase()} CONNECTED`
                  : "DB CONNECTED"}
              </span>
            </div>
          </div>
        </div>

        {/* Global Action Notice */}
        {actionNotice && (
          <div
            className={cn(
              "flex items-center gap-2 rounded-md p-3 text-xs font-semibold shadow-sm border transition-all",
              actionNotice.type === "success"
                ? "border-rail-green/30 bg-rail-green/10 text-rail-green"
                : "border-rail-red/30 bg-rail-red/10 text-rail-red"
            )}
          >
            {actionNotice.type === "success" ? <Check className="size-4 shrink-0" /> : <AlertTriangle className="size-4 shrink-0" />}
            <span>{actionNotice.message}</span>
          </div>
        )}

        {/* Error State if Admin Health or Overview API Fails */}
        {(adminOverviewQuery.error || adminHealthQuery.error) && (
          <ErrorState
            message={apiErrorMessage(
              adminOverviewQuery.error || adminHealthQuery.error,
              "Failed to load live admin data and system health telemetry from backend."
            )}
            onRetry={handleRefreshAll}
          />
        )}

        {/* 1. MANDATORY LIVE KPI CARDS */}
        <section>
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-[0.12em] text-rail-ink/45">
            <span>LIVE CORRIDOR DATASET INVENTORY (BACKEND DATABASE SOURCE OF TRUTH)</span>
            <span>LAST UPDATED: {lastRefreshed.toLocaleTimeString()}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-9">
            {mandatoryKpis.map((kpi) => (
              <div
                key={kpi.label}
                className="relative rounded-[10px] bg-rail-panel p-3.5 shadow-rail ring-1 ring-rail-ink/8 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <span
                  className={cn(
                    "absolute bottom-3 left-0 top-3 w-[3px] rounded-full",
                    kpi.tone === "green" && "bg-rail-green",
                    kpi.tone === "blue" && "bg-rail-blue",
                    kpi.tone === "amber" && "bg-rail-amber",
                    kpi.tone === "red" && "bg-rail-red",
                    kpi.tone === "ink" && "bg-rail-ink/35",
                  )}
                />
                <div className="flex items-start justify-between gap-1">
                  <div className="font-mono text-[9px] font-semibold tracking-[0.1em] text-rail-ink/50 truncate">
                    {kpi.label}
                  </div>
                  <kpi.icon className="size-3.5 shrink-0 text-rail-ink/30" />
                </div>
                <div className="mt-1.5 text-2xl font-extrabold tracking-tight text-rail-ink">
                  {adminOverviewQuery.isPending ? (
                    <Skeleton className="h-7 w-16 bg-rail-ink/10" />
                  ) : kpi.value !== null ? (
                    kpi.value.toLocaleString()
                  ) : (
                    "—"
                  )}
                </div>
                <div className="mt-1 font-mono text-[9px] tracking-[0.06em] text-rail-ink/45 truncate">
                  {kpi.sublabel}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. MANDATORY SYSTEM HEALTH & DECISION-SUPPORT SERVICES (6 Subsystems) */}
        <section className="rounded-[14px] bg-rail-panel p-5 shadow-rail ring-1 ring-rail-ink/8">
          <div className="flex items-center justify-between border-b border-rail-ink/8 pb-3">
            <div className="flex items-center gap-2">
              <Server className="size-4 text-rail-blue" />
              <div>
                <span className="text-sm font-semibold">System Health &amp; Decision-Support Services</span>
                <p className="text-[11px] text-rail-ink/55">
                  Live operational availability of core API, persistence layer, ML inference, and constraint optimization engines.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {healthData?.status === "HEALTHY" ? (
                <Badge variant="outline" className="border-rail-green/30 bg-rail-green/10 font-mono text-[10px] text-rail-green gap-1">
                  <Check className="size-3" /> ALL 6 SERVICES OPERATIONAL
                </Badge>
              ) : healthData?.status === "DEGRADED" ? (
                <Badge variant="outline" className="border-rail-amber/30 bg-rail-amber/10 font-mono text-[10px] text-rail-amber gap-1">
                  <AlertTriangle className="size-3" /> DEGRADED SERVICE STATE
                </Badge>
              ) : (
                <Badge variant="outline" className="border-rail-red/30 bg-rail-red/10 font-mono text-[10px] text-rail-red gap-1">
                  <AlertTriangle className="size-3" /> SERVICE ERROR
                </Badge>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {systemHealthItems.map((svc) => (
              <div
                key={svc.id}
                className={cn(
                  "relative rounded-[10px] border p-3.5 space-y-2 transition-all hover:shadow-sm",
                  svc.healthy
                    ? "border-rail-ink/10 bg-rail-paper hover:border-rail-green/40"
                    : "border-rail-red/30 bg-rail-red/5 hover:border-rail-red/60"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <svc.icon className={cn("size-3.5 shrink-0", svc.healthy ? "text-rail-blue" : "text-rail-red")} />
                    <span className="font-mono text-[11px] font-bold text-rail-ink truncate">
                      {svc.name}
                    </span>
                  </div>
                  {adminHealthQuery.isPending ? (
                    <Skeleton className="h-4 w-12 bg-rail-ink/10" />
                  ) : svc.healthy ? (
                    <Badge variant="outline" className="border-rail-green/30 bg-rail-green/10 font-mono text-[9px] text-rail-green gap-0.5 px-1.5 py-0.5 shrink-0">
                      <Check className="size-2.5" /> {svc.statusLabel}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-rail-red/30 bg-rail-red/10 font-mono text-[9px] text-rail-red gap-0.5 px-1.5 py-0.5 shrink-0">
                      <AlertTriangle className="size-2.5" /> {svc.statusLabel}
                    </Badge>
                  )}
                </div>

                <div className="font-mono text-[10px] text-rail-ink/50 truncate">
                  {svc.detail}
                </div>

                <div className="text-[11px] text-rail-ink/75 line-clamp-2 leading-relaxed font-sans">
                  {svc.message}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. DATA HEALTH SECTION (9 Mandatory Datasets) */}
        <section className="rounded-[14px] bg-rail-panel p-5 shadow-rail ring-1 ring-rail-ink/8">
          <div className="flex items-center justify-between border-b border-rail-ink/8 pb-3">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-rail-blue" />
              <div>
                <span className="text-sm font-semibold">Corridor Data Health &amp; Table Inventory</span>
                <p className="text-[11px] text-rail-ink/55">
                  Authoritative dataset availability and telemetry across all 9 corridor operational data tables.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-rail-ink/50">
              <span className="rounded bg-rail-paper px-2 py-1 border border-rail-ink/10">
                {overviewData?.data_health?.length ?? 9} AUTHORITATIVE DATASETS
              </span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-rail-ink/[0.03] font-mono text-[10px] tracking-[0.1em] text-rail-ink/45">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">DATASET NAME</th>
                  <th className="px-3.5 py-2.5 font-medium">TABLE / MODEL</th>
                  <th className="px-3.5 py-2.5 font-medium">RECORD COUNT</th>
                  <th className="px-3.5 py-2.5 font-medium">DATA HEALTH</th>
                  <th className="px-3.5 py-2.5 font-medium">PROVENANCE / LABEL</th>
                  <th className="px-3.5 py-2.5 font-medium">DESCRIPTION &amp; SCOPE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rail-ink/8">
                {adminOverviewQuery.isPending ? (
                  Array.from({ length: 9 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={6} className="px-3.5 py-3">
                        <Skeleton className="h-6 w-full bg-rail-ink/8" />
                      </td>
                    </tr>
                  ))
                ) : overviewData?.data_health && overviewData.data_health.length > 0 ? (
                  overviewData.data_health.map((item) => (
                    <tr key={item.dataset_name} className="hover:bg-rail-blue/[0.02] transition-colors">
                      <td className="px-3.5 py-3 font-semibold text-rail-ink/90 flex items-center gap-1.5">
                        <span className="size-1.5 rounded-full bg-rail-blue shrink-0" />
                        {item.dataset_name}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-[11px] text-rail-ink/65">
                        {item.table_name}
                      </td>
                      <td className="px-3.5 py-3 font-mono font-bold text-rail-ink">
                        {item.count.toLocaleString()}
                      </td>
                      <td className="px-3.5 py-3">
                        {item.status === "AVAILABLE" ? (
                          <Badge variant="outline" className="border-rail-green/30 bg-rail-green/10 font-mono text-[9px] text-rail-green gap-1">
                            <CheckCircle2 className="size-2.5" /> AVAILABLE
                          </Badge>
                        ) : item.status === "EMPTY" ? (
                          <Badge variant="outline" className="border-rail-amber/30 bg-rail-amber/10 font-mono text-[9px] text-rail-amber gap-1">
                            <AlertTriangle className="size-2.5" /> EMPTY
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-rail-red/30 bg-rail-red/10 font-mono text-[9px] text-rail-red gap-1">
                            <AlertTriangle className="size-2.5" /> ERROR
                          </Badge>
                        )}
                      </td>
                      <td className="px-3.5 py-3">
                        {item.provenance === "SIMULATED_BY_PLANRAIL" ? (
                          <Badge variant="outline" className="border-rail-amber/30 bg-rail-amber/10 font-mono text-[9px] font-bold text-rail-amber">
                            SIMULATED_BY_PLANRAIL
                          </Badge>
                        ) : item.provenance === "CP_SAT_OPTIMIZER" ? (
                          <Badge variant="outline" className="border-rail-blue/30 bg-rail-blue/10 font-mono text-[9px] text-rail-blue">
                            CP_SAT_OPTIMIZER
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-rail-ink/20 font-mono text-[9px] text-rail-ink/65">
                            {item.provenance}
                          </Badge>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-[11px] text-rail-ink/70">
                        {item.description}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-3.5 py-4 text-center text-rail-ink/50">
                      No data health records received from backend.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. BASIC RELATIONSHIP & DATA QUALITY CHECKS */}
        <section className="rounded-[14px] bg-rail-panel p-5 shadow-rail ring-1 ring-rail-ink/8">
          <div className="flex items-center justify-between border-b border-rail-ink/8 pb-3">
            <div className="flex items-center gap-2">
              <FileCheck className="size-4 text-rail-green" />
              <div>
                <span className="text-sm font-semibold">Relational Integrity &amp; Data Quality Checks</span>
                <p className="text-[11px] text-rail-ink/55">
                  Automated live consistency verification across topology, section-asset linkages, maintenance tasks, and solver blocks.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-rail-ink/50">
              <span className="size-2 rounded-full bg-rail-green animate-pulse" />
              <span>LIVE INTEGRITY CHECKS ({overviewData?.quality_checks?.length ?? 0} CHECKS)</span>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {adminOverviewQuery.isPending ? (
              Array.from({ length: 7 }).map((_, idx) => (
                <div key={idx} className="rounded-lg border border-rail-ink/8 bg-rail-paper p-3.5 space-y-2">
                  <Skeleton className="h-4 w-32 bg-rail-ink/8" />
                  <Skeleton className="h-8 w-full bg-rail-ink/8" />
                </div>
              ))
            ) : overviewData?.quality_checks && overviewData.quality_checks.length > 0 ? (
              overviewData.quality_checks.map((qc) => (
                <div
                  key={qc.check_id}
                  className="rounded-lg border border-rail-ink/8 bg-rail-paper p-3.5 space-y-2 transition-colors hover:border-rail-ink/15"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] font-semibold text-rail-ink/45 tracking-[0.08em] uppercase">
                      {qc.category}
                    </span>
                    {qc.status === "PASSED" ? (
                      <Badge variant="outline" className="border-rail-green/30 bg-rail-green/10 font-mono text-[9px] text-rail-green gap-1">
                        <Check className="size-2.5" /> PASSED
                      </Badge>
                    ) : qc.status === "WARNING" ? (
                      <Badge variant="outline" className="border-rail-amber/30 bg-rail-amber/10 font-mono text-[9px] text-rail-amber gap-1">
                        <AlertTriangle className="size-2.5" /> WARNING
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-rail-red/30 bg-rail-red/10 font-mono text-[9px] text-rail-red gap-1">
                        <AlertTriangle className="size-2.5" /> FAILED
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs font-bold text-rail-ink/90">
                    {qc.name}
                  </div>
                  <p className="text-[11px] text-rail-ink/70 leading-relaxed font-sans">
                    {qc.message}
                  </p>
                </div>
              ))
            ) : (
              <div className="col-span-4 text-center py-4 text-xs text-rail-ink/50">
                No data quality checks returned from backend.
              </div>
            )}
          </div>
        </section>

        {/* 5. CORRIDOR GOVERNANCE & MANAGEMENT TABS */}
        <section className="rounded-[14px] bg-rail-panel shadow-rail ring-1 ring-rail-ink/8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rail-ink/8 px-5 py-4">
            <div className="flex items-center gap-2">
              <Network className="size-4 text-rail-blue" />
              <span className="text-sm font-semibold">Corridor Governance &amp; Management Registry</span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-rail-paper p-1 border border-rail-ink/10 flex-wrap">
              <button
                onClick={() => setActiveTab("config")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  activeTab === "config" ? "bg-rail-panel shadow-sm text-rail-ink ring-1 ring-rail-ink/5" : "text-rail-ink/60 hover:text-rail-ink"
                )}
              >
                <Sliders className="size-3.5 inline mr-1 text-rail-blue" />
                Parameters
              </button>
              <button
                onClick={() => setActiveTab("stations")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  activeTab === "stations" ? "bg-rail-panel shadow-sm text-rail-ink ring-1 ring-rail-ink/5" : "text-rail-ink/60 hover:text-rail-ink"
                )}
              >
                Stations ({stations.length})
              </button>
              <button
                onClick={() => setActiveTab("sections")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  activeTab === "sections" ? "bg-rail-panel shadow-sm text-rail-ink ring-1 ring-rail-ink/5" : "text-rail-ink/60 hover:text-rail-ink"
                )}
              >
                Sections ({sections.length})
              </button>
              <button
                onClick={() => setActiveTab("trains")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  activeTab === "trains" ? "bg-rail-panel shadow-sm text-rail-ink ring-1 ring-rail-ink/5" : "text-rail-ink/60 hover:text-rail-ink"
                )}
              >
                Trains ({trains.length})
              </button>
              <button
                onClick={() => setActiveTab("freight")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  activeTab === "freight" ? "bg-rail-panel shadow-sm text-rail-ink ring-1 ring-rail-ink/5" : "text-rail-ink/60 hover:text-rail-ink"
                )}
              >
                Freight ({freight.length})
              </button>
              <button
                onClick={() => setActiveTab("assets")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  activeTab === "assets" ? "bg-rail-panel shadow-sm text-rail-ink ring-1 ring-rail-ink/5" : "text-rail-ink/60 hover:text-rail-ink"
                )}
              >
                <Layers className="size-3.5 inline mr-1 text-rail-blue" />
                Assets ({assetsSummary?.total_assets ?? 85})
              </button>
              <button
                onClick={() => setActiveTab("maintenance")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  activeTab === "maintenance" ? "bg-rail-panel shadow-sm text-rail-ink ring-1 ring-rail-ink/5" : "text-rail-ink/60 hover:text-rail-ink"
                )}
              >
                <Wrench className="size-3.5 inline mr-1 text-rail-amber" />
                Maintenance Health
              </button>
            </div>
          </div>

          <div className="p-5">
            {/* TAB 1: OPERATIONAL PARAMETERS CONFIGURATION */}
            {activeTab === "config" && (
              <div className="space-y-6 max-w-4xl">
                <form onSubmit={handleSaveConfig} className="space-y-5">
                  <div className="border-b border-rail-ink/8 pb-3 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-rail-ink">Corridor Operational &amp; Solver Governance</h3>
                      <p className="text-xs text-rail-ink/60 mt-0.5">
                        Configure corridor physical speed envelopes, possession limits, and CP-SAT multi-department optimization weights. Changes persist to the authoritative database.
                      </p>
                    </div>
                    {configData?.updated_at && (
                      <span className="font-mono text-[10px] text-rail-ink/45">
                        LAST PERSISTED: {new Date(configData.updated_at).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {saveSuccess && (
                    <div className="flex items-center gap-2 rounded-md border border-rail-green/30 bg-rail-green/10 p-3 text-xs font-semibold text-rail-green">
                      <Check className="size-4 shrink-0" />
                      <span>Configuration successfully persisted to backend database.</span>
                    </div>
                  )}

                  {saveError && (
                    <div className="flex items-center gap-2 rounded-md border border-rail-red/30 bg-rail-red/10 p-3 text-xs font-semibold text-rail-red">
                      <AlertTriangle className="size-4 shrink-0" />
                      <span>{saveError}</span>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="font-mono text-[10px] font-semibold text-rail-ink/50">
                        CORRIDOR SPEED LIMIT (KM/H)
                      </label>
                      <Input
                        type="number"
                        step="5"
                        min="30"
                        max="250"
                        value={corridorSpeedLimit}
                        onChange={(e) => setCorridorSpeedLimit(Number(e.target.value))}
                        className="bg-rail-paper font-mono text-xs"
                        required
                      />
                      <p className="text-[11px] text-rail-ink/50">Main line max permissible speed envelope between Delhi and Agra (30 – 250 km/h).</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-mono text-[10px] font-semibold text-rail-ink/50">
                        MAXIMUM BLOCK DURATION (HOURS)
                      </label>
                      <Input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="12.0"
                        value={maxBlockDuration}
                        onChange={(e) => setMaxBlockDuration(Number(e.target.value))}
                        className="bg-rail-paper font-mono text-xs"
                        required
                      />
                      <p className="text-[11px] text-rail-ink/50">Maximum window possession allowed in one block allocation (0.5 – 12.0 hours).</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-mono text-[10px] font-semibold text-rail-ink/50">
                        EMERGENCY PRIORITY MULTIPLIER (X)
                      </label>
                      <Input
                        type="number"
                        step="0.1"
                        min="1.0"
                        max="5.0"
                        value={emergencyMultiplier}
                        onChange={(e) => setEmergencyMultiplier(Number(e.target.value))}
                        className="bg-rail-paper font-mono text-xs"
                        required
                      />
                      <p className="text-[11px] text-rail-ink/50">Penalty weight multiplier in CP-SAT solver for emergency defects (1.0x – 5.0x).</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-mono text-[10px] font-semibold text-rail-ink/50">
                        CRITICAL FREIGHT MULTIPLIER (X)
                      </label>
                      <Input
                        type="number"
                        step="0.1"
                        min="1.0"
                        max="5.0"
                        value={criticalFreightMultiplier}
                        onChange={(e) => setCriticalFreightMultiplier(Number(e.target.value))}
                        className="bg-rail-paper font-mono text-xs"
                        required
                      />
                      <p className="text-[11px] text-rail-ink/50">Penalty cost multiplier for delaying high-priority freight paths (1.0x – 5.0x).</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-mono text-[10px] font-semibold text-rail-ink/50">
                        DISPATCH MODE
                      </label>
                      <Select value={dispatchMode} onValueChange={setDispatchMode}>
                        <SelectTrigger className="bg-rail-paper text-xs font-mono">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AUTOMATIC_OPTIMIZATION">AUTOMATIC_OPTIMIZATION (Default Automated CP-SAT Solver)</SelectItem>
                          <SelectItem value="HYBRID_ASSIST">HYBRID_ASSIST (Controller Recommendation &amp; Approval)</SelectItem>
                          <SelectItem value="MANUAL_DISPATCH">MANUAL_DISPATCH (Manual Possessions &amp; Override)</SelectItem>
                          <SelectItem value="BALANCED">BALANCED (Passenger + Freight + Maintenance)</SelectItem>
                          <SelectItem value="FREIGHT_HEAVY">FREIGHT_HEAVY (Prioritize Industrial Throughput)</SelectItem>
                          <SelectItem value="MAINTENANCE_PRIORITY">MAINTENANCE_PRIORITY (Aggressive Possession Windows)</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-rail-ink/50">Operational dispatch and solver decision mode for the Delhi–Agra corridor.</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-mono text-[10px] font-semibold text-rail-ink/50">
                        AUTO APPROVAL THRESHOLD (%)
                      </label>
                      <Input
                        type="number"
                        step="1"
                        min="0"
                        max="100"
                        value={autoApprovalThreshold}
                        onChange={(e) => setAutoApprovalThreshold(Number(e.target.value))}
                        className="bg-rail-paper font-mono text-xs"
                        required
                      />
                      <p className="text-[11px] text-rail-ink/50">Optimization score threshold required for automated proposal acceptance (0 – 100%).</p>
                    </div>
                  </div>

                  <div className="border-t border-rail-ink/8 pt-4 flex items-center justify-between">
                    <span className="font-mono text-[10px] text-rail-ink/45">AUTHORITATIVE CONFIGURATION · POST /api/v1/admin/config</span>
                    <Button
                      type="submit"
                      disabled={isSaving}
                      className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5 shadow-sm"
                    >
                      <Save className="size-3.5" />
                      <span>{isSaving ? "Persisting to Database…" : "Save Configuration"}</span>
                    </Button>
                  </div>
                </form>

                {/* Configuration Consumption Disclosure */}
                <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Info className="size-4 text-rail-blue" />
                    <span className="text-xs font-bold text-rail-ink uppercase tracking-wider">
                      Backend Configuration Consumption Audit
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 text-xs">
                    <div className="rounded border border-rail-ink/8 bg-rail-panel p-2.5 space-y-1">
                      <div className="font-mono font-bold text-rail-ink">Max Block Duration (4.0 hrs)</div>
                      <div className="text-[11px] text-rail-ink/65">
                        Storage: <span className="font-mono">admin_configuration.max_block_duration_hours</span>
                      </div>
                      <Badge variant="outline" className="font-mono text-[9px] border-rail-blue/30 bg-rail-blue/10 text-rail-blue">
                        CONSUMED BY: OptimizationService.generate_optimization
                      </Badge>
                    </div>

                    <div className="rounded border border-rail-ink/8 bg-rail-panel p-2.5 space-y-1">
                      <div className="font-mono font-bold text-rail-ink">Emergency Multiplier (1.5x)</div>
                      <div className="text-[11px] text-rail-ink/65">
                        Storage: <span className="font-mono">admin_configuration.emergency_priority_multiplier</span>
                      </div>
                      <Badge variant="outline" className="font-mono text-[9px] border-rail-blue/30 bg-rail-blue/10 text-rail-blue">
                        CONSUMED BY: Priority &amp; Risk Objective Evaluator
                      </Badge>
                    </div>

                    <div className="rounded border border-rail-ink/8 bg-rail-panel p-2.5 space-y-1">
                      <div className="font-mono font-bold text-rail-ink">Corridor Speed Limit (160 km/h)</div>
                      <div className="text-[11px] text-rail-ink/65">
                        Storage: <span className="font-mono">admin_configuration.corridor_speed_limit_kmh</span>
                      </div>
                      <Badge variant="outline" className="font-mono text-[9px] border-rail-ink/20 text-rail-ink/60">
                        PERSISTED BUT NOT CURRENTLY CONSUMED
                      </Badge>
                    </div>

                    <div className="rounded border border-rail-ink/8 bg-rail-panel p-2.5 space-y-1">
                      <div className="font-mono font-bold text-rail-ink">Critical Freight Multiplier (1.5x)</div>
                      <div className="text-[11px] text-rail-ink/65">
                        Storage: <span className="font-mono">admin_configuration.critical_freight_multiplier</span>
                      </div>
                      <Badge variant="outline" className="font-mono text-[9px] border-rail-blue/30 bg-rail-blue/10 text-rail-blue">
                        CONSUMED BY: Freight Delay Penalty Calculator
                      </Badge>
                    </div>

                    <div className="rounded border border-rail-ink/8 bg-rail-panel p-2.5 space-y-1">
                      <div className="font-mono font-bold text-rail-ink">Dispatch Mode</div>
                      <div className="text-[11px] text-rail-ink/65">
                        Storage: <span className="font-mono">admin_configuration.dispatch_mode</span>
                      </div>
                      <Badge variant="outline" className="font-mono text-[9px] border-rail-blue/30 bg-rail-blue/10 text-rail-blue">
                        CONSUMED BY: Solver Objective Profile Selector
                      </Badge>
                    </div>

                    <div className="rounded border border-rail-ink/8 bg-rail-panel p-2.5 space-y-1">
                      <div className="font-mono font-bold text-rail-ink">Auto-Approval Threshold (80%)</div>
                      <div className="text-[11px] text-rail-ink/65">
                        Storage: <span className="font-mono">admin_configuration.auto_approval_threshold</span>
                      </div>
                      <Badge variant="outline" className="font-mono text-[9px] border-rail-blue/30 bg-rail-blue/10 text-rail-blue">
                        CONSUMED BY: Controller Auto-Approval Rule Engine
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: STATIONS */}
            {activeTab === "stations" && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-rail-ink/8 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-rail-ink/70">
                      CORRIDOR STATIONS REGISTRY ({filteredStations.length} of {stations.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="size-3.5 absolute left-2.5 top-2.5 text-rail-ink/40" />
                      <Input
                        type="text"
                        placeholder="Search stations…"
                        value={stationSearch}
                        onChange={(e) => setStationSearch(e.target.value)}
                        className="pl-8 h-8 w-44 sm:w-56 text-xs bg-rail-paper"
                      />
                    </div>

                    {/* Add Station Dialog */}
                    <Dialog open={addStationOpen} onOpenChange={setAddStationOpen}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5 shadow-sm h-8"
                        >
                          <Plus className="size-3.5" />
                          <span>Add Station</span>
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md bg-rail-panel border-rail-ink/10">
                        <DialogHeader>
                          <DialogTitle className="text-base font-bold text-rail-ink">Add New Railway Station</DialogTitle>
                          <DialogDescription className="text-xs text-rail-ink/60">
                            Register a new corridor station / junction in the database.
                          </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleCreateStation} className="space-y-3 mt-2">
                          {stationFormSuccess && (
                            <div className="flex items-center gap-2 rounded-md border border-rail-green/30 bg-rail-green/10 p-2.5 text-xs font-semibold text-rail-green">
                              <Check className="size-4 shrink-0" />
                              <span>{stationFormSuccess}</span>
                            </div>
                          )}
                          {stationFormError && (
                            <div className="flex items-center gap-2 rounded-md border border-rail-red/30 bg-rail-red/10 p-2.5 text-xs font-semibold text-rail-red">
                              <AlertTriangle className="size-4 shrink-0" />
                              <span>{stationFormError}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">STATION CODE *</label>
                              <Input
                                type="text"
                                value={stationForm.station_code}
                                onChange={(e) => setStationForm((prev) => ({ ...prev, station_code: e.target.value }))}
                                placeholder="e.g. NDLS"
                                className="bg-rail-paper font-mono text-xs font-bold uppercase"
                                required
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">KM FROM NDLS</label>
                              <Input
                                type="number"
                                step="0.1"
                                min="0"
                                value={stationForm.km_from_ndls ?? 0}
                                onChange={(e) => setStationForm((prev) => ({ ...prev, km_from_ndls: Number(e.target.value) }))}
                                className="bg-rail-paper font-mono text-xs"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="font-mono text-[10px] font-semibold text-rail-ink/60">STATION NAME *</label>
                            <Input
                              type="text"
                              value={stationForm.station_name}
                              onChange={(e) => setStationForm((prev) => ({ ...prev, station_name: e.target.value }))}
                              placeholder="e.g. New Delhi Railway Station"
                              className="bg-rail-paper text-xs"
                              required
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">LATITUDE *</label>
                              <Input
                                type="number"
                                step="0.0001"
                                value={stationForm.latitude}
                                onChange={(e) => setStationForm((prev) => ({ ...prev, latitude: Number(e.target.value) }))}
                                className="bg-rail-paper font-mono text-xs"
                                required
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">LONGITUDE *</label>
                              <Input
                                type="number"
                                step="0.0001"
                                value={stationForm.longitude}
                                onChange={(e) => setStationForm((prev) => ({ ...prev, longitude: Number(e.target.value) }))}
                                className="bg-rail-paper font-mono text-xs"
                                required
                              />
                            </div>
                          </div>

                          <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => setAddStationOpen(false)} className="text-xs">
                              Cancel
                            </Button>
                            <Button type="submit" size="sm" disabled={isCreatingStation} className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5">
                              <Plus className="size-3.5" />
                              <span>{isCreatingStation ? "Creating…" : "Create Station"}</span>
                            </Button>
                          </DialogFooter>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="bg-rail-ink/[0.03] font-mono text-[10px] tracking-[0.1em] text-rail-ink/45">
                      <tr>
                        <th className="px-3 py-2 font-medium">STATION ID</th>
                        <th className="px-3 py-2 font-medium">CODE</th>
                        <th className="px-3 py-2 font-medium">STATION NAME</th>
                        <th className="px-3 py-2 font-medium">KM FROM NDLS</th>
                        <th className="px-3 py-2 font-medium">COORDINATES</th>
                        <th className="px-3 py-2 font-medium">DATA SOURCE</th>
                        <th className="px-3 py-2 font-medium text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rail-ink/8">
                      {filteredStations.map((st) => {
                        const stnId = readText(st, ["station_id"]) || "";
                        return (
                          <tr key={stnId} className="hover:bg-rail-blue/[0.02]">
                            <td className="px-3 py-2.5 font-mono font-bold text-rail-blue">{stnId}</td>
                            <td className="px-3 py-2.5 font-mono font-semibold">{readText(st, ["station_code"])}</td>
                            <td className="px-3 py-2.5 font-semibold text-rail-ink/85">{readText(st, ["station_name"])}</td>
                            <td className="px-3 py-2.5 font-mono">{readNumber(st, ["km_from_ndls"])?.toFixed(1)} km</td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-rail-ink/60">
                              {readNumber(st, ["latitude"])?.toFixed(4)}, {readNumber(st, ["longitude"])?.toFixed(4)}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[10px] text-rail-ink/50">
                              {readText(st, ["source_type"]) || "REAL_RAILWAY_DATA"}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openEditStation(st)}
                                  className="h-7 px-2 text-xs font-mono text-rail-blue hover:bg-rail-blue/10"
                                >
                                  <Edit2 className="size-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteStation(stnId)}
                                  className="h-7 px-2 text-xs font-mono text-rail-red hover:bg-rail-red/10"
                                >
                                  <Trash2 className="size-3" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Edit Station Dialog */}
                <Dialog open={editStationOpen} onOpenChange={setEditStationOpen}>
                  <DialogContent className="max-w-md bg-rail-panel border-rail-ink/10">
                    <DialogHeader>
                      <DialogTitle className="text-base font-bold text-rail-ink">Edit Station {editingStationId}</DialogTitle>
                      <DialogDescription className="text-xs text-rail-ink/60">
                        Update station coordinates, display name or chainage.
                      </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateStation} className="space-y-3 mt-2">
                      {editStationError && (
                        <div className="flex items-center gap-2 rounded-md border border-rail-red/30 bg-rail-red/10 p-2.5 text-xs font-semibold text-rail-red">
                          <AlertTriangle className="size-4 shrink-0" />
                          <span>{editStationError}</span>
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="font-mono text-[10px] font-semibold text-rail-ink/60">STATION NAME *</label>
                        <Input
                          type="text"
                          value={editStationForm.station_name || ""}
                          onChange={(e) => setEditStationForm((prev) => ({ ...prev, station_name: e.target.value }))}
                          className="bg-rail-paper text-xs"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">LATITUDE</label>
                          <Input
                            type="number"
                            step="0.0001"
                            value={editStationForm.latitude ?? 28.5}
                            onChange={(e) => setEditStationForm((prev) => ({ ...prev, latitude: Number(e.target.value) }))}
                            className="bg-rail-paper font-mono text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">LONGITUDE</label>
                          <Input
                            type="number"
                            step="0.0001"
                            value={editStationForm.longitude ?? 77.3}
                            onChange={(e) => setEditStationForm((prev) => ({ ...prev, longitude: Number(e.target.value) }))}
                            className="bg-rail-paper font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="font-mono text-[10px] font-semibold text-rail-ink/60">KM FROM NDLS</label>
                        <Input
                          type="number"
                          step="0.1"
                          value={editStationForm.km_from_ndls ?? 0}
                          onChange={(e) => setEditStationForm((prev) => ({ ...prev, km_from_ndls: Number(e.target.value) }))}
                          className="bg-rail-paper font-mono text-xs"
                        />
                      </div>

                      <DialogFooter className="pt-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditStationOpen(false)} className="text-xs">
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={isUpdatingStation} className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5">
                          <Save className="size-3.5" />
                          <span>{isUpdatingStation ? "Updating…" : "Save Changes"}</span>
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            )}

            {/* TAB 3: TRACK SECTIONS */}
            {activeTab === "sections" && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-rail-ink/8 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-rail-ink/70">
                      TRACK SECTIONS ({filteredSections.length} of {sections.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="size-3.5 absolute left-2.5 top-2.5 text-rail-ink/40" />
                      <Input
                        type="text"
                        placeholder="Search sections…"
                        value={sectionSearch}
                        onChange={(e) => setSectionSearch(e.target.value)}
                        className="pl-8 h-8 w-44 sm:w-56 text-xs bg-rail-paper"
                      />
                    </div>

                    <Dialog open={addSectionOpen} onOpenChange={setAddSectionOpen}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5 shadow-sm h-8"
                        >
                          <Plus className="size-3.5" />
                          <span>Add Section</span>
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md bg-rail-panel border-rail-ink/10">
                        <DialogHeader>
                          <DialogTitle className="text-base font-bold text-rail-ink">Add New Railway Section</DialogTitle>
                          <DialogDescription className="text-xs text-rail-ink/60">
                            Create a new physical block section between existing stations. Persisted directly to database.
                          </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleCreateSection} className="space-y-3.5 mt-2">
                          {sectionFormSuccess && (
                            <div className="flex items-center gap-2 rounded-md border border-rail-green/30 bg-rail-green/10 p-2.5 text-xs font-semibold text-rail-green">
                              <Check className="size-4 shrink-0" />
                              <span>{sectionFormSuccess}</span>
                            </div>
                          )}
                          {sectionFormError && (
                            <div className="flex items-center gap-2 rounded-md border border-rail-red/30 bg-rail-red/10 p-2.5 text-xs font-semibold text-rail-red">
                              <AlertTriangle className="size-4 shrink-0" />
                              <span>{sectionFormError}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">START STATION (FROM) *</label>
                              <Select
                                value={sectionForm.from_station_code}
                                onValueChange={(val) => setSectionForm((prev) => ({ ...prev, from_station_code: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue placeholder="Select Start Station" />
                                </SelectTrigger>
                                <SelectContent className="max-h-56">
                                  {stations.map((st) => {
                                    const code = readText(st, ["station_code"]) || "";
                                    const name = readText(st, ["station_name"]) || "";
                                    return (
                                      <SelectItem key={code} value={code}>
                                        <span className="font-mono font-bold">{code}</span> — {name}
                                      </SelectItem>
                                    );
                                  })}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">END STATION (TO) *</label>
                              <Select
                                value={sectionForm.to_station_code}
                                onValueChange={(val) => setSectionForm((prev) => ({ ...prev, to_station_code: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue placeholder="Select End Station" />
                                </SelectTrigger>
                                <SelectContent className="max-h-56">
                                  {stations.map((st) => {
                                    const code = readText(st, ["station_code"]) || "";
                                    const name = readText(st, ["station_name"]) || "";
                                    return (
                                      <SelectItem key={code} value={code}>
                                        <span className="font-mono font-bold">{code}</span> — {name}
                                      </SelectItem>
                                    );
                                  })}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">DISTANCE (KM) *</label>
                              <Input
                                type="number"
                                step="0.1"
                                min="0.1"
                                value={sectionForm.distance_km}
                                onChange={(e) => setSectionForm((prev) => ({ ...prev, distance_km: Number(e.target.value) }))}
                                placeholder="e.g. 14.5"
                                className="bg-rail-paper font-mono text-xs"
                                required
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">SECTION ID (OPTIONAL)</label>
                              <Input
                                type="text"
                                value={sectionForm.section_id || ""}
                                onChange={(e) => setSectionForm((prev) => ({ ...prev, section_id: e.target.value }))}
                                placeholder="Auto e.g. SEC018"
                                className="bg-rail-paper font-mono text-xs"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRACK CONFIG</label>
                              <Select
                                value={sectionForm.track_configuration}
                                onValueChange={(val) => setSectionForm((prev) => ({ ...prev, track_configuration: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="DOUBLE">DOUBLE</SelectItem>
                                  <SelectItem value="SINGLE">SINGLE</SelectItem>
                                  <SelectItem value="TRIPLE">TRIPLE</SelectItem>
                                  <SelectItem value="QUADRUPLE">QUADRUPLE</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">ELECTRIFICATION</label>
                              <Select
                                value={sectionForm.electrification}
                                onValueChange={(val) => setSectionForm((prev) => ({ ...prev, electrification: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="25kV AC">25kV AC</SelectItem>
                                  <SelectItem value="NONE">NONE</SelectItem>
                                  <SelectItem value="1.5kV DC">1.5kV DC</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRAFFIC CLASS</label>
                              <Select
                                value={sectionForm.traffic_class}
                                onValueChange={(val) => setSectionForm((prev) => ({ ...prev, traffic_class: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="HEAVY">HEAVY</SelectItem>
                                  <SelectItem value="HIGH_DENSITY">HIGH_DENSITY</SelectItem>
                                  <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                                  <SelectItem value="LOW">LOW</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => setAddSectionOpen(false)} className="text-xs">
                              Cancel
                            </Button>
                            <Button type="submit" size="sm" disabled={isCreatingSection} className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5">
                              <Plus className="size-3.5" />
                              <span>{isCreatingSection ? "Creating Section…" : "Create Section"}</span>
                            </Button>
                          </DialogFooter>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left text-xs">
                    <thead className="bg-rail-ink/[0.03] font-mono text-[10px] tracking-[0.1em] text-rail-ink/45">
                      <tr>
                        <th className="px-3 py-2 font-medium">SECTION ID</th>
                        <th className="px-3 py-2 font-medium">FROM ↔ TO CODES</th>
                        <th className="px-3 py-2 font-medium">STATION NAMES</th>
                        <th className="px-3 py-2 font-medium">DISTANCE</th>
                        <th className="px-3 py-2 font-medium">CONFIGURATION</th>
                        <th className="px-3 py-2 font-medium">ELECTRIFICATION</th>
                        <th className="px-3 py-2 font-medium">TRAFFIC CLASS</th>
                        <th className="px-3 py-2 font-medium text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rail-ink/8">
                      {filteredSections.map((sec) => {
                        const secId = readText(sec, ["section_id"]) || "";
                        return (
                          <tr key={secId} className="hover:bg-rail-blue/[0.02]">
                            <td className="px-3 py-2.5 font-mono font-bold text-rail-blue">{secId}</td>
                            <td className="px-3 py-2.5 font-mono font-semibold">
                              {readText(sec, ["from_station_code"])} ↔ {readText(sec, ["to_station_code"])}
                            </td>
                            <td className="px-3 py-2.5 text-rail-ink/80 text-[11px]">
                              {readText(sec, ["from_station_name"])} ↔ {readText(sec, ["to_station_name"])}
                            </td>
                            <td className="px-3 py-2.5 font-mono">{readNumber(sec, ["distance_km"])?.toFixed(1)} km</td>
                            <td className="px-3 py-2.5">{readText(sec, ["track_configuration"])}</td>
                            <td className="px-3 py-2.5 font-mono text-[11px]">{readText(sec, ["electrification"])}</td>
                            <td className="px-3 py-2.5">
                              <Badge variant="outline" className="font-mono text-[9px] border-rail-ink/20 text-rail-ink/60">
                                {readText(sec, ["traffic_class"])}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openEditSection(sec)}
                                  className="h-7 px-2 text-xs font-mono text-rail-blue hover:bg-rail-blue/10"
                                >
                                  <Edit2 className="size-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteSection(secId)}
                                  className="h-7 px-2 text-xs font-mono text-rail-red hover:bg-rail-red/10"
                                >
                                  <Trash2 className="size-3" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Edit Section Dialog */}
                <Dialog open={editSectionOpen} onOpenChange={setEditSectionOpen}>
                  <DialogContent className="max-w-md bg-rail-panel border-rail-ink/10">
                    <DialogHeader>
                      <DialogTitle className="text-base font-bold text-rail-ink">Edit Section {editingSectionId}</DialogTitle>
                      <DialogDescription className="text-xs text-rail-ink/60">
                        Update track layout, distance, electrification, or station endpoints.
                      </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateSection} className="space-y-3.5 mt-2">
                      {editSectionError && (
                        <div className="flex items-center gap-2 rounded-md border border-rail-red/30 bg-rail-red/10 p-2.5 text-xs font-semibold text-rail-red">
                          <AlertTriangle className="size-4 shrink-0" />
                          <span>{editSectionError}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">FROM STATION</label>
                          <Select
                            value={editSectionForm.from_station_code}
                            onValueChange={(val) => setEditSectionForm((prev) => ({ ...prev, from_station_code: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-56">
                              {stations.map((st) => {
                                const code = readText(st, ["station_code"]) || "";
                                const name = readText(st, ["station_name"]) || "";
                                return (
                                  <SelectItem key={code} value={code}>
                                    <span className="font-mono font-bold">{code}</span> — {name}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TO STATION</label>
                          <Select
                            value={editSectionForm.to_station_code}
                            onValueChange={(val) => setEditSectionForm((prev) => ({ ...prev, to_station_code: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-56">
                              {stations.map((st) => {
                                const code = readText(st, ["station_code"]) || "";
                                const name = readText(st, ["station_name"]) || "";
                                return (
                                  <SelectItem key={code} value={code}>
                                    <span className="font-mono font-bold">{code}</span> — {name}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">DISTANCE (KM)</label>
                          <Input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={editSectionForm.distance_km}
                            onChange={(e) => setEditSectionForm((prev) => ({ ...prev, distance_km: Number(e.target.value) }))}
                            className="bg-rail-paper font-mono text-xs"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRACK CONFIG</label>
                          <Select
                            value={editSectionForm.track_configuration}
                            onValueChange={(val) => setEditSectionForm((prev) => ({ ...prev, track_configuration: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="DOUBLE">DOUBLE</SelectItem>
                              <SelectItem value="SINGLE">SINGLE</SelectItem>
                              <SelectItem value="TRIPLE">TRIPLE</SelectItem>
                              <SelectItem value="QUADRUPLE">QUADRUPLE</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">ELECTRIFICATION</label>
                          <Select
                            value={editSectionForm.electrification}
                            onValueChange={(val) => setEditSectionForm((prev) => ({ ...prev, electrification: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="25kV AC">25kV AC</SelectItem>
                              <SelectItem value="NONE">NONE</SelectItem>
                              <SelectItem value="1.5kV DC">1.5kV DC</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRAFFIC CLASS</label>
                          <Select
                            value={editSectionForm.traffic_class}
                            onValueChange={(val) => setEditSectionForm((prev) => ({ ...prev, traffic_class: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="HEAVY">HEAVY</SelectItem>
                              <SelectItem value="HIGH_DENSITY">HIGH_DENSITY</SelectItem>
                              <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                              <SelectItem value="LOW">LOW</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <DialogFooter className="pt-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditSectionOpen(false)} className="text-xs">
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={isUpdatingSection} className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5">
                          <Save className="size-3.5" />
                          <span>{isUpdatingSection ? "Updating…" : "Save Changes"}</span>
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            )}

            {/* TAB 4: TRAINS */}
            {activeTab === "trains" && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-rail-ink/8 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-rail-ink/70">
                      TRAINS REGISTRY ({filteredTrains.length} of {trains.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative">
                      <Search className="size-3.5 absolute left-2.5 top-2.5 text-rail-ink/40" />
                      <Input
                        type="text"
                        placeholder="Search trains…"
                        value={trainSearch}
                        onChange={(e) => setTrainSearch(e.target.value)}
                        className="pl-8 h-8 w-36 sm:w-48 text-xs bg-rail-paper"
                      />
                    </div>

                    <Select value={trainTypeFilter} onValueChange={setTrainTypeFilter}>
                      <SelectTrigger className="bg-rail-paper text-xs font-mono h-8 w-32">
                        <SelectValue placeholder="Filter Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Types</SelectItem>
                        <SelectItem value="VANDE_BHARAT">VANDE_BHARAT</SelectItem>
                        <SelectItem value="SHATABDI">SHATABDI</SelectItem>
                        <SelectItem value="RAJDHANI">RAJDHANI</SelectItem>
                        <SelectItem value="EXPRESS">EXPRESS</SelectItem>
                        <SelectItem value="SUPERFAST">SUPERFAST</SelectItem>
                        <SelectItem value="PASSENGER">PASSENGER</SelectItem>
                        <SelectItem value="FREIGHT">FREIGHT</SelectItem>
                      </SelectContent>
                    </Select>

                    <Dialog open={addTrainOpen} onOpenChange={setAddTrainOpen}>
                      <DialogTrigger asChild>
                        <Button
                          size="sm"
                          className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5 shadow-sm h-8"
                        >
                          <Plus className="size-3.5" />
                          <span>Add Train</span>
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md bg-rail-panel border-rail-ink/10">
                        <DialogHeader>
                          <DialogTitle className="text-base font-bold text-rail-ink">Add New Train Service</DialogTitle>
                          <DialogDescription className="text-xs text-rail-ink/60">
                            Register a new scheduled passenger or express train service in the authoritative database.
                          </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleCreateTrain} className="space-y-3.5 mt-2">
                          {trainFormSuccess && (
                            <div className="flex items-center gap-2 rounded-md border border-rail-green/30 bg-rail-green/10 p-2.5 text-xs font-semibold text-rail-green">
                              <Check className="size-4 shrink-0" />
                              <span>{trainFormSuccess}</span>
                            </div>
                          )}
                          {trainFormError && (
                            <div className="flex items-center gap-2 rounded-md border border-rail-red/30 bg-rail-red/10 p-2.5 text-xs font-semibold text-rail-red">
                              <AlertTriangle className="size-4 shrink-0" />
                              <span>{trainFormError}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRAIN NUMBER *</label>
                              <Input
                                type="text"
                                value={trainForm.train_number}
                                onChange={(e) => setTrainForm((prev) => ({ ...prev, train_number: e.target.value }))}
                                placeholder="e.g. 12005"
                                className="bg-rail-paper font-mono text-xs font-bold"
                                required
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRAIN TYPE *</label>
                              <Select
                                value={trainForm.train_type}
                                onValueChange={(val) => setTrainForm((prev) => ({ ...prev, train_type: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="VANDE_BHARAT">VANDE_BHARAT</SelectItem>
                                  <SelectItem value="SHATABDI">SHATABDI</SelectItem>
                                  <SelectItem value="RAJDHANI">RAJDHANI</SelectItem>
                                  <SelectItem value="EXPRESS">EXPRESS</SelectItem>
                                  <SelectItem value="SUPERFAST">SUPERFAST</SelectItem>
                                  <SelectItem value="MAIL_EXPRESS">MAIL_EXPRESS</SelectItem>
                                  <SelectItem value="PASSENGER">PASSENGER</SelectItem>
                                  <SelectItem value="FREIGHT">FREIGHT</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRAIN NAME *</label>
                            <Input
                              type="text"
                              value={trainForm.train_name}
                              onChange={(e) => setTrainForm((prev) => ({ ...prev, train_name: e.target.value }))}
                              placeholder="e.g. Kalka Shatabdi Express"
                              className="bg-rail-paper text-xs"
                              required
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">ORIGIN STATION *</label>
                              <Select
                                value={trainForm.origin_code}
                                onValueChange={(val) => setTrainForm((prev) => ({ ...prev, origin_code: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue placeholder="Select Origin" />
                                </SelectTrigger>
                                <SelectContent className="max-h-56">
                                  {stations.map((st) => {
                                    const code = readText(st, ["station_code"]) || "";
                                    const name = readText(st, ["station_name"]) || "";
                                    return (
                                      <SelectItem key={code} value={code}>
                                        <span className="font-mono font-bold">{code}</span> — {name}
                                      </SelectItem>
                                    );
                                  })}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-semibold text-rail-ink/60">DESTINATION STATION *</label>
                              <Select
                                value={trainForm.destination_code}
                                onValueChange={(val) => setTrainForm((prev) => ({ ...prev, destination_code: val }))}
                              >
                                <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                  <SelectValue placeholder="Select Destination" />
                                </SelectTrigger>
                                <SelectContent className="max-h-56">
                                  {stations.map((st) => {
                                    const code = readText(st, ["station_code"]) || "";
                                    const name = readText(st, ["station_name"]) || "";
                                    return (
                                      <SelectItem key={code} value={code}>
                                        <span className="font-mono font-bold">{code}</span> — {name}
                                      </SelectItem>
                                    );
                                  })}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="font-mono text-[10px] font-semibold text-rail-ink/60">SERVICE PATTERN</label>
                            <Select
                              value={trainForm.service_pattern}
                              onValueChange={(val) => setTrainForm((prev) => ({ ...prev, service_pattern: val }))}
                            >
                              <SelectTrigger className="bg-rail-paper text-xs font-mono">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="DAILY">DAILY</SelectItem>
                                <SelectItem value="WEEKLY">WEEKLY</SelectItem>
                                <SelectItem value="BI_WEEKLY">BI_WEEKLY</SelectItem>
                                <SelectItem value="TRI_WEEKLY">TRI_WEEKLY</SelectItem>
                                <SelectItem value="SPECIAL">SPECIAL</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => setAddTrainOpen(false)} className="text-xs">
                              Cancel
                            </Button>
                            <Button type="submit" size="sm" disabled={isCreatingTrain} className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5">
                              <Plus className="size-3.5" />
                              <span>{isCreatingTrain ? "Creating Train…" : "Create Train"}</span>
                            </Button>
                          </DialogFooter>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="bg-rail-ink/[0.03] font-mono text-[10px] tracking-[0.1em] text-rail-ink/45">
                      <tr>
                        <th className="px-3 py-2 font-medium">TRAIN NO.</th>
                        <th className="px-3 py-2 font-medium">TRAIN NAME</th>
                        <th className="px-3 py-2 font-medium">TYPE</th>
                        <th className="px-3 py-2 font-medium">ROUTE (ORIGIN ↔ DEST)</th>
                        <th className="px-3 py-2 font-medium">SERVICE PATTERN</th>
                        <th className="px-3 py-2 font-medium">STATUS</th>
                        <th className="px-3 py-2 font-medium text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rail-ink/8">
                      {filteredTrains.map((t) => {
                        const tNum = readText(t, ["train_number"]) || "";
                        return (
                          <tr key={tNum} className="hover:bg-rail-blue/[0.02]">
                            <td className="px-3 py-2.5 font-mono font-bold text-rail-blue">{tNum}</td>
                            <td className="px-3 py-2.5 font-semibold text-rail-ink/85">{readText(t, ["train_name"])}</td>
                            <td className="px-3 py-2.5">
                              <Badge variant="outline" className="font-mono text-[9px] border-rail-ink/20 text-rail-ink/70">
                                {readText(t, ["train_type"])}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px]">
                              {readText(t, ["origin_code"])} ↔ {readText(t, ["destination_code"])}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-rail-ink/65">
                              {readText(t, ["service_pattern"])}
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge variant="outline" className="font-mono text-[9px] border-rail-green/30 bg-rail-green/10 text-rail-green">
                                SCHEDULED
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => openEditTrain(t)}
                                  className="h-7 px-2 text-xs font-mono text-rail-blue hover:bg-rail-blue/10"
                                >
                                  <Edit2 className="size-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteTrain(tNum)}
                                  className="h-7 px-2 text-xs font-mono text-rail-red hover:bg-rail-red/10"
                                >
                                  <Trash2 className="size-3" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Edit Train Dialog */}
                <Dialog open={editTrainOpen} onOpenChange={setEditTrainOpen}>
                  <DialogContent className="max-w-md bg-rail-panel border-rail-ink/10">
                    <DialogHeader>
                      <DialogTitle className="text-base font-bold text-rail-ink">Edit Train Service {editingTrainNumber}</DialogTitle>
                      <DialogDescription className="text-xs text-rail-ink/60">
                        Update train service name, classification, terminal stations or frequency.
                      </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateTrain} className="space-y-3.5 mt-2">
                      {editTrainError && (
                        <div className="flex items-center gap-2 rounded-md border border-rail-red/30 bg-rail-red/10 p-2.5 text-xs font-semibold text-rail-red">
                          <AlertTriangle className="size-4 shrink-0" />
                          <span>{editTrainError}</span>
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRAIN NAME *</label>
                        <Input
                          type="text"
                          value={editTrainForm.train_name || ""}
                          onChange={(e) => setEditTrainForm((prev) => ({ ...prev, train_name: e.target.value }))}
                          className="bg-rail-paper text-xs"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">TRAIN TYPE</label>
                          <Select
                            value={editTrainForm.train_type}
                            onValueChange={(val) => setEditTrainForm((prev) => ({ ...prev, train_type: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="VANDE_BHARAT">VANDE_BHARAT</SelectItem>
                              <SelectItem value="SHATABDI">SHATABDI</SelectItem>
                              <SelectItem value="RAJDHANI">RAJDHANI</SelectItem>
                              <SelectItem value="EXPRESS">EXPRESS</SelectItem>
                              <SelectItem value="SUPERFAST">SUPERFAST</SelectItem>
                              <SelectItem value="PASSENGER">PASSENGER</SelectItem>
                              <SelectItem value="FREIGHT">FREIGHT</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">SERVICE PATTERN</label>
                          <Select
                            value={editTrainForm.service_pattern}
                            onValueChange={(val) => setEditTrainForm((prev) => ({ ...prev, service_pattern: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="DAILY">DAILY</SelectItem>
                              <SelectItem value="WEEKLY">WEEKLY</SelectItem>
                              <SelectItem value="BI_WEEKLY">BI_WEEKLY</SelectItem>
                              <SelectItem value="MON-FRI">MON-FRI</SelectItem>
                              <SelectItem value="SPECIAL">SPECIAL</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">ORIGIN STATION</label>
                          <Select
                            value={editTrainForm.origin_code}
                            onValueChange={(val) => setEditTrainForm((prev) => ({ ...prev, origin_code: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-56">
                              {stations.map((st) => {
                                const code = readText(st, ["station_code"]) || "";
                                const name = readText(st, ["station_name"]) || "";
                                return (
                                  <SelectItem key={code} value={code}>
                                    <span className="font-mono font-bold">{code}</span> — {name}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[10px] font-semibold text-rail-ink/60">DESTINATION STATION</label>
                          <Select
                            value={editTrainForm.destination_code}
                            onValueChange={(val) => setEditTrainForm((prev) => ({ ...prev, destination_code: val }))}
                          >
                            <SelectTrigger className="bg-rail-paper text-xs font-mono">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-56">
                              {stations.map((st) => {
                                const code = readText(st, ["station_code"]) || "";
                                const name = readText(st, ["station_name"]) || "";
                                return (
                                  <SelectItem key={code} value={code}>
                                    <span className="font-mono font-bold">{code}</span> — {name}
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <DialogFooter className="pt-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditTrainOpen(false)} className="text-xs">
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={isUpdatingTrain} className="bg-rail-blue text-rail-paper hover:bg-rail-blue/90 text-xs font-semibold gap-1.5">
                          <Save className="size-3.5" />
                          <span>{isUpdatingTrain ? "Updating…" : "Save Changes"}</span>
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            )}

            {/* TAB 5: FREIGHT MOVEMENTS */}
            {activeTab === "freight" && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-rail-ink/8 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-rail-ink/70">
                      CORRIDOR FREIGHT PLANNING MOVEMENTS ({filteredFreight.length} of {freight.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="size-3.5 absolute left-2.5 top-2.5 text-rail-ink/40" />
                      <Input
                        type="text"
                        placeholder="Search freight…"
                        value={freightSearch}
                        onChange={(e) => setFreightSearch(e.target.value)}
                        className="pl-8 h-8 w-40 sm:w-52 text-xs bg-rail-paper"
                      />
                    </div>

                    <Select value={freightPriorityFilter} onValueChange={setFreightPriorityFilter}>
                      <SelectTrigger className="bg-rail-paper text-xs font-mono h-8 w-32">
                        <SelectValue placeholder="Priority" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Priorities</SelectItem>
                        <SelectItem value="Critical">Critical</SelectItem>
                        <SelectItem value="High">High</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="bg-rail-ink/[0.03] font-mono text-[10px] tracking-[0.1em] text-rail-ink/45">
                      <tr>
                        <th className="px-3 py-2 font-medium">FREIGHT ID</th>
                        <th className="px-3 py-2 font-medium">DATE</th>
                        <th className="px-3 py-2 font-medium">ROUTE</th>
                        <th className="px-3 py-2 font-medium">COMMODITY</th>
                        <th className="px-3 py-2 font-medium">LOAD</th>
                        <th className="px-3 py-2 font-medium">WINDOW</th>
                        <th className="px-3 py-2 font-medium">PRIORITY</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rail-ink/8">
                      {filteredFreight.map((f) => (
                        <tr key={readText(f, ["freight_train_id"])} className="hover:bg-rail-blue/[0.02]">
                          <td className="px-3 py-2.5 font-mono font-bold text-rail-blue">{readText(f, ["freight_train_id"])}</td>
                          <td className="px-3 py-2.5 font-mono">{readText(f, ["movement_date"])}</td>
                          <td className="px-3 py-2.5 font-mono">
                            {readText(f, ["origin_station_code"])} &rarr; {readText(f, ["destination_station_code"])}
                          </td>
                          <td className="px-3 py-2.5 font-semibold">{readText(f, ["commodity"])}</td>
                          <td className="px-3 py-2.5 font-mono">{readNumber(f, ["load_tonnes"])} t</td>
                          <td className="px-3 py-2.5 font-mono text-[11px]">
                            {readText(f, ["planned_entry_time"])} – {readText(f, ["planned_exit_time"])}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant="outline" className="font-mono text-[9px] border-rail-amber/30 bg-rail-amber/10 text-rail-amber">
                              {readText(f, ["traffic_priority"])}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 6: ASSETS & INFRASTRUCTURE OVERVIEW */}
            {activeTab === "assets" && (
              <div className="space-y-5">
                <div className="border-b border-rail-ink/8 pb-3">
                  <h3 className="text-sm font-bold text-rail-ink">Track Infrastructure &amp; Asset Inventory Overview</h3>
                  <p className="text-xs text-rail-ink/60 mt-0.5">
                    Live distribution of physical corridor assets by engineering department, equipment type, operational condition, and track block.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">By Department</div>
                    <div className="space-y-1 text-xs font-mono">
                      {assetsSummary?.department_breakdown ? (
                        Object.entries(assetsSummary.department_breakdown).map(([dept, count]) => (
                          <div key={dept} className="flex justify-between items-center py-0.5">
                            <span className="text-rail-ink/75">{dept}</span>
                            <span className="font-bold text-rail-ink">{count as number}</span>
                          </div>
                        ))
                      ) : (
                        <Skeleton className="h-16 w-full" />
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">By Condition Score</div>
                    <div className="space-y-1 text-xs font-mono">
                      {assetsSummary?.condition_distribution ? (
                        Object.entries(assetsSummary.condition_distribution).map(([cond, count]) => (
                          <div key={cond} className="flex justify-between items-center py-0.5">
                            <span className="text-rail-ink/75">{cond}</span>
                            <span className="font-bold text-rail-ink">{count as number}</span>
                          </div>
                        ))
                      ) : (
                        <Skeleton className="h-16 w-full" />
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">By Criticality</div>
                    <div className="space-y-1 text-xs font-mono">
                      {assetsSummary?.criticality_breakdown ? (
                        Object.entries(assetsSummary.criticality_breakdown).map(([crit, count]) => (
                          <div key={crit} className="flex justify-between items-center py-0.5">
                            <span className="text-rail-ink/75">{crit}</span>
                            <span className="font-bold text-rail-ink">{count as number}</span>
                          </div>
                        ))
                      ) : (
                        <Skeleton className="h-16 w-full" />
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">Asset Types</div>
                    <div className="space-y-1 text-xs font-mono">
                      {assetsSummary?.asset_type_breakdown ? (
                        Object.entries(assetsSummary.asset_type_breakdown).map(([atype, count]) => (
                          <div key={atype} className="flex justify-between items-center py-0.5">
                            <span className="text-rail-ink/75 truncate max-w-[130px]">{atype}</span>
                            <span className="font-bold text-rail-ink">{count as number}</span>
                          </div>
                        ))
                      ) : (
                        <Skeleton className="h-16 w-full" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5">
                  <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase mb-2">Assets Distribution Across 17 Sections</div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2 font-mono text-xs">
                    {assetsSummary?.assets_by_section &&
                      Object.entries(assetsSummary.assets_by_section).map(([secId, count]) => (
                        <div key={secId} className="rounded border border-rail-ink/8 bg-rail-panel p-2 text-center">
                          <div className="text-[10px] text-rail-ink/50">{secId}</div>
                          <div className="text-sm font-bold text-rail-blue mt-0.5">{count as number}</div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7: MAINTENANCE HEALTH MONITORING */}
            {activeTab === "maintenance" && (
              <div className="space-y-5">
                <div className="border-b border-rail-ink/8 pb-3">
                  <h3 className="text-sm font-bold text-rail-ink">Maintenance Backlog &amp; Health Monitoring</h3>
                  <p className="text-xs text-rail-ink/60 mt-0.5">
                    High-level maintenance health monitoring across status queues, severity classes, overdue tickets, and emergency works.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">Task Status Breakdown</div>
                    <div className="space-y-1 text-xs font-mono">
                      {maintHealth?.status_breakdown ? (
                        Object.entries(maintHealth.status_breakdown).map(([st, count]) => (
                          <div key={st} className="flex justify-between items-center py-0.5">
                            <span className="text-rail-ink/75">{st}</span>
                            <span className="font-bold text-rail-ink">{count as number}</span>
                          </div>
                        ))
                      ) : (
                        <Skeleton className="h-16 w-full" />
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">Severity Classification</div>
                    <div className="space-y-1 text-xs font-mono">
                      {maintHealth?.severity_breakdown ? (
                        Object.entries(maintHealth.severity_breakdown).map(([sev, count]) => (
                          <div key={sev} className="flex justify-between items-center py-0.5">
                            <span className="text-rail-ink/75">{sev}</span>
                            <span className="font-bold text-rail-ink">{count as number}</span>
                          </div>
                        ))
                      ) : (
                        <Skeleton className="h-16 w-full" />
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">Department Backlog</div>
                    <div className="space-y-1 text-xs font-mono">
                      {maintHealth?.department_breakdown ? (
                        Object.entries(maintHealth.department_breakdown).map(([dept, count]) => (
                          <div key={dept} className="flex justify-between items-center py-0.5">
                            <span className="text-rail-ink/75">{dept}</span>
                            <span className="font-bold text-rail-ink">{count as number}</span>
                          </div>
                        ))
                      ) : (
                        <Skeleton className="h-16 w-full" />
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-rail-ink/10 bg-rail-paper p-3.5 space-y-2">
                    <div className="font-mono text-[10px] font-semibold text-rail-ink/50 uppercase">Attention Metrics</div>
                    <div className="space-y-2 pt-1">
                      <div className="flex justify-between items-center rounded border border-rail-amber/20 bg-rail-amber/5 p-2 font-mono text-xs">
                        <span className="text-rail-amber font-semibold">Overdue Requests</span>
                        <span className="font-bold text-rail-amber text-sm">{maintHealth?.overdue_count ?? 0}</span>
                      </div>
                      <div className="flex justify-between items-center rounded border border-rail-red/20 bg-rail-red/5 p-2 font-mono text-xs">
                        <span className="text-rail-red font-semibold">Emergency Tickets</span>
                        <span className="font-bold text-rail-red text-sm">{maintHealth?.emergency_count ?? 0}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </PlanRailShell>
  );
}
