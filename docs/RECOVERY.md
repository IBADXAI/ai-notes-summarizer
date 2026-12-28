# Recovering a local NUKTA account

Passwords and recovery codes belong to one local database. Check the workspace code shown on the login screen against the launcher window. A newly extracted copy has its own database. Use the updated launcher for every workspace you upgrade.

## Save or replace your code

When you register, save the one-use code shown on screen in a password manager or another private place away from the project folder. You can select the text and copy it. Avoid screenshots or shared clipboards. The app does not keep a readable copy.

If you can sign in, open **Recovery code** on the dashboard. Enter your current password, select **Generate recovery code** and save the result. This works for an account created before recovery was added. Replacing a code immediately invalidates the old one.

## If you forget your password

1. Choose **Forgot password?** on the login screen. Enter your registered email and the saved recovery code. Capitalisation, spaces and hyphens in the code are ignored.
2. Enter a different password twice. Use at least eight characters and no more than 72 UTF-8 bytes. Passwords preserve case and spaces.
3. Select **Reset password**. On success, save the new code, choose **Continue to login** and sign in again. The previous code and all active sessions for that account are invalid. Your notes and documents remain in place.

No message is sent by email. A saved offline code lasts until replaced or used. A code issued by a Windows administrator expires after 15 minutes. If the code is rejected, check the workspace and use the most recent one. After repeated failed attempts, wait a minute before trying again.

## Administrator assistance for a missing or lost code

Use this only on a trusted local installation. A Windows administrator has control over local files and is part of the trust model. The browser has no administrator endpoint. A person who knows only the email cannot request a valid code.

1. The administrator must establish ownership independently, for example in person using an institutional record that links the student to the account. If ownership cannot be verified, stop. The program cannot verify that record automatically.
2. In the normal user account, start this release once, note the exact database path and workspace code, and stop the launcher with Ctrl+C. Close older copies accessing that database. Keep a verified private backup. Never run an untrusted checkout or virtual environment as administrator.
3. Open PowerShell **as Administrator** in the trusted project root. For that project's normal workspace, run the following commands. For a separate workspace supply its full, existing database path instead of `$db`.

```powershell
$db = (Resolve-Path .\backend\notes.db).Path
Push-Location backend
.\.venv\Scripts\python.exe -m app.recovery --database "$db"
Pop-Location
```

4. Compare the path and workspace code printed by the command with the owner's launcher. Enter the registered email privately and type `VERIFIED` only after completing the checks. This replaces the previous code. The command never sets the password. A normal, non-elevated or redirected console is refused.
5. Give the temporary code directly to the owner in private and close the elevated console. The owner should reopen NUKTA normally on that same workspace, use **Forgot password?** within 15 minutes and save the replacement code. If time runs out the administrator must repeat the verification.

Use `.venv-academic` instead of `.venv` only if the launcher selected that fallback. Use the original workspace settings. Never type the password or a recovery code into a shell command, ticket or Git commit.

## Implementation and limits

The database migration from version 14 to 15 takes a SQLite snapshot and adds a table keyed by user ID. There is no bulk password reset. The generator uses 16 random bytes, formatted as eight groups of four hexadecimal characters. Only the SHA-256 digest and optional expiry are stored. Verification, bcrypt replacement, code rotation and session revocation occur under one SQLite write transaction. Failed requests receive generic account/code errors and are rate limited by the local server.

A database backup contains historical account and session state. Restoring it can restore old credentials and code digests. Keep backups private and rotate codes after recovery. SQLite is not encrypted by the application. The recovery design follows the offline recovery and reset guidance in [OWASP's Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) and the saved recovery code discussion in [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html). No formal certification is claimed.
