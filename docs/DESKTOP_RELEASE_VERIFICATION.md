# Desktop Release Verification (V4.6.0)

- **CI Workflow:** `.github/workflows/build-desktop-installers.yml` + `scripts/generate-installers.mjs`.
- **Artifact Distinction:**
  - **Windows `.exe` / macOS `.dmg`:** standalone wrappers generated in GitHub Actions desktop workflow (**PENDING** artifact verification after push).
  - **PWA:** browser-installable web app via Vite PWA manifest + Service Worker `v460`.
  - **iOS Profile:** Safari home-screen / mobile web experience (distinct from App Store native binary).
- Checksum verification and code-signing certificates are owner-managed during official release distribution.
