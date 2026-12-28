import unittest
from fastapi.testclient import TestClient
from app.main import app
from app.database.connection import SessionLocal, init_db
from app.models.maintenance import MaintenanceRequest
from app.models.block import OptimizedBlock, BlockStatus


class TestRoleInterconnection(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_db()
        cls.client = TestClient(app)

    def test_01_maintenance_status_lifecycle(self):
        """Crew updates maintenance task status: PENDING -> ACCEPTED -> IN_PROGRESS -> COMPLETED."""
        # Find a test request
        with SessionLocal() as db:
            req = db.query(MaintenanceRequest).filter(MaintenanceRequest.request_id == "MR0001").first()
            self.assertIsNotNone(req)
            orig_status = req.status

        try:
            # 1. Accept Task
            res = self.client.patch("/api/v1/maintenance/MR0001/status", json={"status": "ACCEPTED"})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["status"], "ACCEPTED")

            # 2. Start Work
            res = self.client.patch("/api/v1/maintenance/MR0001/status", json={"status": "IN_PROGRESS"})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["status"], "IN_PROGRESS")

            # 3. Complete Task
            res = self.client.patch("/api/v1/maintenance/MR0001/status", json={"status": "COMPLETED"})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["status"], "COMPLETED")
        finally:
            # Reset status
            with SessionLocal() as db:
                r = db.query(MaintenanceRequest).filter(MaintenanceRequest.request_id == "MR0001").first()
                if r:
                    r.status = orig_status
                    db.commit()

    def test_02_emergency_defect_reporting(self):
        """Crew reports emergency defect -> persists in DB and is queryable."""
        payload = {
            "section_id": "SEC001",
            "department": "Engineering",
            "maintenance_type": "Emergency Rail Fracture Rectification",
            "severity": 5.0,
            "criticality_score": 5.0,
            "duration_hours": 2.5,
            "description": "Critical fishplate crack reported by driver of 12002 Shatabdi",
        }
        res = self.client.post("/api/v1/maintenance/emergency", json=payload)
        self.assertEqual(res.status_code, 201)
        data = res.json()
        req_id = data["request_id"]
        self.assertTrue(req_id.startswith("EMG"))
        self.assertEqual(data["section_id"], "SEC001")
        self.assertEqual(data["severity"], 5.0)
        self.assertEqual(data["description"], "Critical fishplate crack reported by driver of 12002 Shatabdi")

        # Verify queryable in general maintenance queue
        get_res = self.client.get(f"/api/v1/maintenance/{req_id}")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.json()["description"], "Critical fishplate crack reported by driver of 12002 Shatabdi")

        # Clean up created emergency test record to keep test counts isolated
        with SessionLocal() as db:
            db.query(MaintenanceRequest).filter(MaintenanceRequest.request_id == req_id).delete()
            db.commit()


    def test_03_block_status_approval(self):
        """Controller approves/rejects a generated block plan."""
        # Find or create a block to test
        with SessionLocal() as db:
            block = db.query(OptimizedBlock).first()
            if block:
                block_id = block.block_code
                res = self.client.patch(f"/api/v1/blocks/{block_id}/status", json={"status": "APPROVED"})
                self.assertEqual(res.status_code, 200)
                self.assertEqual(res.json()["status"], "APPROVED")

    def test_04_admin_health_diagnostics(self):
        """Admin health endpoint returns live component and database status."""
        res = self.client.get("/api/v1/admin/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("status", data)
        self.assertIn(data["backend"]["status"], ["HEALTHY", "ONLINE"])
        self.assertEqual(data["backend"]["healthy"], True)
        self.assertEqual(data["database"]["status"], "CONNECTED")
        self.assertEqual(data["database"]["healthy"], True)
        self.assertEqual(data["xgboost"]["status"], "LOADED")
        self.assertEqual(data["xgboost"]["healthy"], True)
        self.assertEqual(data["shap"]["status"], "AVAILABLE")
        self.assertEqual(data["shap"]["healthy"], True)
        self.assertEqual(data["cp_sat"]["status"], "AVAILABLE")
        self.assertEqual(data["cp_sat"]["healthy"], True)
        self.assertEqual(data["what_if"]["status"], "AVAILABLE")
        self.assertEqual(data["what_if"]["healthy"], True)
        self.assertEqual(data["ai_engine"]["status"], "XGBOOST_TRAINED_MODEL")
        self.assertGreaterEqual(data["data_counts"]["stations"], 18)
        self.assertGreaterEqual(data["data_counts"]["freight_movements"], 36)

    def test_05_admin_config_get_and_update(self):
        """Admin gets, updates, validates, and persists operational configuration."""
        res = self.client.get("/api/v1/admin/config")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("max_block_duration_hours", data)
        self.assertIn("corridor_speed_limit_kmh", data)

        # 1. Update valid config values
        update_payload = {
            "corridor_speed_limit_kmh": 140,
            "max_block_duration_hours": 3.5,
            "emergency_priority_multiplier": 1.8,
            "critical_freight_multiplier": 2.0,
            "dispatch_mode": "HYBRID_ASSIST",
            "auto_approval_threshold": 85.0,
        }
        post_res = self.client.post("/api/v1/admin/config", json=update_payload)
        self.assertEqual(post_res.status_code, 200)
        updated = post_res.json()
        self.assertEqual(updated["corridor_speed_limit_kmh"], 140)
        self.assertEqual(updated["max_block_duration_hours"], 3.5)
        self.assertEqual(updated["emergency_priority_multiplier"], 1.8)
        self.assertEqual(updated["critical_freight_multiplier"], 2.0)
        self.assertEqual(updated["dispatch_mode"], "HYBRID_ASSIST")
        self.assertEqual(updated["auto_approval_threshold"], 85.0)

        # 2. Verify persistence on fresh GET
        fresh_res = self.client.get("/api/v1/admin/config")
        self.assertEqual(fresh_res.status_code, 200)
        fresh_data = fresh_res.json()
        self.assertEqual(fresh_data["corridor_speed_limit_kmh"], 140)
        self.assertEqual(fresh_data["max_block_duration_hours"], 3.5)
        self.assertEqual(fresh_data["dispatch_mode"], "HYBRID_ASSIST")

        # 3. Test validation errors on invalid values
        invalid_speed = self.client.post("/api/v1/admin/config", json={"corridor_speed_limit_kmh": -50})
        self.assertEqual(invalid_speed.status_code, 422)

        invalid_mode = self.client.post("/api/v1/admin/config", json={"dispatch_mode": "NON_EXISTENT_MODE"})
        self.assertEqual(invalid_mode.status_code, 422)

        invalid_multiplier = self.client.post("/api/v1/admin/config", json={"emergency_priority_multiplier": -1.0})
        self.assertEqual(invalid_multiplier.status_code, 422)

        # 4. Reset to clean standard operational defaults
        reset_payload = {
            "corridor_speed_limit_kmh": 160,
            "max_block_duration_hours": 4.0,
            "emergency_priority_multiplier": 1.5,
            "critical_freight_multiplier": 1.5,
            "dispatch_mode": "AUTOMATIC_OPTIMIZATION",
            "auto_approval_threshold": 80.0,
        }
        reset_res = self.client.post("/api/v1/admin/config", json=reset_payload)
        self.assertEqual(reset_res.status_code, 200)
        self.assertEqual(reset_res.json()["corridor_speed_limit_kmh"], 160)


    def test_06_dashboard_action_required(self):
        """Dashboard returns action_required items for Controller Attention."""
        res = self.client.get("/api/v1/dashboard")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("action_required", data)
        self.assertGreaterEqual(len(data["action_required"]), 1)
        self.assertGreaterEqual(data["critical_high_requests"], 1)

    def test_07_admin_overview_and_data_health(self):
        """Admin overview returns live KPI counts, data health for 9 datasets, and quality checks."""
        res = self.client.get("/api/v1/admin/overview")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("status", data)
        self.assertTrue(data["database_connected"])
        
        # Verify 9 Mandatory KPI counts
        kpis = data["kpis"]
        self.assertEqual(kpis["stations"], 18)
        self.assertEqual(kpis["sections"], 17)
        self.assertEqual(kpis["assets"], 85)
        self.assertGreaterEqual(kpis["maintenance_requests"], 150)
        self.assertEqual(kpis["passenger_trains"], 24)
        self.assertEqual(kpis["freight_movements"], 36)
        self.assertEqual(kpis["maintenance_windows"], 408)
        self.assertEqual(kpis["traffic_windows"], 408)
        self.assertGreaterEqual(kpis["blocks"], 1)

        # Verify Data Health has all 9 datasets
        data_health = data["data_health"]
        self.assertEqual(len(data_health), 9)
        names = [item["dataset_name"] for item in data_health]
        self.assertIn("Stations", names)
        self.assertIn("Sections", names)
        self.assertIn("Assets", names)
        self.assertIn("Maintenance Requests", names)
        self.assertIn("Passenger / Service Trains", names)
        self.assertIn("Freight Planning Movements", names)
        self.assertIn("Maintenance Windows", names)
        self.assertIn("Traffic Windows", names)
        self.assertIn("Blocks", names)

        # Verify freight data is clearly labelled SIMULATED_BY_PLANRAIL
        freight_item = next(item for item in data_health if item["dataset_name"] == "Freight Planning Movements")
        self.assertEqual(freight_item["provenance"], "SIMULATED_BY_PLANRAIL")
        self.assertEqual(freight_item["count"], 36)

        # Verify Relational Quality checks
        quality_checks = data["quality_checks"]
        self.assertGreaterEqual(len(quality_checks), 4)
        for check in quality_checks:
            self.assertIn(check["status"], ("PASSED", "WARNING"))


    def test_08_admin_train_and_section_creation(self):
        """Admin can create new trains and railway sections with database persistence and validation."""
        from app.models.train import Train
        from app.models.section import RailwaySection

        # Initial cleanup if leftover
        with SessionLocal() as db:
            db.query(Train).filter(Train.train_number == "TEST99999").delete()
            db.query(RailwaySection).filter(RailwaySection.section_id == "TEST_SEC_999").delete()
            db.commit()

        try:
            # 1. Train Creation
            train_payload = {
                "train_number": "TEST99999",
                "train_name": "Delhi-Agra Rapid Express",
                "train_type": "EXPRESS",
                "origin_code": "NDLS",
                "destination_code": "AGC",
                "service_pattern": "DAILY",
            }
            create_train_res = self.client.post("/api/v1/trains", json=train_payload)
            self.assertEqual(create_train_res.status_code, 201)
            created_train = create_train_res.json()
            self.assertEqual(created_train["train_number"], "TEST99999")
            self.assertEqual(created_train["train_name"], "Delhi-Agra Rapid Express")

            # Verify retrieval via list and detail endpoints
            get_train_res = self.client.get("/api/v1/trains/TEST99999")
            self.assertEqual(get_train_res.status_code, 200)
            self.assertEqual(get_train_res.json()["origin_code"], "NDLS")

            list_trains_res = self.client.get("/api/v1/trains?page_size=100")
            self.assertEqual(list_trains_res.status_code, 200)
            train_numbers = [t["train_number"] for t in list_trains_res.json()["items"]]
            self.assertIn("TEST99999", train_numbers)

            # Duplicate train rejection
            dup_train_res = self.client.post("/api/v1/trains", json=train_payload)
            self.assertEqual(dup_train_res.status_code, 409)

            # 2. Section Creation
            section_payload = {
                "section_id": "TEST_SEC_999",
                "from_station_code": "NDLS",
                "to_station_code": "CSB",
                "distance_km": 2.1,
                "track_configuration": "DOUBLE",
                "electrification": "25kV AC",
                "traffic_class": "HEAVY",
            }
            create_sec_res = self.client.post("/api/v1/sections", json=section_payload)
            self.assertEqual(create_sec_res.status_code, 201)
            created_sec = create_sec_res.json()
            self.assertEqual(created_sec["section_id"], "TEST_SEC_999")
            self.assertEqual(created_sec["from_station_code"], "NDLS")
            self.assertEqual(created_sec["to_station_code"], "CSB")
            self.assertEqual(created_sec["distance_km"], 2.1)

            # Verify retrieval via list and detail endpoints
            get_sec_res = self.client.get("/api/v1/sections/TEST_SEC_999")
            self.assertEqual(get_sec_res.status_code, 200)
            self.assertEqual(get_sec_res.json()["from_station_code"], "NDLS")

            list_sec_res = self.client.get("/api/v1/sections?page_size=100")
            self.assertEqual(list_sec_res.status_code, 200)
            sec_ids = [s["section_id"] for s in list_sec_res.json()["items"]]
            self.assertIn("TEST_SEC_999", sec_ids)

            # Validation: Identical stations rejected
            invalid_pair_res = self.client.post("/api/v1/sections", json={
                "from_station_code": "NDLS",
                "to_station_code": "NDLS",
                "distance_km": 5.0,
            })
            self.assertEqual(invalid_pair_res.status_code, 400)

            # Validation: Non-existent station rejected
            invalid_station_res = self.client.post("/api/v1/sections", json={
                "from_station_code": "INVALID_STATION_CODE",
                "to_station_code": "NDLS",
                "distance_km": 5.0,
            })
            self.assertEqual(invalid_station_res.status_code, 400)

            # Validation: Duplicate section ID rejected
            dup_sec_res = self.client.post("/api/v1/sections", json=section_payload)
            self.assertEqual(dup_sec_res.status_code, 409)
        finally:
            # Clean up test records
            with SessionLocal() as db:
                db.query(Train).filter(Train.train_number == "TEST99999").delete()
                db.query(RailwaySection).filter(RailwaySection.section_id == "TEST_SEC_999").delete()
                db.commit()


if __name__ == "__main__":
    unittest.main()

