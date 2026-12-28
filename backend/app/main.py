from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy import text

from . import academic, adaptive, auth, cards, documents, notebooks, quiz, summaries, summarizer
from .config import Settings
from .limits import RequestLimits
from .database import Database, initialize_database, make_engine


def create_app(settings: Settings | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = settings or Settings()
        engine = make_engine(app.state.settings)
        app.state.engine = engine
        try:
            initialize_database(engine)
            yield
        finally:
            engine.dispose()

    api = FastAPI(
        title="NUKTA Academic · Intelligent AI Study Assistant",
        version="1.0.0",
        lifespan=lifespan,
        docs_url=None, redoc_url=None, openapi_url=None,
    )

    api.add_middleware(RequestLimits)
    api.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])

    @api.middleware("http")
    async def same_origin(request: Request, call_next):
        # Vite proxies /api with the original Host. CLI clients may omit Origin.
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            origin = request.headers.get("origin")
            if (origin and origin != f"{request.url.scheme}://{request.url.netloc}") or (
                request.headers.get("sec-fetch-site") in {"cross-site", "same-site"}
            ):
                return JSONResponse({"detail": "Cross-origin request denied."}, status_code=403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    @api.exception_handler(RequestValidationError)
    async def invalid_input(_request: Request, error: RequestValidationError):
        # Never echo rejected passwords or raw request bodies back to the client.
        first = error.errors()[0]
        message = first["msg"].removeprefix("Value error, ")
        if first["loc"][-1] == "email":
            message = "Enter a valid email address."
        elif first["loc"][-1] == "code":
            message = "Enter your offline recovery code."
        elif first["loc"][-1] == "file":
            message = "Choose a PDF, DOCX, or TXT file to upload."
        return JSONResponse({"detail": message}, status_code=422)

    @api.get("/api/health", tags=["Health"])
    def health(db: Database):
        db.execute(text("SELECT 1"))
        return {"status": "ok"}

    for module in (auth, academic, documents, notebooks, summarizer, adaptive, summaries, quiz, cards):
        api.include_router(module.router)
    return api


app = create_app()
