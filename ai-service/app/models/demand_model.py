from datetime import datetime, timedelta

import numpy as np
from sklearn.ensemble import GradientBoostingRegressor

WEEKS_OF_HISTORY = 12


def _pattern(hour: np.ndarray, dow: np.ndarray) -> np.ndarray:
    """The 'real world' we pretend to observe: commute peaks on weekdays, midday on weekends."""
    morning = np.exp(-((hour - 9) ** 2) / 4.0)
    evening = np.exp(-((hour - 18.5) ** 2) / 5.0)
    midday = np.exp(-((hour - 13) ** 2) / 12.0)
    weekday = 0.10 + 0.45 * morning + 0.60 * evening + 0.20 * midday
    weekend = 0.08 + 0.55 * midday + 0.15 * evening
    return np.clip(np.where(dow >= 5, weekend, weekday), 0.0, 1.0)


def _features(hour: np.ndarray, dow: np.ndarray) -> np.ndarray:
    return np.column_stack([hour, dow, (dow >= 5).astype(int)])


class DemandModel:
    name = "GradientBoostingRegressor"
    trained_on = f"synthetic hourly data, {WEEKS_OF_HISTORY} weeks (replace with charging_sessions history)"

    def __init__(self) -> None:
        rng = np.random.default_rng(42)  # fixed seed: same model every start
        t = np.arange(24 * 7 * WEEKS_OF_HISTORY)
        hour, dow = t % 24, (t // 24) % 7
        y = _pattern(hour, dow) + rng.normal(0, 0.05, size=t.shape)
        self._model = GradientBoostingRegressor(random_state=42)
        self._model.fit(_features(hour, dow), np.clip(y, 0, 1))

    def predict(self, start: datetime, hours: int) -> list[tuple[datetime, float]]:
        # Predict for the top of each hour, using the hour and weekday of the datetime given
        first = start.replace(minute=0, second=0, microsecond=0)
        times = [first + timedelta(hours=i) for i in range(hours)]
        hour = np.array([t.hour for t in times])
        dow = np.array([t.weekday() for t in times])
        preds = np.clip(self._model.predict(_features(hour, dow)), 0.0, 1.0)
        return list(zip(times, (round(float(p), 3) for p in preds)))


model = DemandModel()  # trained once, when the service starts