# Developer guide

The [academic architecture](ACADEMIC_ARCHITECTURE.md) describes the runtime. The university interface starts in frontend/src/AcademicDashboard.tsx. It reuses notebooks, document preview, summary views, retrieval, card review, account controls and the English encoding pipeline. The backend has the same SQLite revision 14 as the parent checkpoint.

- **Source and inference** use backend/app/documents.py, ingestion.py, notebooks.py, summarizer.py, repair.py and adaptive.py.
- **Quizzes and audio** use backend/app/academic.py, quiz.py, narration.py and the original owner dependencies.
- **Startup** uses START_NUKTA.bat and app.academic_start. The browser and API share one loopback origin. The manual path is in the README.
- **Testing** uses the [final ledger](FINAL_TEST_REPORT.md). Development-only regression fixtures opt into earlier interfaces through NUKTA_TEST_FULL=1. The default Playwright config selects the academic journey.
- **Development history** is preserved on the original local main branch, plus advanced-preserved-2026 at 8cac220. The academic branch uses default-denied route dependencies for deferred modules. ADVANCED_FEATURES and VITE_NUKTA_FULL_WORKSPACE enable the earlier workspace for local regression work.

Existing imported text does not change at startup. Earlier Ask notes remain unlinked where their source notebook cannot be verified. Downloaded artifacts and independent copies keep their own lifetimes.
