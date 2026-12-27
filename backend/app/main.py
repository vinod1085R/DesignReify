from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.users import router as users_router
from app.api.auth import router as auth_router
from app.api.permissions import router as permissions_router
from app.api.registration import router as registration_router
from app.api.permission_requests import router as permission_requests_router
from app.api.project import router as projects_router
from app.api.accounting import router as accounting_router
from app.api.billing import router as billing_router
from app.api.dashboard import router as dashboard_router
from app.api.reports import router as reports_router

app = FastAPI(title="DesignReify API", description="Business Management Suite for DesignReify", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

app.include_router(auth_router)
app.include_router(permissions_router)
app.include_router(registration_router)
app.include_router(permission_requests_router)
app.include_router(users_router)
app.include_router(projects_router)
app.include_router(accounting_router)
app.include_router(billing_router)
app.include_router(dashboard_router)
app.include_router(reports_router)

@app.get("/")
def home():
    return {"success": True, "message": "Welcome to DesignReify API", "application": "DesignReify Business Management Suite"}

@app.get("/health")
def health_check():
    return {"status": "healthy", "backend": "running"}
