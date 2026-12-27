# Local security and privacy

## Who can see what

Use one trusted Windows profile and loopback only. Each signed-in learner has separate API access to notebooks and study records. An administrator or anyone able to read the database, configuration, backup, temporary exports or local browser profile is outside this boundary. SQLite and ZIP exports are unencrypted. The app has no hosted recovery, telemetry endpoint or automatic model installation. Keep the data folder outside sync clients and protect the drive and backup media. Use the sample for demonstrations.

## Controls in the app

In Academic v1.0, use **Account** for personal export, session revocation and account deletion. Use **My Documents**, **Ask Nukta** and **Study Tools** to remove sources, chats or quiz history. Audio Notes renders a disposable response. Manage any MP3s you downloaded through the file manager. Sharing and the earlier saved audio library are development features.

- In **My Notebooks**, select sources and use Remove. Review the list of dependent study records before confirming. Separately saved notes and queued copies have independent lifetimes.
- **Ask Nukta** deletes a conversation. **Audio Studio** deletes a recording with its chapters and positions. **Learning Insights** clears opt-in listening records. A downloaded file stays on disk.
- Under **Exam Intelligence**, reset quiz history per notebook to clear attempts, any current quiz and the computed profile. Cards linked to deleted attempts also disappear. Review schedules have a separate reset under **Flashcards**. Existing viva sessions can be erased in the development interface or as part of account deletion.
- In **Settings**, enter your current password and check the acknowledgement for each account action. Cancel before submission. Sign out other sessions to invalidate their database entries. Pages already displayed may remain visible until the next session check.
- Export creates a ZIP with an account file, JSON Lines records and MP3 files named by recording and track number. It includes personal notes, retained passages, job inputs, study evidence and decisions. It omits authentication secrets, session records and blocked or withdrawn pack bodies. It is a personal copy. Application recovery requires a SQLite backup.
- Withdraw contributions to revoke all your currently approved packs here. Revocation retains a digest of each exact pack and blocks its import or display in this installation. Future contributions require fresh approval. Files outside this database remain independent. Manually inspect proposed shared text for identifying details and permission to share it.
- Delete account withdraws contributions and removes local rows and sessions in one transaction. The database retains the highest allocated account number so subsequent learners cannot inherit old browser preferences. Deletion cannot retract downloads or change existing backups. An older restored database may revive accounts and contributions. Browser-wide theme and motion preferences remain.

## Implementation review

|Area|Implemented control|Residual work|
|---|---|---|
|Authentication|bcrypt with a 72-byte ceiling, generic login failure, signed cookie restricted to /api, HttpOnly and SameSite Strict. Session lookup checks database expiry and revocation. Normal lifetime is 12 hours and remember-me lasts 30 days.|Local HTTP has Secure disabled. Bind only to 127.0.0.1. Cookie scope spans ports on a host. Do not run untrusted local services.|
|Requests|Host allowlist, exact origin for browser mutations, same-site cross-origin and cross-site write rejection, no cross-origin sharing. Server rejects oversized declared or streamed requests. Auth and privacy share 12 failed or pending attempts per rolling minute in one process.|Non-browser tools can omit Origin. Local denial of service remains possible. Limits reset on restart.|
|Documents|10 MiB file reads, archive expansion limit 50 MiB, part counts, explicit PPTX slide references and XML limits, image dimension caps, bounded OCR and WAV tools. Upload names never select output paths. Code is plain text.|Native parsers run on the local machine. Avoid untrusted files. Process isolation and adversarial parser testing remain open.|
|Ownership|Authenticated owner or notebook parent required for records, evidence, vectors, downloads and moderation. Owner-scoped queries for ZIP contents. Foreign keys and delete triggers remove dependencies.|No protection against direct database modification. A large export needs local free space and browser memory.|
|Processing|No raw microphone retention by default. Temporary audio uses scoped files. One heavy operation at a time. Jobs expire according to local settings. Untrusted model output is restricted to validated data. React renders text. Local model transport checks installed GGUF metadata at a fixed loopback host.|Source claims can still be wrong. Model grounding does not establish truth. An administrator must control the installed engine, voice tools and any network permissions.|
|Logs|No request-body logging, SQL parameter hiding, validation messages omit raw rejected input, private responses marked no-store. Use Uvicorn with --no-access-log.|Unexpected crashes, browser developer tools, OS swap and third-party local tools may retain details. Never put secrets or document text in a URL.|

## Backup and recovery

With the application stopped, use the virtual environment in backend. Use a trusted private folder and new destination names. The backup includes every account, password hash and active session. Protect it accordingly.

```powershell
$private = Join-Path $env:LOCALAPPDATA 'Nukta\Private'
.\.venv\Scripts\python.exe -m app.backup backup .\notes.db "$private\copy.db"
.\.venv\Scripts\python.exe -m app.backup restore "$private\copy.db" "$private\restored.db"
$env:DATABASE_PATH = "$private\restored.db"
$env:OLLAMA_ENABLED = 'false'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

The CLI uses SQLite backup and checks schema version, integrity and foreign keys. Publication requires a filesystem supporting hard links. Existing files are preserved. Inspect login, records and media before adopting the restored location. Set a fresh signing secret for recovery to invalidate saved session cookies. Keep prior backups until recovery is verified, then decide their retention separately. A backup is generated before schema changes. No automated deletion of private backups is performed.

## Verification boundary

See tests/test_api.py, test_privacy.py, test_storage_jobs.py and resource-specific suites in backend. Chrome tests cover confirmation, cancellation, password errors, a download and synthetic account erasure. This is an implementation review for an offline student demonstration. Independent review, dependency and distribution checks are still needed.
