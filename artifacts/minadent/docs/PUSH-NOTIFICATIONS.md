# Push Notifications — Verification & Platform Requirements

## Why this exists
`send-daily-reminders`, `send-clinical-reminders`, and `send-push` deliver real
Web Push (VAPID) to devices that opted in via Reminders → "اعلان Push حتی وقتی
برنامه بسته است". Unit tests and a typecheck cover the server code, but only a
real device can confirm the notification actually reaches a phone whose
browser/app is fully closed — that check has to be manual, on real hardware.

## How to run a real closed-app test
The "ارسال اعلان آزمایشی" button under the push toggle in Reminders is built
specifically to make this test valid, not just convenient:

1. Open the app on the phone (Android Chrome, or the iOS home-screen PWA —
   see requirements below) and sign in as a staff account with reminders
   access.
2. Tap "فعال‌سازی" under "اعلان Push حتی وقتی برنامه بسته است" and grant the
   notification permission when prompted.
3. Tap "ارسال اعلان آزمایشی". The request is sent to the `send-push` Edge
   Function immediately (scoped to only this device via `onlySelf`), but the
   function waits 12 seconds server-side (`delaySeconds`) before actually
   dispatching the notification. This is the part that makes the test real:
   a send-then-close sequence proves nothing, because the app was still open
   when the push was accepted. The delay exists so you can close the app
   *before* the push is ever sent.
4. Within those 12 seconds, fully close the app: swipe it out of recent apps
   (Android) or close Safari / remove the PWA from the app switcher (iOS) —
   not just switch tabs or lock the screen.
5. Wait past the 12 seconds. Confirm the notification appears in the
   system notification tray with the app fully closed, and that tapping it
   opens the app to Reminders.
6. Repeat for each platform staff actually use, and record the outcome in
   the verification log below (device, OS/browser version, closed-app state
   confirmed before send, arrival: pass/fail).

This has not yet been run against a physical device as part of this change —
the log below is empty. Do this before relying on push reminders for
clinical/financial deadlines in production; SMS remains the primary channel.

## Platform-specific requirements and gaps

### Android (Chrome / Edge, Chromium-based)
- Web Push is delivered by the OS's push service (FCM under the hood for
  Chrome) even with the browser and the PWA fully closed, including from a
  locked screen.
- No special install step is required — a normal Chrome tab can subscribe,
  though clinic staff are expected to use the installed PWA.

### iOS / iPadOS Safari
- **Requires iOS 16.4 or later.** Earlier versions have no Web Push API at
  all — `isPushSupported()` correctly returns `false`.
- **Requires the PWA to be added to the Home Screen first.** Web Push does
  not work from a normal Safari tab on iOS — `window.PushManager` is only
  exposed inside a standalone (home-screen-installed) PWA. A user who opens
  the app in Safari itself (not the installed app) will not see
  `window.PushManager`, for the same reason.
- When `isPushSupported()` is false on an iOS device, Reminders no longer
  just hides the push section silently — `getIOSPushUnavailableReason()`
  detects which of the two cases applies (not installed to Home Screen, vs.
  iOS older than 16.4) and shows inline guidance, including the "Add to Home
  Screen" steps, so staff can self-serve instead of assuming push isn't
  available at all.
- The user must grant notification permission **from inside the installed
  PWA**, not from Safari or iOS settings.
- Known iOS quirks to watch for during verification: notifications can be
  delayed slightly longer than Android under Low Power Mode, and force-
  removing the PWA from the home screen silently invalidates its
  subscription (the next send gets a 410 and `sendPushToClinic` prunes it
  automatically).

### Desktop browsers (Chrome/Edge/Firefox)
- Supported the same way as Android; useful for developer testing but not a
  target platform for clinic staff.

## Verification log
Fill this in from an actual physical-device run of the steps above — a row
here should mean someone watched the notification arrive on a closed phone,
not that the server reported `sent: 1`.

| Date | Platform | OS / Browser version | App fully closed before send? | Notification arrived? | Tap-through worked? | Notes |
|------|----------|----------------------|-------------------------------|------------------------|----------------------|-------|
| _not yet run_ | | | | | | |
