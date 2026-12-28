from typing import List, Tuple, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app.models.station import Station

class StationService:
    @staticmethod
    def get_stations(
        db: Session, page: int = 1, page_size: int = 20, search: Optional[str] = None
    ) -> Tuple[List[Station], int]:
        query = db.query(Station)
        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    Station.station_code.ilike(search_pattern),
                    Station.name.ilike(search_pattern)
                )
            )
        total = query.count()
        stations = query.order_by(Station.km_from_ndls.asc()).offset((page - 1) * page_size).limit(page_size).all()
        
        # Map internal 'name' field to 'station_name' schema compatibility
        for s in stations:
            if not getattr(s, 'station_name', None):
                setattr(s, 'station_name', s.name)
        return stations, total

    @staticmethod
    def get_station_by_id(db: Session, station_id: str) -> Optional[Station]:
        station = db.query(Station).filter(
            or_(Station.station_id == station_id, Station.station_code == station_id)
        ).first()
        if station and not getattr(station, 'station_name', None):
            setattr(station, 'station_name', station.name)
        return station

    @staticmethod
    def create_station(db: Session, payload) -> Station:
        import re
        code = payload.station_code.strip().upper()
        existing = db.query(Station).filter(Station.station_code == code).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "DUPLICATE_STATION_CODE", "message": f"Station with code '{code}' already exists."},
            )

        if payload.station_id and str(payload.station_id).strip():
            stn_id = payload.station_id.strip().upper()
        else:
            existing_stns = db.query(Station.station_id).all()
            stn_numbers = []
            for (s_id,) in existing_stns:
                m = re.match(r"^STN(\d+)$", s_id or "", re.IGNORECASE)
                if m:
                    stn_numbers.append(int(m.group(1)))
            next_num = max(stn_numbers) + 1 if stn_numbers else len(existing_stns) + 1
            stn_id = f"STN{next_num:03d}"

        if db.query(Station).filter(Station.station_id == stn_id).first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "DUPLICATE_STATION_ID", "message": f"Station with ID '{stn_id}' already exists."},
            )

        station = Station(
            station_id=stn_id,
            station_code=code,
            station_name=payload.station_name.strip(),
            latitude=float(payload.latitude),
            longitude=float(payload.longitude),
            km_from_ndls=float(payload.km_from_ndls) if payload.km_from_ndls is not None else 0.0,
            source_type=payload.source_type or "MANUAL_ADMIN",
            source_note="Admin registered terminal/station",
        )
        db.add(station)
        db.commit()
        db.refresh(station)
        if not getattr(station, 'station_name', None):
            setattr(station, 'station_name', station.name)
        return station

    @staticmethod
    def update_station(db: Session, station_id: str, payload) -> Station:
        station = db.query(Station).filter(
            or_(Station.station_id == station_id, Station.station_code == station_id)
        ).first()
        if not station:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "STATION_NOT_FOUND", "message": f"Station '{station_id}' not found."},
            )
        if payload.station_name is not None and str(payload.station_name).strip():
            station.station_name = payload.station_name.strip()
        if payload.latitude is not None:
            station.latitude = float(payload.latitude)
        if payload.longitude is not None:
            station.longitude = float(payload.longitude)
        if payload.km_from_ndls is not None:
            station.km_from_ndls = float(payload.km_from_ndls)

        db.commit()
        db.refresh(station)
        if not getattr(station, 'station_name', None):
            setattr(station, 'station_name', station.name)
        return station

    @staticmethod
    def delete_station(db: Session, station_id: str) -> bool:
        from app.models.section import RailwaySection
        from app.models.train import TrainSchedule

        station = db.query(Station).filter(
            or_(Station.station_id == station_id, Station.station_code == station_id)
        ).first()
        if not station:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "STATION_NOT_FOUND", "message": f"Station '{station_id}' not found."},
            )

        code = station.station_code
        sec_cnt = db.query(RailwaySection).filter(
            or_(RailwaySection.from_station_code == code, RailwaySection.to_station_code == code)
        ).count()
        if sec_cnt > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "DEPENDENT_RECORDS_EXIST", "message": f"Cannot delete station '{code}' because {sec_cnt} track sections start or terminate at this station."},
            )

        sched_cnt = db.query(TrainSchedule).filter(TrainSchedule.station_code == code).count()
        if sched_cnt > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "DEPENDENT_RECORDS_EXIST", "message": f"Cannot delete station '{code}' because {sched_cnt} train timetable stops reference it."},
            )

        db.delete(station)
        db.commit()
        return True
