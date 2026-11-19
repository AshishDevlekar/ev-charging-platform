from fastapi import FastAPI

app = FastAPI(title="EV AI Service")


@app.get("/health")
def health():
    return {"status": "ok"}