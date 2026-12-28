import unittest
from fastapi.testclient import TestClient
from app.main import app
from app.database.connection import SessionLocal, init_db
from app.models.station import Station
from app.models.section import RailwaySection
from app.models.train import Train
from app.models.admin_config import AdminConfiguration


class TestAdminComplete(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        cls.client = TestClient(app)

    def setUp(self):
        # Clean up any test records before each test
        with SessionLocal() as db:
            db.query(Train).filter(Train.train_number.in_(["TEST_TRN_01", "TEST_TRN_02", "TEST_EDIT_99"])).delete()
            db.query(RailwaySection).filter(RailwaySection.section_id.in_(["TEST_SEC_01", "TEST_SEC_02", "TEST_SEC_EDIT"])).delete()
            db.query(Station).filter(Station.station_code.in_(["TST1", "TST2", "TST3"])).delete()
            db.commit()

    def tearDown(self):
        # Clean up any test records after each test
        with SessionLocal() as db:
            db.query(Train).filter(Train.train_number.in_(["TEST_TRN_01", "TEST_TRN_02", "TEST_EDIT_99"])).delete()
            db.query(RailwaySection).filter(RailwaySection.section_id.in_(["TEST_SEC_01", "TEST_SEC_02", "TEST_SEC_EDIT"])).delete()
            db.query(Station).filter(Station.station_code.in_(["TST1", "TST2", "TST3"])).delete()
            db.commit()

    # --- 1. ADMIN OVERVIEW & HEALTH ---
    def test_01_admin_overview_and_extended_qc(self):
        """Admin overview returns all 9 live KPI counts, 9 dataset health items, and at least 6 quality checks."""
        res = self.client.get("/api/v1/admin/overview")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("kpis", data)
        self.assertIn("data_health", data)
        self.assertIn("quality_checks", data)

        # Check all 9 datasets
        self.assertEqual(len(data["data_health"]), 9)

        # Verify extended quality checks include block tasks and train schedules
        qc_ids = [q["check_id"] for q in data["quality_checks"]]
        self.assertIn("QC_SECTION_STATIONS", qc_ids)
        self.assertIn("QC_MAINT_SECTIONS", qc_ids)
        self.assertIn("QC_MAINT_ASSETS", qc_ids)
        self.assertIn("QC_ASSET_SECTIONS", qc_ids)
        self.assertIn("QC_FREIGHT_PROVENANCE", qc_ids)
        self.assertIn("QC_BLOCK_INTEGRITY", qc_ids)
        self.assertIn("QC_BLOCK_TASKS", qc_ids)
        self.assertIn("QC_TRAIN_SCHEDULES", qc_ids)

    def test_02_system_health(self):
        """All 6 core subsystems return real live health status."""
        res = self.client.get("/api/v1/admin/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["backend"]["healthy"])
        self.assertTrue(data["database"]["healthy"])
        self.assertTrue(data["xgboost"]["healthy"])
        self.assertTrue(data["shap"]["healthy"])
        self.assertTrue(data["cp_sat"]["healthy"])
        self.assertTrue(data["what_if"]["healthy"])

    # --- 2. CONFIGURATION PERSISTENCE & VALIDATION ---
    def test_03_corridor_config_crud_and_validation(self):
        """Get and update corridor configuration with bounds validation."""
        # Get current config
        res = self.client.get("/api/v1/admin/config")
        self.assertEqual(res.status_code, 200)
        orig_speed = res.json()["corridor_speed_limit_kmh"]

        # Valid Update
        update_res = self.client.post("/api/v1/admin/config", json={
            "corridor_speed_limit_kmh": 150,
            "max_block_duration_hours": 3.5,
            "emergency_priority_multiplier": 2.0,
            "critical_freight_multiplier": 1.8,
            "dispatch_mode": "HYBRID_ASSIST",
            "auto_approval_threshold": 85.0,
        })
        self.assertEqual(update_res.status_code, 200)
        data = update_res.json()
        self.assertEqual(data["corridor_speed_limit_kmh"], 150)
        self.assertEqual(data["max_block_duration_hours"], 3.5)
        self.assertEqual(data["emergency_priority_multiplier"], 2.0)
        self.assertEqual(data["dispatch_mode"], "HYBRID_ASSIST")

        # Refetch to confirm database persistence
        refetch_res = self.client.get("/api/v1/admin/config")
        self.assertEqual(refetch_res.status_code, 200)
        self.assertEqual(refetch_res.json()["corridor_speed_limit_kmh"], 150)
        self.assertEqual(refetch_res.json()["dispatch_mode"], "HYBRID_ASSIST")

        # Invalid dispatch mode rejection
        invalid_mode_res = self.client.post("/api/v1/admin/config", json={
            "dispatch_mode": "NON_EXISTENT_MODE"
        })
        self.assertEqual(invalid_mode_res.status_code, 422)

        # Invalid speed limit rejection (out of range)
        invalid_speed_res = self.client.post("/api/v1/admin/config", json={
            "corridor_speed_limit_kmh": 500
        })
        self.assertEqual(invalid_speed_res.status_code, 422)

        # Restore
        self.client.post("/api/v1/admin/config", json={
            "corridor_speed_limit_kmh": orig_speed,
            "dispatch_mode": "AUTOMATIC_OPTIMIZATION",
        })

    # --- 3. TRAIN LIFECYCLE (CREATE, READ, UPDATE, DELETE) ---
    def test_04_train_crud_lifecycle(self):
        """Create, fetch, update, and safely delete a train service."""
        # 1. Create Train
        create_res = self.client.post("/api/v1/trains", json={
            "train_number": "TEST_TRN_01",
            "train_name": "Test Express Alpha",
            "train_type": "EXPRESS",
            "origin_code": "NDLS",
            "destination_code": "AGC",
            "service_pattern": "DAILY",
        })
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.json()["train_number"], "TEST_TRN_01")

        # 2. Get Train
        get_res = self.client.get("/api/v1/trains/TEST_TRN_01")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.json()["train_name"], "Test Express Alpha")

        # 3. Update Train
        patch_res = self.client.patch("/api/v1/trains/TEST_TRN_01", json={
            "train_name": "Test Express Super Alpha",
            "train_type": "VANDE_BHARAT",
            "service_pattern": "MON-FRI",
        })
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["train_name"], "Test Express Super Alpha")
        self.assertEqual(patch_res.json()["train_type"], "VANDE_BHARAT")
        self.assertEqual(patch_res.json()["service_pattern"], "MON-FRI")

        # Confirm persistence via refetch
        get_again = self.client.get("/api/v1/trains/TEST_TRN_01")
        self.assertEqual(get_again.json()["train_name"], "Test Express Super Alpha")

        # 4. Delete Train (safe because no schedules exist on it)
        del_res = self.client.delete("/api/v1/trains/TEST_TRN_01")
        self.assertEqual(del_res.status_code, 200)

        # Confirm 404 after deletion
        get_deleted = self.client.get("/api/v1/trains/TEST_TRN_01")
        self.assertEqual(get_deleted.status_code, 404)

    # --- 4. SECTION LIFECYCLE (CREATE, READ, UPDATE, DELETE) ---
    def test_05_section_crud_lifecycle(self):
        """Create, fetch, update, and safely delete a railway track section."""
        # 1. Create Section
        create_res = self.client.post("/api/v1/sections", json={
            "section_id": "TEST_SEC_01",
            "from_station_code": "NDLS",
            "to_station_code": "CSB",
            "distance_km": 3.4,
            "track_configuration": "DOUBLE",
            "electrification": "25kV AC",
            "traffic_class": "HEAVY",
        })
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.json()["section_id"], "TEST_SEC_01")
        self.assertEqual(create_res.json()["distance_km"], 3.4)

        # 2. Get Section
        get_res = self.client.get("/api/v1/sections/TEST_SEC_01")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.json()["from_station_code"], "NDLS")

        # 3. Update Section
        patch_res = self.client.patch("/api/v1/sections/TEST_SEC_01", json={
            "distance_km": 4.1,
            "track_configuration": "QUADRUPLE",
            "traffic_class": "HIGH_DENSITY",
        })
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["distance_km"], 4.1)
        self.assertEqual(patch_res.json()["track_configuration"], "QUADRUPLE")

        # Confirm persistence via refetch
        get_again = self.client.get("/api/v1/sections/TEST_SEC_01")
        self.assertEqual(get_again.json()["distance_km"], 4.1)

        # 4. Delete Section
        del_res = self.client.delete("/api/v1/sections/TEST_SEC_01")
        self.assertEqual(del_res.status_code, 200)

        # Confirm 404 after deletion
        get_deleted = self.client.get("/api/v1/sections/TEST_SEC_01")
        self.assertEqual(get_deleted.status_code, 404)

    # --- 5. STATION LIFECYCLE (CREATE, READ, UPDATE, DELETE) ---
    def test_06_station_crud_lifecycle(self):
        """Create, fetch, update, and safely delete a railway station."""
        # 1. Create Station
        create_res = self.client.post("/api/v1/stations", json={
            "station_code": "TST1",
            "station_name": "Test Junction Central",
            "latitude": 28.5500,
            "longitude": 77.3000,
            "km_from_ndls": 15.0,
        })
        self.assertEqual(create_res.status_code, 201)
        stn_id = create_res.json()["station_id"]
        self.assertEqual(create_res.json()["station_code"], "TST1")
        self.assertEqual(create_res.json()["station_name"], "Test Junction Central")

        # 2. Get Station
        get_res = self.client.get(f"/api/v1/stations/{stn_id}")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.json()["station_name"], "Test Junction Central")

        # 3. Update Station
        patch_res = self.client.patch(f"/api/v1/stations/{stn_id}", json={
            "station_name": "Test Terminal Super Junction",
            "km_from_ndls": 16.5,
        })
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["station_name"], "Test Terminal Super Junction")
        self.assertEqual(patch_res.json()["km_from_ndls"], 16.5)

        # Confirm persistence via refetch
        get_again = self.client.get(f"/api/v1/stations/{stn_id}")
        self.assertEqual(get_again.json()["station_name"], "Test Terminal Super Junction")

        # 4. Delete Station
        del_res = self.client.delete(f"/api/v1/stations/{stn_id}")
        self.assertEqual(del_res.status_code, 200)

        # Confirm 404 after deletion
        get_deleted = self.client.get(f"/api/v1/stations/{stn_id}")
        self.assertEqual(get_deleted.status_code, 404)

    # --- 6. ASSET & MAINTENANCE ANALYTICS ---
    def test_07_assets_summary(self):
        """Assets summary returns department, type, condition, and section breakdown."""
        res = self.client.get("/api/v1/admin/assets-summary")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["total_assets"], 80)
        self.assertIn("department_breakdown", data)
        self.assertIn("asset_type_breakdown", data)
        self.assertIn("condition_distribution", data)
        self.assertIn("criticality_breakdown", data)

    def test_08_maintenance_health(self):
        """Maintenance health returns status breakdown, severity distribution, and overdue count."""
        res = self.client.get("/api/v1/admin/maintenance-health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertGreaterEqual(data["total_requests"], 150)
        self.assertIn("status_breakdown", data)
        self.assertIn("severity_breakdown", data)
        self.assertIn("department_breakdown", data)
        self.assertIn("overdue_count", data)
        self.assertIn("emergency_count", data)


if __name__ == "__main__":
    unittest.main()
