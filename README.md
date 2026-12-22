# Courtside JLM TEST
Independent staging site for testing version 1.2 before publication to the production project. Uses a snapshot of the official public league data; no credentials or private data. The separate URL, service worker cache, preferences, calendar UIDs and app icon all use staging identity. Calendar entries are labeled [בדיקה]. No deploy in this repository touches the production site. The production development branch is the authoritative source for future versions; regenerate this staging copy for subsequent releases.

Short game links use season/round/team slugs and preserve the exact fixture. Navigation shortcuts in public/n/ are generated from venue configuration, with an explicit map-link fallback. Venue display labels do not alter the official snapshot.

Waze shortcuts now serve a user-gesture launch page with direct native app, official web and alternative map links. No automatic install redirect. New Waze share links include ?v=2 to avoid a cached old redirect.

WhatsApp Waze links use the official direct HTTPS deep-link format rather than a redirect. When an installed app cannot be launched by the OS, the game preparation screen still offers the native launch-page fallback. Verified coordinates are used only for Ramot; other venues use the published street address. Existing short launch URLs remain supported.

D1 is the approved app brand. The generated icon payloads in pwa/icons.json include standard, separate maskable, Apple touch and 32px favicon artwork. The build preserves legacy icon paths; the staging app keeps its TEST title for identification.

C1 header: expanded brand at the top (96px mobile, 108px desktop), compact 40px logo after scrolling 120px, restored within 24px of the top. Fixed header and invariant spacer prevent layout jumps; theme is now in settings. App icon stays D1.

## v1.2.1 TEST
One-hour events with explicit UTC DTSTART/DTEND and venue + street address as LOCATION, shipping preparation/navigation links in DESCRIPTION. WhatsApp adds 📊 and 🧭. Common-opponent comparison shows the latest actual result (last technical result only if no actual one), explicit normal/technical outcome badges, additional fixtures only on expansion, and recency/rank sorting. Technical fixtures are not used in professional metrics.
