from typing import Optional, List, Union, Literal, Dict, Any
from datetime import date, time, datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


# Station Schemas
class StationResponse(BaseModel):
    station_id: str
    station_code: str
    station_name: str
    latitude: float
    longitude: float
    km_from_ndls: float
    source_type: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class StationCreateRequest(BaseModel):
    station_code: str = Field(..., min_length=1, max_length=20, description="Station uppercase code (e.g. NDLS, AGC)")
    station_name: str = Field(..., min_length=1, max_length=100, description="Station display name")
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Latitude coordinate")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Longitude coordinate")
    km_from_ndls: Optional[float] = Field(None, ge=0.0, description="Distance from NDLS origin in km")
    station_id: Optional[str] = Field(None, max_length=30, description="Optional custom station ID")
    source_type: Optional[str] = Field("MANUAL_ADMIN", max_length=50)


class StationUpdateRequest(BaseModel):
    station_name: Optional[str] = Field(None, min_length=1, max_length=100)
    latitude: Optional[float] = Field(None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(None, ge=-180.0, le=180.0)
    km_from_ndls: Optional[float] = Field(None, ge=0.0)

# Section Schemas
class SectionResponse(BaseModel):
    section_id: str
    section_code: str
    from_station_code: str
    to_station_code: str
    from_station_name: Optional[str] = None
    to_station_name: Optional[str] = None
    distance_km: float
    track_configuration: str
    electrification: str
    traffic_class: str
    geometry: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class SectionCreateRequest(BaseModel):
    section_id: Optional[str] = Field(
        None, max_length=30, description="Custom unique section ID (auto-generated if omitted)"
    )
    from_station_code: str = Field(
        ..., min_length=1, max_length=30, description="Origin/Start station code (must exist in stations table)"
    )
    to_station_code: str = Field(
        ..., min_length=1, max_length=30, description="Destination/End station code (must exist in stations table)"
    )
    distance_km: float = Field(
        ..., gt=0.0, le=500.0, description="Section track length in kilometers (> 0)"
    )
    track_configuration: Optional[str] = Field(
        "DOUBLE", max_length=50, description="Track layout: DOUBLE, SINGLE, QUADRUPLE"
    )
    electrification: Optional[str] = Field(
        "25kV AC", max_length=50, description="Electrification type: 25kV AC, ELECTRIFIED, NON_ELECTRIFIED"
    )
    traffic_class: Optional[str] = Field(
        "HEAVY", max_length=50, description="Corridor traffic density class: HEAVY, HIGH, MEDIUM, LOW"
    )


class SectionUpdateRequest(BaseModel):
    distance_km: Optional[float] = Field(None, gt=0.0, le=500.0, description="Track length in km")
    track_configuration: Optional[str] = Field(None, max_length=50)
    electrification: Optional[str] = Field(None, max_length=50)
    traffic_class: Optional[str] = Field(None, max_length=50)
    from_station_code: Optional[str] = Field(None, min_length=1, max_length=30)
    to_station_code: Optional[str] = Field(None, min_length=1, max_length=30)


# Asset Schemas
class AssetResponse(BaseModel):
    asset_id: str
    section_id: str
    asset_type: str
    department: str
    installation_year: Optional[int] = None
    condition_score: Optional[float] = None
    criticality: str
    last_maintenance_date: Optional[date] = None

    model_config = ConfigDict(from_attributes=True)

# History Schema for Nested Detail
class MaintenanceHistoryResponse(BaseModel):
    history_id: str
    asset_id: str
    section_id: str
    event_date: datetime
    event_type: str
    severity: Union[str, float]
    downtime_hours: float

    model_config = ConfigDict(from_attributes=True)

# Maintenance Request Schemas
class MaintenanceRequestResponse(BaseModel):
    request_id: str
    asset_id: str
    section_id: str
    department: str
    asset_type: str
    maintenance_type: str
    severity: Union[str, float]
    criticality_score: Optional[float] = None
    duration_hours: float
    created_date: Optional[date] = None
    due_date: date
    overdue_days: Optional[int] = None
    baseline_risk_score: Optional[float] = None
    description: Optional[str] = None
    status: str

    model_config = ConfigDict(from_attributes=True)

class MaintenanceRequestDetailResponse(MaintenanceRequestResponse):
    history: List[MaintenanceHistoryResponse] = []

# Train Schemas
class TrainResponse(BaseModel):
    train_number: str
    train_name: str
    train_type: str
    origin_code: Optional[str] = None
    destination_code: Optional[str] = None
    service_pattern: Optional[str] = None
    is_synthetic_schedule: bool = False

    model_config = ConfigDict(from_attributes=True)


class TrainCreateRequest(BaseModel):
    train_number: str = Field(
        ..., min_length=1, max_length=30, description="Unique train service number or code (e.g. 12002, 12004)"
    )
    train_name: str = Field(
        ..., min_length=1, max_length=100, description="Official train name (e.g. Bhopal Shatabdi Express)"
    )
    train_type: str = Field(
        "EXPRESS", min_length=1, max_length=50, description="Train classification: EXPRESS, PASSENGER, EMU, FREIGHT"
    )
    origin_code: Optional[str] = Field(
        None, max_length=20, description="Origin terminal station code (e.g. NDLS)"
    )
    destination_code: Optional[str] = Field(
        None, max_length=20, description="Destination terminal station code (e.g. AGC)"
    )
    service_pattern: Optional[str] = Field(
        "DAILY", max_length=50, description="Timetable operational frequency (e.g. DAILY, MON-FRI, WEEKLY)"
    )


class TrainUpdateRequest(BaseModel):
    train_name: Optional[str] = Field(None, min_length=1, max_length=100)
    train_type: Optional[str] = Field(None, max_length=50)
    origin_code: Optional[str] = Field(None, max_length=20)
    destination_code: Optional[str] = Field(None, max_length=20)
    service_pattern: Optional[str] = Field(None, max_length=50)


class TrainScheduleResponse(BaseModel):
    schedule_id: str
    train_number: str
    station_code: str
    station_name: Optional[str] = None
    arrival_time: Optional[time] = None
    departure_time: Optional[time] = None
    day_number: int
    sequence: int

    model_config = ConfigDict(from_attributes=True)

# Maintenance & Traffic Windows
class MaintenanceWindowResponse(BaseModel):
    window_id: str
    section_id: str
    start_hour: int
    start_time: time
    end_time: time
    expected_train_count: int
    traffic_level: str
    is_feasible: bool
    window_reason: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class TrafficWindowResponse(BaseModel):
    traffic_window_id: str
    section_id: str
    hour: int
    train_count: int
    traffic_level: str

    model_config = ConfigDict(from_attributes=True)

# Dashboard Schema
class OptimizationSummary(BaseModel):
    run_id: str
    status: str
    created_at: datetime

class ActionRequiredItem(BaseModel):
    id: str
    type: str  # "CRITICAL_MAINTENANCE", "PENDING_BLOCK_DECISION", "UPCOMING_WINDOW"
    title: str
    section_id: str
    badge_text: str
    badge_tone: str  # "red", "amber", "blue", "green"
    risk_score: Optional[float] = None
    priority_score: Optional[float] = None
    action_target: str
    action_label: str
    secondary_target: Optional[str] = None
    secondary_label: Optional[str] = None

class DashboardResponse(BaseModel):
    total_maintenance_requests: int
    pending_requests: int
    critical_high_requests: int
    overdue_requests: int
    available_maintenance_windows: int
    total_trains: int
    total_freight_trains: Optional[int] = 36
    latest_optimization: Optional[OptimizationSummary] = None
    action_required: List[ActionRequiredItem] = []

class MaintenanceStatusUpdateRequest(BaseModel):
    status: str  # "PENDING", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "CANCELLED"

class EmergencyMaintenanceCreateRequest(BaseModel):
    section_id: str
    asset_id: Optional[str] = None
    department: str = "Engineering"
    asset_type: Optional[str] = "Track / Permanent Way"
    maintenance_type: str = "Emergency Repair"
    severity: float = 5.0
    criticality_score: float = 5.0
    duration_hours: float = 2.0
    description: Optional[str] = None
    due_date: Optional[date] = None

class BlockStatusUpdateRequest(BaseModel):
    status: str  # "PROPOSED", "APPROVED", "MODIFIED", "REJECTED", "COMPLETED"

class AdminConfigResponse(BaseModel):
    max_block_duration_hours: float = 4.0
    emergency_priority_multiplier: float = 1.5
    critical_freight_multiplier: float = 1.5
    high_freight_multiplier: float = 1.2
    auto_approval_threshold: float = 80.0
    corridor_speed_limit_kmh: int = 160
    dispatch_mode: str = "AUTOMATIC_OPTIMIZATION"
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class AdminConfigUpdateRequest(BaseModel):
    max_block_duration_hours: Optional[float] = Field(
        None, ge=0.5, le=12.0, description="Max block duration in hours (0.5 to 12.0)"
    )
    emergency_priority_multiplier: Optional[float] = Field(
        None, ge=1.0, le=5.0, description="Emergency priority multiplier (1.0 to 5.0)"
    )
    critical_freight_multiplier: Optional[float] = Field(
        None, ge=1.0, le=5.0, description="Critical freight multiplier (1.0 to 5.0)"
    )
    high_freight_multiplier: Optional[float] = Field(
        None, ge=1.0, le=5.0, description="High freight multiplier (1.0 to 5.0)"
    )
    auto_approval_threshold: Optional[float] = Field(
        None, ge=0.0, le=100.0, description="Auto approval threshold score (0.0 to 100.0)"
    )
    corridor_speed_limit_kmh: Optional[int] = Field(
        None, ge=30, le=250, description="Corridor speed limit in km/h (30 to 250)"
    )
    dispatch_mode: Optional[str] = Field(
        None, description="Allowed modes: AUTOMATIC_OPTIMIZATION, MANUAL_DISPATCH, HYBRID_ASSIST, BALANCED, FREIGHT_HEAVY, MAINTENANCE_PRIORITY"
    )

    @field_validator("dispatch_mode")
    @classmethod
    def validate_dispatch_mode(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            allowed = {
                "AUTOMATIC_OPTIMIZATION",
                "MANUAL_DISPATCH",
                "HYBRID_ASSIST",
                "BALANCED",
                "FREIGHT_HEAVY",
                "MAINTENANCE_PRIORITY",
            }
            if v not in allowed:
                raise ValueError(f"Dispatch mode must be one of {sorted(list(allowed))}")
        return v



class DatasetHealthItem(BaseModel):
    dataset_name: str
    table_name: str
    count: int
    status: str  # "AVAILABLE", "EMPTY", "DEGRADED", "ERROR"
    provenance: str  # "REAL_RAILWAY_DATA", "SIMULATED_BY_PLANRAIL", "CP_SAT_OPTIMIZER", "TIMETABLE_FEED"
    description: str
    last_verified: Optional[str] = None

class DataQualityCheck(BaseModel):
    check_id: str
    name: str
    category: str
    status: str  # "PASSED", "WARNING", "FAILED"
    message: str
    details: Optional[Dict[str, Any]] = None

class AdminOverviewResponse(BaseModel):
    status: str  # "HEALTHY", "DEGRADED", "ERROR"
    database_connected: bool
    database_dialect: str
    kpis: Dict[str, int]
    data_health: List[DatasetHealthItem]
    quality_checks: List[DataQualityCheck]
    timestamp: str


class SubsystemHealth(BaseModel):
    status: str  # "HEALTHY", "CONNECTED", "LOADED", "AVAILABLE", "ERROR"
    message: str
    healthy: bool
    details: Optional[Dict[str, Any]] = None


class AdminHealthResponse(BaseModel):
    status: str  # "HEALTHY", "DEGRADED", "ERROR"
    backend: SubsystemHealth
    database: SubsystemHealth
    xgboost: SubsystemHealth
    shap: SubsystemHealth
    cp_sat: SubsystemHealth
    what_if: SubsystemHealth
    ai_engine: Optional[Dict[str, Any]] = None
    optimizer: Optional[Dict[str, Any]] = None
    what_if_engine: Optional[Dict[str, Any]] = None
    data_counts: Optional[Dict[str, int]] = None
    timestamp: str


class AdminAssetSummaryResponse(BaseModel):
    total_assets: int
    department_breakdown: Dict[str, int]
    asset_type_breakdown: Dict[str, int]
    criticality_breakdown: Dict[str, int]
    condition_distribution: Dict[str, int]
    assets_by_section: Dict[str, int]


class AdminMaintenanceHealthResponse(BaseModel):
    total_requests: int
    status_breakdown: Dict[str, int]
    severity_breakdown: Dict[str, int]
    department_breakdown: Dict[str, int]
    overdue_count: int
    emergency_count: int



# Optimization / Contract Schemas
class OptimizationGenerateRequest(BaseModel):
    target_date: date
    selected_request_ids: Optional[List[str]] = None
    max_block_duration_hours: Optional[float] = 4.0

class FeatureContribution(BaseModel):
    feature: str
    feature_name: str
    feature_value: float
    contribution: float
    impact: str  # "INCREASES_RISK" | "DECREASES_RISK" | "NEUTRAL"
    display_text: str

class AIPredictRequest(BaseModel):
    request_id: str

class AIPredictResponse(BaseModel):
    request_id: str
    risk_probability: Optional[float] = None
    risk_score: float
    risk_category: str
    traffic_impact_score: Optional[float] = None
    traffic_impact_category: Optional[str] = None
    priority_score: float
    priority_category: Optional[str] = None
    priority_components: Optional[dict[str, float]] = None
    risk_contributing_factors: Optional[List[str]] = None
    feature_contributions: Optional[List[FeatureContribution]] = None
    shap_values: Optional[dict[str, float]] = None
    explanation: Optional[str] = None
    model_status: Optional[str] = "XGBOOST_TRAINED_MODEL"

    model_config = ConfigDict(from_attributes=True)

class AIHighAttentionTask(BaseModel):
    request_id: str
    asset_id: str
    section_id: str
    department: str
    asset_type: str
    priority_score: float
    priority_category: str
    risk_score: float
    risk_category: str
    traffic_impact_score: float
    traffic_impact_category: str
    overdue_days: int
    duration_hours: float
    top_drivers: List[str] = []

class AIInsightsResponse(BaseModel):
    total_requests_analyzed: int
    risk_distribution: dict[str, int]
    priority_distribution: dict[str, int]
    department_distribution: dict[str, int]
    high_attention_tasks: List[AIHighAttentionTask] = []
    corridor_ai_recommendation: str
    model_status: str

# Blocks Schemas
class BlockTaskResponse(BaseModel):
    block_task_id: str
    block_id: str
    request_id: str
    sequence: int

    model_config = ConfigDict(from_attributes=True)

    @field_validator("block_task_id", mode="before")
    @classmethod
    def coerce_task_id(cls, v):
        return f"BT_{v}" if isinstance(v, int) else str(v)

    @field_validator("block_id", "request_id", mode="before")
    @classmethod
    def coerce_str_ids(cls, v):
        return str(v)


class OptimizedBlockResponse(BaseModel):
    block_id: str
    run_id: str
    section_id: str
    start_time: datetime
    end_time: datetime
    duration_hours: float
    status: str
    tasks: List[BlockTaskResponse] = []

    model_config = ConfigDict(from_attributes=True)

    @field_validator("block_id", "run_id", "section_id", mode="before")
    @classmethod
    def coerce_block_strings(cls, v):
        return str(v) if v is not None else ""


class OptimizationGenerateResponse(BaseModel):
    run_id: str
    status: str
    target_date: date
    total_requests_considered: int
    scheduled_tasks_count: int
    unscheduled_tasks_count: int
    blocks_count: int
    solve_time_ms: float
    blocks: List[OptimizedBlockResponse] = []

    model_config = ConfigDict(from_attributes=True)


# What-If Simulation Schemas
class SimulationRunRequest(BaseModel):
    scenario_type: Literal[
        "TRAFFIC_PLUS_20",
        "EMERGENCY_MAINTENANCE",
        "REMOVE_MAINTENANCE_WINDOW",
    ]
    target_date: date
    request_id: Optional[str] = None
    window_id: Optional[str] = None

    @model_validator(mode="after")
    def validate_scenario_requirements(self):
        if self.scenario_type == "EMERGENCY_MAINTENANCE":
            if not self.request_id or not str(self.request_id).strip():
                raise ValueError("request_id is required for EMERGENCY_MAINTENANCE scenario.")
        elif self.scenario_type == "REMOVE_MAINTENANCE_WINDOW":
            if not self.window_id or not str(self.window_id).strip():
                raise ValueError("window_id is required for REMOVE_MAINTENANCE_WINDOW scenario.")
        return self


class SimulationMetrics(BaseModel):
    scheduled_tasks: int
    unscheduled_tasks: int
    blocks: int
    total_scheduled_duration_hours: float
    objective_score: float
    total_expected_train_exposure: int


class SimulationDifference(BaseModel):
    scheduled_tasks_delta: int
    blocks_delta: int
    scheduled_duration_delta_hours: float
    objective_delta: float
    train_exposure_delta: int


class SimulationRunResponse(BaseModel):
    simulation_id: str
    scenario_type: str
    target_date: date

    baseline: SimulationMetrics
    scenario: SimulationMetrics
    difference: SimulationDifference

    newly_scheduled_tasks: List[str]
    unscheduled_tasks_after_simulation: List[str]
    moved_tasks: List[str]

    baseline_blocks: List[OptimizedBlockResponse]
    scenario_blocks: List[OptimizedBlockResponse]

    explanation: str

    model_config = ConfigDict(from_attributes=True)


# Freight Train Movement Schema (Simulated Planning Dataset)
class FreightTrainMovementResponse(BaseModel):
    freight_train_id: str
    movement_date: date
    origin_station_code: str
    destination_station_code: str
    commodity: str
    load_tonnes: float
    planned_entry_time: str
    planned_exit_time: str
    traffic_priority: str
    corridor: str = "Delhi-Agra"
    data_status: str = "SIMULATED_BY_PLANRAIL"
    source_basis: str
    planning_use: str
    simulation_note: str
    reference_1: Optional[str] = None
    reference_1_url: Optional[str] = None
    reference_2: Optional[str] = None
    reference_2_url: Optional[str] = None
    reference_3: Optional[str] = None
    reference_3_url: Optional[str] = None
    reference_4: Optional[str] = None
    reference_4_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
