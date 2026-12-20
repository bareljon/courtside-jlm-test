# Courtside JLM TEST
Independent staging site for testing version 1.2 before publication to the production project. Uses a snapshot of the official public league data; no credentials or private data. The separate URL, service worker cache, preferences, calendar UIDs and app icon all use staging identity. Calendar entries are labeled [בדיקה]. No deploy in this repository touches the production site. The production development branch is the authoritative source for future versions; regenerate this staging copy for subsequent releases.

Short game links use season/round/team slugs and preserve the exact fixture. Navigation shortcuts in public/n/ are generated from venue configuration, with an explicit map-link fallback. Venue display labels do not alter the official snapshot.

Waze shortcuts now serve a user-gesture launch page with direct native app, Android intent, official web and alternative map links. No automatic install redirect. New Waze share links include ?v=2 to avoid a cached old redirect.
