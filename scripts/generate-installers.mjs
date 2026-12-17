import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_DIR = path.join(PUBLIC_DIR, 'installers');
const APP_URL = 'https://www.vinaoffice.asia';

function buildIcoFromPngBuffers(entries) {
  const count = entries.length;
  const headerSize = 6 + count * 16;
  let totalSize = headerSize;
  for (const e of entries) totalSize += e.png.byteLength;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, count, true);

  let offset = headerSize;
  for (let i = 0; i < count; i++) {
    const { width, height, png } = entries[i];
    const dirOffset = 6 + i * 16;
    view.setUint8(dirOffset + 0, width >= 256 ? 0 : width);
    view.setUint8(dirOffset + 1, height >= 256 ? 0 : height);
    view.setUint8(dirOffset + 2, 0);
    view.setUint8(dirOffset + 3, 0);
    view.setUint16(dirOffset + 4, 1, true);
    view.setUint16(dirOffset + 6, 32, true);
    view.setUint32(dirOffset + 8, png.byteLength, true);
    view.setUint32(dirOffset + 12, offset, true);
    bytes.set(png, offset);
    offset += png.byteLength;
  }
  return bytes;
}

function buildIosMobileConfigXml(appUrl, iconBase64) {
  const formattedIcon = iconBase64.replace(/(.{76})/g, '$1\n        ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>Icon</key>
      <data>
        ${formattedIcon}
      </data>
      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>VinaOffice AI</string>
      <key>PayloadDescription</key>
      <string>Biểu tượng và lối tắt toàn màn hình VinaOffice AI — tự động cập nhật từ web không cần cài lại.</string>
      <key>PayloadDisplayName</key>
      <string>VinaOffice AI Web Clip</string>
      <key>PayloadIdentifier</key>
      <string>asia.vinaoffice.webclip.main</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>8F3B5D9E-4C12-4A81-9E72-5C31A094B102</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${appUrl}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Cài đặt biểu tượng ứng dụng VinaOffice AI lên Màn hình chính iPhone / iPad (tự cập nhật tự động theo GitHub &amp; Web).</string>
  <key>PayloadDisplayName</key>
  <string>VinaOffice AI (iOS / iPadOS)</string>
  <key>PayloadIdentifier</key>
  <string>asia.vinaoffice.profile.ios</string>
  <key>PayloadOrganization</key>
  <string>VinaOffice AI (vinaoffice.asia)</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>2A94F1C0-7B68-4E33-B219-6E0C4D11F801</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

function buildWindowsInstallBat(appUrl) {
  return [
    '@echo off',
    'chcp 65001 >nul',
    'title Cai dat VinaOffice AI cho Windows',
    'echo ========================================================',
    'echo   CAI DAT VINAOFFICE AI - WINDOWS (ICON + SHORTCUT)',
    'echo   Tu dong cap nhat khi GitHub deploy - Khong can cai lai',
    'echo ========================================================',
    'echo.',
    'set "APP_NAME=VinaOffice AI"',
    `set "APP_URL=${appUrl}"`,
    'set "INSTALL_DIR=%LOCALAPPDATA%\\VinaOfficeAI"',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    'copy /Y "%~dp0VinaOffice.ico" "%INSTALL_DIR%\\VinaOffice.ico" >nul',
    '',
    'set "BROWSER="',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%LOCALAPPDATA%\\CocCoc\\Browser\\Application\\browser.exe" set "BROWSER=%LOCALAPPDATA%\\CocCoc\\Browser\\Application\\browser.exe"',
    '',
    'if not defined BROWSER (',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath(\'Desktop\') + \'\\VinaOffice AI.lnk\'); $s.TargetPath=\'%APP_URL%\'; $s.IconLocation=\'%INSTALL_DIR%\\VinaOffice.ico,0\'; $s.Save()"',
    ') else (',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command ^',
    '    "$ws = New-Object -ComObject WScript.Shell; ^',
    '     $desk = [Environment]::GetFolderPath(\'Desktop\') + \'\\VinaOffice AI.lnk\'; ^',
    '     $s1 = $ws.CreateShortcut($desk); ^',
    '     $s1.TargetPath = $env:BROWSER; ^',
    '     $s1.Arguments = \'--app=\' + $env:APP_URL; ^',
    '     $s1.WorkingDirectory = $env:INSTALL_DIR; ^',
    '     $s1.IconLocation = $env:INSTALL_DIR + \'\\VinaOffice.ico,0\'; ^',
    '     $s1.Description = \'VinaOffice AI - Van phong Dam may & AI chuan Viet Nam\'; ^',
    '     $s1.Save(); ^',
    '     $startMenu = [Environment]::GetFolderPath(\'Programs\') + \'\\VinaOffice AI.lnk\'; ^',
    '     $s2 = $ws.CreateShortcut($startMenu); ^',
    '     $s2.TargetPath = $env:BROWSER; ^',
    '     $s2.Arguments = \'--app=\' + $env:APP_URL; ^',
    '     $s2.WorkingDirectory = $env:INSTALL_DIR; ^',
    '     $s2.IconLocation = $env:INSTALL_DIR + \'\\VinaOffice.ico,0\'; ^',
    '     $s2.Description = \'VinaOffice AI - Van phong Dam may & AI chuan Viet Nam\'; ^',
    '     $s2.Save()"',
    ')',
    '',
    'echo @echo off > "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo del /Q "%%USERPROFILE%%\\Desktop\\VinaOffice AI.lnk" 2^>nul >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo del /Q "%%APPDATA%%\\Microsoft\\Windows\\Start Menu\\Programs\\VinaOffice AI.lnk" 2^>nul >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo rmdir /S /Q "%%LOCALAPPDATA%%\\VinaOfficeAI" 2^>nul >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo echo Da go cai dat VinaOffice AI! ^& pause >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    '',
    'echo [THANH CONG] Da tao bieu tuong VinaOffice AI tren Desktop va Start Menu!',
    'if defined BROWSER (',
    '  start "" "%BROWSER%" --app=%APP_URL%',
    ') else (',
    '  start "" "%APP_URL%"',
    ')',
    'pause',
  ].join('\r\n');
}

function buildMacInstallCommand(appUrl) {
  return `#!/bin/bash
set -e

APP_NAME="VinaOffice AI"
APP_URL="${appUrl}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_BUNDLE="/Applications/\${APP_NAME}.app"
DESKTOP_LINK="$HOME/Desktop/\${APP_NAME}.app"

mkdir -p "\${APP_BUNDLE}/Contents/MacOS"
mkdir -p "\${APP_BUNDLE}/Contents/Resources"

if [ -f "\${SCRIPT_DIR}/VinaOffice.png" ]; then
  ICONSET_DIR="/tmp/VinaOffice.iconset"
  rm -rf "\${ICONSET_DIR}"
  mkdir -p "\${ICONSET_DIR}"
  sips -z 16 16     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_16x16.png" >/dev/null 2>&1 || true
  sips -z 32 32     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_16x16@2x.png" >/dev/null 2>&1 || true
  sips -z 32 32     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_32x32.png" >/dev/null 2>&1 || true
  sips -z 64 64     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_32x32@2x.png" >/dev/null 2>&1 || true
  sips -z 128 128   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_128x128.png" >/dev/null 2>&1 || true
  sips -z 256 256   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_128x128@2x.png" >/dev/null 2>&1 || true
  sips -z 256 256   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_256x256.png" >/dev/null 2>&1 || true
  sips -z 512 512   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_256x256@2x.png" >/dev/null 2>&1 || true
  sips -z 512 512   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_512x512.png" >/dev/null 2>&1 || true
  cp "\${SCRIPT_DIR}/VinaOffice.png" "\${ICONSET_DIR}/icon_512x512@2x.png" >/dev/null 2>&1 || true
  iconutil -c icns "\${ICONSET_DIR}" -o "\${APP_BUNDLE}/Contents/Resources/AppIcon.icns" >/dev/null 2>&1 || true
  rm -rf "\${ICONSET_DIR}"
fi

cat > "\${APP_BUNDLE}/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>vi</string>
  <key>CFBundleDisplayName</key>
  <string>VinaOffice AI</string>
  <key>CFBundleExecutable</key>
  <string>VinaOfficeAI</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>asia.vinaoffice.desktop</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>VinaOffice AI</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

cat > "\${APP_BUNDLE}/Contents/MacOS/VinaOfficeAI" <<LAUNCHER
#!/bin/bash
URL="${appUrl}"
if [ -d "/Applications/Google Chrome.app" ]; then
  open -na "Google Chrome" --args --app="\${URL}"
elif [ -d "/Applications/Microsoft Edge.app" ]; then
  open -na "Microsoft Edge" --args --app="\${URL}"
elif [ -d "/Applications/Brave Browser.app" ]; then
  open -na "Brave Browser" --args --app="\${URL}"
else
  open "\${URL}"
fi
LAUNCHER

chmod +x "\${APP_BUNDLE}/Contents/MacOS/VinaOfficeAI"
ln -sfn "\${APP_BUNDLE}" "\${DESKTOP_LINK}"
touch "\${APP_BUNDLE}"
open "\${APP_BUNDLE}"
`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const png32 = new Uint8Array(fs.readFileSync(path.join(PUBLIC_DIR, 'favicon-32x32.png')));
  const png192 = new Uint8Array(fs.readFileSync(path.join(PUBLIC_DIR, 'pwa-192x192.png')));
  const png256Path = path.join(PUBLIC_DIR, 'pwa-256x256.png');
  const png256 = fs.existsSync(png256Path) ? new Uint8Array(fs.readFileSync(png256Path)) : null;
  const png512 = new Uint8Array(fs.readFileSync(path.join(PUBLIC_DIR, 'pwa-512x512.png')));
  const appleIcon = fs.readFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));

  const icoEntries = [
    { width: 32, height: 32, png: png32 },
    { width: 192, height: 192, png: png192 },
    ...(png256 ? [{ width: 256, height: 256, png: png256 }] : []),
  ];
  const icoBytes = buildIcoFromPngBuffers(icoEntries);
  fs.writeFileSync(path.join(OUT_DIR, 'VinaOffice.ico'), icoBytes);

  // 1. Windows ZIP
  const winZip = new JSZip();
  const winDir = winZip.folder('VinaOffice-AI-Windows-Setup');
  winDir.file('VinaOffice.ico', icoBytes);
  winDir.file('Cai-Dat-VinaOffice-AI.bat', buildWindowsInstallBat(APP_URL));
  winDir.file(
    'HUONG-DAN-CAI-DAT.txt',
    `VINAOFFICE AI - WINDOWS\n1. Giai nen thu muc ZIP.\n2. Chay Cai-Dat-VinaOffice-AI.bat de tao Icon + Shortcut tren Desktop & Start Menu.\n3. Phan mem tu dong cap nhat moi khi GitHub deploy web (khong can cai lai).\n`
  );
  const winBuf = await winZip.generateAsync({ type: 'nodebuffer' });
  fs.writeFileSync(path.join(OUT_DIR, 'VinaOffice-AI-Windows-Setup.zip'), winBuf);

  // 2. macOS ZIP
  const macZip = new JSZip();
  const macDir = macZip.folder('VinaOffice-AI-macOS-Setup');
  macDir.file('VinaOffice.png', png512);
  macDir.file('Install-VinaOffice-AI.command', buildMacInstallCommand(APP_URL), {
    unixPermissions: '755',
  });
  macDir.file(
    'HUONG-DAN-CAI-DAT-MACOS.txt',
    `VINAOFFICE AI - MACOS\n1. Giai nen thu muc ZIP.\n2. Chuot phai Install-VinaOffice-AI.command -> Open de tao /Applications/VinaOffice AI.app co Icon + Desktop Shortcut.\n3. Phan mem tu dong cap nhat moi khi GitHub deploy web (khong can cai lai).\n`
  );
  const macBuf = await macZip.generateAsync({ type: 'nodebuffer', platform: 'UNIX' });
  fs.writeFileSync(path.join(OUT_DIR, 'VinaOffice-AI-macOS-Setup.zip'), macBuf);

  // 3. iOS / iPadOS Apple .mobileconfig Profile
  const iosXml = buildIosMobileConfigXml(APP_URL, appleIcon.toString('base64'));
  fs.writeFileSync(path.join(OUT_DIR, 'VinaOffice-AI-iOS.mobileconfig'), iosXml, 'utf8');

  console.log('Generated installers in public/installers/:', fs.readdirSync(OUT_DIR));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
