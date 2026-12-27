#!/usr/bin/env python3
"""Bongo Foodie native setup — icons + permissions.

Run AFTER `flutter create` has generated the android/ and ios/ folders
(GitHub Actions does this automatically, see .github/workflows/flutter-build.yml):

    python3 tool/native_setup.py

What it does
------------
Android:
  * Copies the Bongo Foodie launcher icons (app_icons/android/*) into
    res/mipmap-* for every density, legacy + adaptive icon
    (ic_launcher.xml / foreground PNGs on a navy background).
  * AndroidManifest: app label "Bongo Foodie" + permissions
    INTERNET, ACCESS_NETWORK_STATE, VIBRATE, POST_NOTIFICATIONS,
    ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION
    + <queries> so url_launcher can open https/tel/sms (WhatsApp) links
      under Android 11+ package visibility rules.

iOS:
  * Copies the full AppIcon.appiconset (app_icons/ios/*).
  * Info.plist: CFBundleDisplayName "Bongo Foodie" +
    NSLocationWhenInUseUsageDescription (Swahili).

Idempotent — safe to run repeatedly. Stdlib only.
"""
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # flutter/
ICONS = ROOT / "app_icons"
APP_NAME = "Bongo Foodie"
BG_COLOR = "#0D1B2A"                                    # brand navy

PERMISSIONS = [
    "android.permission.INTERNET",                      # menu photos, Firebase
    "android.permission.ACCESS_NETWORK_STATE",          # offline detection
    "android.permission.VIBRATE",                       # haptics
    "android.permission.POST_NOTIFICATIONS",            # order status alerts
    "android.permission.ACCESS_FINE_LOCATION",          # delivery area detection
    "android.permission.ACCESS_COARSE_LOCATION",        # delivery area detection
]

QUERIES = """    <queries>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
        <intent>
            <action android:name="android.intent.action.DIAL" />
            <data android:scheme="tel" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="sms" />
        </intent>
    </queries>
"""


def copy(src: Path, dst: Path) -> None:
    if not src.exists():
        print(f"  ! missing {src.relative_to(ROOT)} — skipped")
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    print(f"  ✓ {dst.relative_to(ROOT)}")


def android() -> None:
    res = ROOT / "android" / "app" / "src" / "main" / "res"
    manifest = ROOT / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
    if not manifest.exists():
        print("Android: no android/ folder yet — run `flutter create` first. Skipping.")
        return
    print("Android icons:")
    for density in ("mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"):
        copy(ICONS / "android" / f"mipmap-{density}" / "ic_launcher.png",
             res / f"mipmap-{density}" / "ic_launcher.png")
        copy(ICONS / "android" / "foreground" / f"mipmap-{density}" / "ic_launcher_foreground.png",
             res / f"mipmap-{density}" / "ic_launcher_foreground.png")

    adaptive = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
"""
    anydpi = res / "mipmap-anydpi-v26"
    anydpi.mkdir(parents=True, exist_ok=True)
    (anydpi / "ic_launcher.xml").write_text(adaptive)
    (anydpi / "ic_launcher_round.xml").write_text(adaptive)
    values = res / "values"
    values.mkdir(parents=True, exist_ok=True)
    (values / "ic_launcher_background.xml").write_text(
        f'<?xml version="1.0" encoding="utf-8"?>\n'
        f'<resources><color name="ic_launcher_background">{BG_COLOR}</color></resources>\n')
    print("  ✓ adaptive icon (mipmap-anydpi-v26) + navy background")

    print("AndroidManifest permissions:")
    text = manifest.read_text()
    for perm in PERMISSIONS:
        line = f'<uses-permission android:name="{perm}" />'
        if perm not in text:
            text = text.replace("<application", f"{line}\n    <application", 1)
            print(f"  ✓ {perm}")
        else:
            print(f"  • {perm} (already present)")
    text = re.sub(r'android:label="[^"]*"', f'android:label="{APP_NAME}"', text, count=1)
    if "<queries>" not in text:
        text = text.replace("</manifest>", QUERIES + "</manifest>")
        print("  ✓ <queries> for https/tel/sms (url_launcher)")
    manifest.write_text(text)
    print('  ✓ android:label = "Bongo Foodie"')

    # Release builds must not crash inside Android Lint's JavaDoc parser
    # (known lint/PSI incompatibility on some JDKs) — lint still runs in
    # debug via `flutter analyze` equivalents; release only needs the APK.
    gradle = ROOT / "android" / "app" / "build.gradle.kts"
    if not gradle.exists():
        gradle = ROOT / "android" / "app" / "build.gradle"
    if gradle.exists():
        g = gradle.read_text()
        if "checkReleaseBuilds" not in g:
            block = "lint { checkReleaseBuilds = false }"
            g2 = re.sub(r"android\s*\{", "android {\n    " + block, g, count=1)
            if g2 != g:
                gradle.write_text(g2)
                print("  ✓ lint.checkReleaseBuilds = false (app/build.gradle)")


def android_min_sdk() -> None:
    """MapLibre's Android SDK needs API 24+ (Android 7)."""
    app_dir = ROOT / "android" / "app"
    gradle = app_dir / "build.gradle.kts"
    if not gradle.exists():
        gradle = app_dir / "build.gradle"
    if not gradle.exists():
        return
    g = gradle.read_text()
    g2 = re.sub(r"(minSdk(?:Version)?\s*[:=]?\s*)flutter\.minSdkVersion", r"\g<1>24", g)
    g2 = re.sub(r"(minSdk(?:Version)?\s*[:=]\s*)21\b", r"\g<1>24", g2)
    g2 = re.sub(r"(minSdk(?:Version)?\s+)21\b", r"\g<1>24", g2)
    if g2 != g:
        gradle.write_text(g2)
        print("  ✓ minSdk = 24 (MapLibre)")


def ios() -> None:
    appicon = ROOT / "ios" / "Runner" / "Assets.xcassets" / "AppIcon.appiconset"
    plist = ROOT / "ios" / "Runner" / "Info.plist"
    if not plist.exists():
        print("iOS: no ios/ folder yet — run `flutter create` first. Skipping.")
        return
    print("iOS icons:")
    src_dir = ICONS / "ios"
    appicon.mkdir(parents=True, exist_ok=True)
    for png in sorted(src_dir.glob("*.png")):
        copy(png, appicon / png.name)
    copy(src_dir / "Contents.json", appicon / "Contents.json")

    print("Info.plist:")
    text = plist.read_text()
    additions = ""
    if "CFBundleDisplayName" not in text:
        additions += "\t<key>CFBundleDisplayName</key>\n\t<string>Bongo Foodie</string>\n"
        print("  ✓ CFBundleDisplayName")
    if "NSLocationWhenInUseUsageDescription" not in text:
        additions += ("\t<key>NSLocationWhenInUseUsageDescription</key>\n"
                      "\t<string>Bongo Foodie inatumia eneo lako kupendekeza eneo la usafirishaji "
                      "lililo karibu nawe.</string>\n")
        print("  ✓ NSLocationWhenInUseUsageDescription (Kiswahili)")
    if additions:
        text = text.replace("</dict>\n</plist>", additions + "</dict>\n</plist>")
        plist.write_text(text)


def android_signing() -> None:
    """Stable release signing from signing/key.properties (CI writes it
    from the BF_KEYSTORE_PASSWORD secret; flutter/signing/bongofoodie.p12
    is committed). Skip = debug signing (ephemeral CI key)."""
    props_src = ROOT / "signing" / "key.properties"
    gradle = ROOT / "android" / "app" / "build.gradle.kts"
    if not gradle.exists():
        print("Signing: build.gradle.kts not found — skipped")
        return
    text = gradle.read_text()
    if "bfHasSigning" in text:
        print("Signing: already configured")
        return
    if not props_src.exists():
        print("Signing: no signing/key.properties — debug signing stays")
        return
    shutil.copy2(props_src, ROOT / "android" / "key.properties")
    if "import java.util.Properties" not in text:
        text = "import java.util.Properties\n\n" + text
    block = """    val bfSigningProps = Properties()
    val bfSigningFile = rootProject.file("key.properties")
    val bfHasSigning = bfSigningFile.exists()
    if (bfHasSigning) bfSigningFile.inputStream().use { bfSigningProps.load(it) }
    signingConfigs {
        create("release") {
            if (bfHasSigning) {
                keyAlias = bfSigningProps.getProperty("keyAlias")
                keyPassword = bfSigningProps.getProperty("keyPassword")
                storeFile = file(bfSigningProps.getProperty("storeFile"))
                storePassword = bfSigningProps.getProperty("storePassword")
            }
        }
    }
"""
    text = re.sub(r"android\s*\{", "android {\n" + block, text, count=1)
    text = text.replace(
        'signingConfig = signingConfigs.getByName("debug")',
        'signingConfig = if (bfHasSigning) signingConfigs.getByName("release") else signingConfigs.getByName("debug")')
    gradle.write_text(text)
    print("✓ release signing enabled (stable keystore)")


def android_firebase() -> None:
    """If flutter/google-services.json exists: copy it into the app,
    apply the google-services Gradle plugin, and sync the Android
    appId into lib/firebase_options.dart. See FIREBASE.md."""
    src = ROOT / "google-services.json"
    if not src.exists():
        print("Firebase: no flutter/google-services.json — skipped (see FIREBASE.md)")
        return
    app_dir = ROOT / "android" / "app"
    if not app_dir.exists():
        print("Firebase: no android/app scaffold — skipped")
        return
    shutil.copy2(src, app_dir / "google-services.json")
    print("✓ google-services.json -> android/app/")
    settings = ROOT / "android" / "settings.gradle.kts"
    if settings.exists():
        s = settings.read_text()
        if "google-services" not in s:
            s = re.sub(r'(id\("dev\.flutter\.flutter-plugin-loader"[^\n]*)',
                       r'\1\n    id("com.google.gms.google-services") version "4.6.0" apply false',
                       s, count=1)
            settings.write_text(s)
            print("✓ google-services plugin (settings.gradle.kts)")
    gradle = app_dir / "build.gradle.kts"
    if gradle.exists():
        g = gradle.read_text()
        if 'id("com.google.gms.google-services")' not in g:
            g = re.sub(r'(id\("dev\.flutter\.flutter-gradle-plugin"[^\n]*)',
                       r'\1\n    id("com.google.gms.google-services")', g, count=1)
            gradle.write_text(g)
            print("✓ google-services plugin (app/build.gradle.kts)")
    try:
        data = json.loads(src.read_text())
        pkg = "com.bongofoodie.bongofoodie"
        app_id = None
        for client in data.get("client", []):
            info = client.get("client_info", {})
            if info.get("android_client_info", {}).get("package_name") == pkg:
                app_id = info.get("mobilesdk_app_id")
                break
        if app_id:
            fo = ROOT / "lib" / "firebase_options.dart"
            t = fo.read_text()
            t2 = re.sub(r"(FirebaseOptions android = FirebaseOptions\([^)]*?appId: ')[^']*(')",
                        r"\g<1>" + app_id + r"\g<2>", t, count=1, flags=re.S)
            if t2 != t:
                fo.write_text(t2)
                print(f"✓ firebase_options android appId synced ({app_id})")
    except Exception as e:  # noqa: BLE001
        print(f"Firebase appId sync skipped: {e}")


def main() -> int:
    if not ICONS.exists():
        print(f"Icon source not found at {ICONS}", file=sys.stderr)
        return 1
    android()
    android_min_sdk()
    android_signing()
    android_firebase()
    ios()
    print("\nNative setup done — Bongo Foodie is ready to build. 🍽️")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
