# ADR-005: AI as a separate Python service

**Status:** accepted

**Context:** The ML ecosystem is Python. The core platform is Node.

**Decision:** A FastAPI service with a typed HTTP contract. The backend calls it with a 2 second timeout and returns a fallback if it fails.

**Consequences:** Either side can be deployed and scaled alone. The AI service is optional, so its failure never breaks a page. The model is trained on synthetic data for now, and the API response says so.