# Memi Android Companion — Foundation

This is a separate Android Studio project under `android-companion/`. It does not modify the existing Cloudflare Worker or the existing Memi web UI.

## Current status

- Native Android project scaffold created.
- The app shell opens the existing Memi URL in a WebView, preserving the existing web design/background.
- Internet access is restricted to the normal network permission; cleartext traffic and local file/content access are disabled.
- No Android device-control permission is requested automatically.
- No microphone, screen recording, accessibility, contacts, SMS, or storage data is collected by this foundation.

## Important: this is not the complete device-control app yet

The current deployed Memi backend has one user password check at `/api/unlock` and a separate admin route. It does not yet expose a verified role-based login response for the native app. Do not treat the two passwords as interchangeable. A secure role-aware authentication change must be implemented and tested server-side before adding native role routing.

Android cannot be remotely or silently granted full device control. The owner must enable each supported permission in Android Settings. A transparent foreground-service notification is required for long-running work, and Android may stop background work under power-management rules. A phone that is fully powered off cannot run the assistant.

## Privacy and memory design

Memi must not silently record every screen or save every private message. Screen understanding should be on-demand and visibly indicated; memory should be user-selectable, reviewable, exportable, and deletable. Cloud storage is finite and may incur charges. Passwords, OTPs, banking credentials, and other people's private messages must not be copied into long-term memory.

## Build

1. Open this `android-companion` folder in Android Studio.
2. Use JDK 17 and allow Gradle sync.
3. Build the debug APK from **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

This foundation is not yet an APK and does not yet implement voice-in-background, Accessibility actions, screen capture, memory sync, or separate user/admin dashboards. Those require separate implementation and device testing.
