from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Query

from app.models.demand_model import model
from app.schemas.demand import BestWindow, DemandForecast, HourlyDemand

router = APIRouter(prefix="/predict", tags=["demand"])

IST = timezone(timedelta(hours=5, minutes=30))
WINDOW_HOURS = 2


def _level(u: float) -> str:
    return "LOW" if u < 0.3 else "MEDIUM" if u < 0.6 else "HIGH"


@router.get("/demand", response_model=DemandForecast)
def demand(
    hours: int = Query(24, ge=1, le=72, description="How many hours ahead"),
    start: datetime | None = Query(None, description="Local start time, defaults to now in IST"),
) -> DemandForecast:
    start = start or datetime.now(IST)
    points = model.predict(start, hours)
    forecast = [HourlyDemand(at=t, utilization=u, level=_level(u)) for t, u in points]

    # the calmest 2-hour stretch, found with a sliding window
    best = None
    if len(points) >= WINDOW_HOURS:
        scores = [
            sum(u for _, u in points[i : i + WINDOW_HOURS]) / WINDOW_HOURS
            for i in range(len(points) - WINDOW_HOURS + 1)
        ]
        i = min(range(len(scores)), key=scores.__getitem__)
        best = BestWindow(
            start=points[i][0],
            end=points[i][0] + timedelta(hours=WINDOW_HOURS),
            avg_utilization=round(scores[i], 3),
        )

    return DemandForecast(
        model=model.name,
        trained_on=model.trained_on,
        forecast=forecast,
        best_window=best,
    )