# Memi Android Companion

Separate native Android Studio project. The existing Memi web UI is loaded unchanged in a WebView.

## Implemented in this foundation update

- Optional microphone permission prompt.
- User-enabled microphone foreground service with an ongoing Android notification.
- SpeechRecognizer wake-word prototype for “Hey Memi”, “Memi”, “হে মেমি”, and “মেমি”.
- Audio is not written to app storage by this service.
- Wake phrase currently updates the persistent notification; tapping it opens the existing Memi web app.

## Important limitations

This is an early wake-word prototype, not a finished always-on assistant. Android speech recognition providers may stop or reject repeated listening, require network access, or be restricted by battery management. Some Android versions restrict starting microphone foreground services from the background. Test on the target phone before relying on it. The wake phrase is not guaranteed to be detected every time and does not yet pass the spoken command into Memi's chat.

The microphone is active only after the user accepts the explanation and Android microphone permission prompt. The ongoing notification is intentionally visible. Use Android Settings or force-stop to stop it.

Not implemented yet: WhatsApp/Messenger actions, phone calls, screen unlock, accessibility automation, screen understanding/capture, memory manager, secure user/admin role routing, and APK build. Android PIN/pattern/biometric locks cannot be bypassed. Do not store passwords, OTPs, banking credentials, or other people's private messages.

## Build

Open this folder in Android Studio with JDK 17, sync Gradle, then build a debug APK. Device testing is still required.
