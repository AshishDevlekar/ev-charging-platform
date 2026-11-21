from fastapi import FastAPI

from app.api import demand

app = FastAPI(title="EV AI Service", version="1.0.0")
app.include_router(demand.router)


@app.get("/health")
def health():
    return {"status": "ok"}