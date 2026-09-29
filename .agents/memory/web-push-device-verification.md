---
name: Web Push "arrives on a closed phone" cannot be verified by an agent
description: What to build instead of a real device test when asked to confirm push notifications reach a closed app/phone
---

An agent has no physical Android/iOS device to close and check a notification
tray on — "verify push arrives when the phone is closed" is inherently a
manual test on real hardware, not something curl/unit-tests can substitute
for. Do not report it as verified without a recorded physical-device result.

A same-request "send then close the app" self-test proves nothing: the app
was still open when the server accepted the push, so a success response only
confirms the push service accepted it, not that it displayed while closed.
A valid closed-app test needs the send itself delayed (server-side, after the
request already left the device) so the human has a window to close the app
before dispatch actually happens.

**Why:** claiming "verified" without a device, or shipping a same-request
test that can't actually prove the closed-app case, is false confidence.
Building a real delayed self-test tool plus a documented manual procedure and
an empty verification log to fill in is genuine progress; say plainly in the
completion summary that the physical device check itself still needs a human.
