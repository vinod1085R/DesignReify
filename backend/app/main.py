from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.permissions import router as permissions_router


app = FastAPI(
    title="DesignReify API",
    description="Business Management Suite for DesignReify",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(permissions_router)


@app.get("/")
def home():
    return {
        "success": True,
        "message": "Welcome to DesignReify API",
        "application": "DesignReify Business Management Suite",
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "backend": "running",
    }