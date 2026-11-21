from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class HourlyDemand(BaseModel):
    at: datetime
    utilization: float  # 0.0 = empty, 1.0 = every charger busy
    level: Literal["LOW", "MEDIUM", "HIGH"]


class BestWindow(BaseModel):
    start: datetime
    end: datetime
    avg_utilization: float


class DemandForecast(BaseModel):
    model: str
    trained_on: str
    forecast: list[HourlyDemand]
    best_window: BestWindow | None