# Desktop Release Verification (V4.4.0)

- **Workflow File:** `.github/workflows/build-desktop-installers.yml`
- **Status:** `PENDING` *(binary installers `.exe` / `.dmg` are built in GitHub Actions, not inside this Linux web container).*
- **Auth Model:** RFC 8252 system-browser loopback Google OAuth handoff preserved.

## Pre-Release Verification Steps for Owner
1. Push V4.4.0 tag `v4.4.0` to GitHub after CI `verify` passes.
2. Confirm `.github/workflows/build-desktop-installers.yml` finishes cleanly for Windows (`.exe`) and macOS (`.dmg`).
3. Download generated artifacts, verify SHA-256 checksums, and test sign-in + offline editing + `.xlsx`/`.csv` import on a clean VM.
4. Keep code-signing certificates optional until commercial distribution (`CONFIG_REQUIRED`).
