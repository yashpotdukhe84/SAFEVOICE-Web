# SafeVoice Web

A browser companion to [SafeVoice Android](https://github.com/yashpotdukhe84/SAFEVOICE), built with React, TypeScript, Express and a Progressive Web App manifest. The Android application is independent.

## Live demo

[Open SAFEVOICE-Web](https://safevoice-web.onrender.com) · [API health](https://safevoice-web.onrender.com/api/health)

Hosted on Render Free in Singapore. The first visit after inactivity may take a moment. Use only disposable demo credentials; data is not durable.

## Features

- Email/password registration and login: BCrypt cost 12, random opaque cookie sessions stored as hashes, rate limits and origin checks.
- Optional Google OAuth2 / OpenID Connect: authorization code with PKCE, state, nonce, verified email and ID token validation. Existing accounts are never automatically linked by email.
- Voice recognition in compatible browsers while the tab is visible, an emergency phrase, 15-minute session and 8-second cancel window.
- User-authorized GPS, locally saved trusted contact, manual SOS and test mode. Test mode never sends messages. SOS draft mode opens the native SMS composer for review; it does not send automatically.
- Installable PWA on supporting browsers. Offline fallback does not offer safety monitoring.

## Run locally

Node.js 22.13+ (24 recommended).
```sh
npm ci
npm test
npm run build
npm start
```
Open http://localhost:3000. SQLite is used by default. For separate Vite development, run the server then `npm run dev` in another terminal.

## Hosting and authentication

Set `NODE_ENV=production`, `APP_ORIGIN` to the public HTTPS origin (Render can provide RENDER_EXTERNAL_URL), and optionally `DATABASE_URL` to a persistent PostgreSQL URL. SQLite is ephemeral on a free hosted instance, so demo accounts can disappear. Do not use real or reused passwords for portfolio testing.

Configure a Google Web OAuth client in your own Google Cloud project. Set the redirect URI to `https://your-host/auth/google/callback`. Store `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as hosting environment variables. Never commit credentials. Google login remains disabled until both are set. Firebase is not needed for the BCrypt/OAuth2 backend.

Build: `npm ci && npm run build`. Start: `npm start`. Health: `/api/health`.

## Microphone and voice troubleshooting

1. On the dashboard, choose **Test** (no contact or location access required).
2. Click **Test microphone**, allow browser access, and speak. The signal meter should move.
3. Start voice monitoring and wait for the listening status. Say **SafeVoice emergency**. The transcript appears on the dashboard; a final matching phrase starts an 8-second countdown. The test never sends an SMS.
4. If permission is blocked, open Chrome's site controls, allow Microphone, and reload. Check the selected input in Chrome and Windows microphone privacy settings. If recognition reports a network or service error, use regular Chrome with internet access. The microphone test independently verifies audio input; it does not prove speech recognition is available. Use manual SOS if recognition is unavailable.
5. Choose English (India), English (US), or English (UK) in the session guide. Keep this tab open and visible.

## Safety and browser limitations

Speech recognition may use the browser vendor’s cloud service. The tab must stay visible and microphone permission is needed. Voice availability varies by browser. GPS requires a secure context and permission. SMS URI handling varies by OS, and the recipient receives nothing until the user sends the draft. The web app has no background monitoring guarantee or emergency-dispatch integration and is only a prototype.
