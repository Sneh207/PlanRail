import re
from typing import List, Tuple, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.models.section import RailwaySection
from app.models.station import Station
from app.schemas import SectionCreateRequest

class SectionService:
    @staticmethod
    def get_sections(db: Session, page: int = 1, page_size: int = 20) -> Tuple[List[RailwaySection], int]:
        query = db.query(RailwaySection)
        total = query.count()
        sections = query.order_by(RailwaySection.section_id.asc()).offset((page - 1) * page_size).limit(page_size).all()
        return sections, total

    @staticmethod
    def get_section_by_id(db: Session, section_id: str) -> Optional[RailwaySection]:
        return db.query(RailwaySection).filter(
            or_(RailwaySection.section_id == section_id, RailwaySection.from_station_code == section_id)
        ).first()

    @staticmethod
    def create_section(db: Session, payload: SectionCreateRequest) -> RailwaySection:
        """Creates and persists a new corridor railway section."""
        from_code = payload.from_station_code.strip().upper()
        to_code = payload.to_station_code.strip().upper()

        if from_code == to_code:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "INVALID_STATION_PAIR", "message": "Start station and end station cannot be identical."},
            )

        # Validate start and end station existence in database
        from_station = db.query(Station).filter(Station.station_code == from_code).first()
        if not from_station:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "STATION_NOT_FOUND", "message": f"Start station '{from_code}' not found in database."},
            )

        to_station = db.query(Station).filter(Station.station_code == to_code).first()
        if not to_station:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "STATION_NOT_FOUND", "message": f"End station '{to_code}' not found in database."},
            )

        # Determine section_id
        if payload.section_id and payload.section_id.strip():
            sec_id = payload.section_id.strip()
        else:
            # Auto-generate next SEC### ID
            existing_sections = db.query(RailwaySection.section_id).all()
            sec_numbers = []
            for (s_id,) in existing_sections:
                m = re.match(r"^SEC(\d+)$", s_id, re.IGNORECASE)
                if m:
                    sec_numbers.append(int(m.group(1)))
            next_num = max(sec_numbers) + 1 if sec_numbers else len(existing_sections) + 1
            sec_id = f"SEC{next_num:03d}"

        # Check section_id collision
        existing_sec = db.query(RailwaySection).filter(RailwaySection.section_id == sec_id).first()
        if existing_sec:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "DUPLICATE_SECTION_ID", "message": f"Railway section with ID '{sec_id}' already exists."},
            )

        section = RailwaySection(
            section_id=sec_id,
            from_station_code=from_station.station_code,
            to_station_code=to_station.station_code,
            from_station_name=from_station.station_name,
            to_station_name=to_station.station_name,
            distance_km=float(payload.distance_km),
            track_configuration=payload.track_configuration.strip().upper() if payload.track_configuration else "DOUBLE",
            electrification=payload.electrification.strip() if payload.electrification else "25kV AC",
            traffic_class=payload.traffic_class.strip().upper() if payload.traffic_class else "HEAVY",
        )
        db.add(section)
        db.commit()
        db.refresh(section)
        return section

    @staticmethod
    def update_section(db: Session, section_id: str, payload) -> RailwaySection:
        """Updates an existing corridor railway section."""
        section = db.query(RailwaySection).filter(RailwaySection.section_id == section_id).first()
        if not section:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "SECTION_NOT_FOUND", "message": f"Railway Section '{section_id}' not found."},
            )

        if payload.from_station_code is not None and str(payload.from_station_code).strip():
            from_code = payload.from_station_code.strip().upper()
            from_station = db.query(Station).filter(Station.station_code == from_code).first()
            if not from_station:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "STATION_NOT_FOUND", "message": f"Start station '{from_code}' not found in database."},
                )
            section.from_station_code = from_station.station_code
            section.from_station_name = from_station.station_name

        if payload.to_station_code is not None and str(payload.to_station_code).strip():
            to_code = payload.to_station_code.strip().upper()
            to_station = db.query(Station).filter(Station.station_code == to_code).first()
            if not to_station:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "STATION_NOT_FOUND", "message": f"End station '{to_code}' not found in database."},
                )
            section.to_station_code = to_station.station_code
            section.to_station_name = to_station.station_name

        if section.from_station_code == section.to_station_code:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "INVALID_STATION_PAIR", "message": "Start station and end station cannot be identical."},
            )

        if payload.distance_km is not None and payload.distance_km > 0:
            section.distance_km = float(payload.distance_km)
        if payload.track_configuration is not None:
            section.track_configuration = payload.track_configuration.strip().upper()
        if payload.electrification is not None:
            section.electrification = payload.electrification.strip()
        if payload.traffic_class is not None:
            section.traffic_class = payload.traffic_class.strip().upper()

        db.commit()
        db.refresh(section)
        return section

    @staticmethod
    def delete_section(db: Session, section_id: str) -> bool:
        """Safely deletes an unreferenced section."""
        from app.models.asset import Asset
        from app.models.maintenance import MaintenanceRequest

        section = db.query(RailwaySection).filter(RailwaySection.section_id == section_id).first()
        if not section:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "SECTION_NOT_FOUND", "message": f"Railway Section '{section_id}' not found."},
            )

        assets_cnt = db.query(Asset).filter(Asset.section_id == section_id).count()
        if assets_cnt > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "DEPENDENT_RECORDS_EXIST", "message": f"Cannot delete section '{section_id}' because {assets_cnt} track assets are registered on it."},
            )
        reqs_cnt = db.query(MaintenanceRequest).filter(MaintenanceRequest.section_id == section_id).count()
        if reqs_cnt > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "DEPENDENT_RECORDS_EXIST", "message": f"Cannot delete section '{section_id}' because {reqs_cnt} maintenance requests reference it."},
            )

        db.delete(section)
        db.commit()
        return True


