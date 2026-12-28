from typing import List, Tuple, Optional
from datetime import datetime, time
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.train import Train, TrainSchedule
from app.schemas import TrainCreateRequest

class TrainService:
    @staticmethod
    def get_trains(
        db: Session, page: int = 1, page_size: int = 20, train_type: Optional[str] = None
    ) -> Tuple[List[Train], int]:
        query = db.query(Train)
        if train_type:
            query = query.filter(Train.train_type == train_type)
        total = query.count()
        trains = query.order_by(Train.train_number.asc()).offset((page - 1) * page_size).limit(page_size).all()
        return trains, total

    @staticmethod
    def get_train_by_number(db: Session, train_number: str) -> Optional[Train]:
        return db.query(Train).filter(Train.train_number == train_number).first()

    @staticmethod
    def create_train(db: Session, payload: TrainCreateRequest) -> Train:
        """Creates and persists a new corridor train service."""
        train_num = payload.train_number.strip()
        existing = db.query(Train).filter(Train.train_number == train_num).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"code": "DUPLICATE_TRAIN_NUMBER", "message": f"Train with number '{train_num}' already exists."},
            )

        train = Train(
            train_number=train_num,
            train_name=payload.train_name.strip(),
            train_type=payload.train_type.strip().upper(),
            origin_code=payload.origin_code.strip().upper() if payload.origin_code else None,
            destination_code=payload.destination_code.strip().upper() if payload.destination_code else None,
            service_pattern=payload.service_pattern.strip().upper() if payload.service_pattern else "DAILY",
            is_synthetic_schedule=False,
        )
        db.add(train)
        db.commit()
        db.refresh(train)
        return train

    @staticmethod
    def get_train_schedule(db: Session, train_number: str) -> List[dict]:

        schedules = (
            db.query(TrainSchedule)
            .filter(TrainSchedule.train_number == train_number)
            .order_by(TrainSchedule.sequence.asc())
            .all()
        )
        results = []
        for s in schedules:
            arr_time = None
            if s.arrival_time:
                try:
                    parts = [int(p) for p in s.arrival_time.split(":")]
                    arr_time = time(parts[0], parts[1], parts[2] if len(parts) > 2 else 0)
                except Exception:
                    arr_time = None
            dep_time = None
            if s.departure_time:
                try:
                    parts = [int(p) for p in s.departure_time.split(":")]
                    dep_time = time(parts[0], parts[1], parts[2] if len(parts) > 2 else 0)
                except Exception:
                    dep_time = None

            results.append({
                "schedule_id": s.schedule_id,
                "train_number": s.train_number,
                "station_code": s.station_code,
                "station_name": s.station_name,
                "arrival_time": arr_time,
                "departure_time": dep_time,
                "day_number": s.day,
                "sequence": s.sequence,
            })
        return results

    @staticmethod
    def update_train(db: Session, train_number: str, payload) -> Train:
        train = db.query(Train).filter(Train.train_number == train_number).first()
        if not train:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "TRAIN_NOT_FOUND", "message": f"Train '{train_number}' not found."},
            )
        if payload.train_name is not None and str(payload.train_name).strip():
            train.train_name = payload.train_name.strip()
        if payload.train_type is not None and str(payload.train_type).strip():
            train.train_type = payload.train_type.strip().upper()
        if payload.origin_code is not None:
            train.origin_code = payload.origin_code.strip().upper() if payload.origin_code else None
        if payload.destination_code is not None:
            train.destination_code = payload.destination_code.strip().upper() if payload.destination_code else None
        if payload.service_pattern is not None:
            train.service_pattern = payload.service_pattern.strip().upper() if payload.service_pattern else "DAILY"

        db.commit()
        db.refresh(train)
        return train

    @staticmethod
    def delete_train(db: Session, train_number: str) -> bool:
        train = db.query(Train).filter(Train.train_number == train_number).first()
        if not train:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "TRAIN_NOT_FOUND", "message": f"Train '{train_number}' not found."},
            )
        # Check dependencies: train_schedules
        schedules_count = db.query(TrainSchedule).filter(TrainSchedule.train_number == train_number).count()
        if schedules_count > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "DEPENDENT_RECORDS_EXIST",
                    "message": f"Cannot delete train '{train_number}' with {schedules_count} associated timetable stops. Update train details instead.",
                },
            )
        db.delete(train)
        db.commit()
        return True
