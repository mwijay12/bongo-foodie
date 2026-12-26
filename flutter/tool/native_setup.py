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


def main() -> int:
    if not ICONS.exists():
        print(f"Icon source not found at {ICONS}", file=sys.stderr)
        return 1
    android()
    ios()
    print("\nNative setup done — Bongo Foodie is ready to build. 🍽️")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
