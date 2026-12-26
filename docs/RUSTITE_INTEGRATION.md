# Rustite integration boundary

## Component identifiers

- Rustite component identity: `dev.rustite.comms-o1`
- Android package/application ID: `org.comms.o1`

The Rustite component identity belongs in Rustite's existing component manifest system. This repository does not define a competing manifest schema, Store, downloader or installer.

## Ownership boundary

COMMS-O1 owns its messaging UI and communications feature implementation. Rustite owns account authentication, component discovery/installation and host-level permissions. The final split for messaging persistence, media storage and notifications must be agreed with the Rustite host implementation.

## Host contract requirements

Before implementation, agree a versioned interface covering:

- Host API and component compatibility versions.
- Signed-in / signed-out / account-switch lifecycle state.
- Stable account UID exposed only where required.
- Component-scoped authorization and explicit capability scopes.
- Expiry, single-use enforcement, replay prevention, revocation and error states.
- Authorized access to conversation data and media.
- Notification registration and lifecycle.
- Permission prompts and denial handling.

## Authentication is intentionally not implemented

No Firebase SDK, Firebase credentials, ID token, refresh token or account exchange is included in COMMS-O1. The existing metadata bridge reports `accountHandoff: not-implemented`. The exact secure exchange must be designed jointly with Rustite and verified by trusted host/backend code before either side implements it.

## Rustite review checklist

1. Confirm component identity and Android package are mapped correctly in the existing Rustite manifest.
2. Confirm the host can install/update `org.comms.o1` through the Android system installer with user approval.
3. Agree on host API version negotiation and component lifecycle behavior.
4. Design the scoped account handoff and data authorization rules.
5. Decide whether messaging state is stored in Firestore, another service, or a hybrid model.
6. Define media storage authorization, retention and deletion.
7. Define push notification ownership and token lifecycle.
8. Review WebView bridge exposure and Android signing identity.
