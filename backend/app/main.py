from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi_offline import FastAPIOffline
from starlette.middleware.trustedhost import TrustedHostMiddleware
from sqlalchemy import text

from . import adaptive, audio, auth, cards, chat, content, documents, exam, exchange, jobs, maps, notebooks, quiz, repair, summaries, summarizer, viva, voice
from .config import Settings
from . import academic, demonstration, insights, privacy
from .limits import RequestLimits
from .database import Database, initialize_database, make_engine


def create_app(settings: Settings | None = None) -> FastAPI:
    def advanced_only(request: Request):
        if not request.app.state.settings.advanced_features:
            raise HTTPException(404, "Feature unavailable in the academic edition.")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = settings or Settings()
        if not app.state.settings.advanced_features:
            app.state.settings = app.state.settings.model_copy(update={"ollama_enabled": False})
        engine = make_engine(app.state.settings)
        app.state.engine = engine
        try:
            initialize_database(engine)
            if not app.state.settings.advanced_features:
                yield
            else:
                with jobs.running_queue(engine, app.state.settings) as queue:
                    app.state.queue = queue
                    yield
        finally:
            engine.dispose()

    api = FastAPIOffline(
        title="NUKTA Academic · Intelligent AI Study Assistant",
        version="1.0.0",
        lifespan=lifespan,
        swagger_ui_parameters={"validatorUrl": None},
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
        if request.url.path in {"/docs", "/redoc"}:
            # ReDoc tries to load a remote logo even with its bundle installed locally.
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; script-src 'self' 'unsafe-inline'; "
                "style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self' blob:"
            )
        return response

    @api.exception_handler(RequestValidationError)
    async def invalid_input(_request: Request, error: RequestValidationError):
        # Never echo rejected passwords or raw request bodies back to the client.
        first = error.errors()[0]
        message = first["msg"].removeprefix("Value error, ")
        if first["loc"][-1] == "email":
            message = "Enter a valid email address."
        elif first["loc"][-1] == "file":
            message = "Choose a PDF, DOCX, or TXT file to upload."
        return JSONResponse({"detail": message}, status_code=422)

    @api.get("/api/health", tags=["Health"])
    def health(db: Database):
        db.execute(text("SELECT 1"))
        return {"status": "ok"}

    api.include_router(auth.router)
    api.include_router(academic.router)
    api.include_router(privacy.router)
    api.include_router(documents.router)
    api.include_router(summarizer.router)
    api.include_router(summaries.router)
    advanced = [Depends(advanced_only)]
    api.include_router(jobs.router, dependencies=advanced)
    api.include_router(notebooks.router)
    api.include_router(chat.router)
    api.include_router(repair.router)
    api.include_router(adaptive.router)
    api.include_router(exam.router, dependencies=advanced)
    api.include_router(quiz.router)
    api.include_router(cards.router)
    for router in (viva.router, audio.router, voice.router, content.router,
                   maps.router, exchange.router, insights.router):
        api.include_router(router, dependencies=advanced)
    api.include_router(demonstration.router)
    return api


app = create_app()
