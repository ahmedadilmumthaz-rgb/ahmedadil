# Ahmed Adil Portfolio — Mobile Companion API & App Build Plan

Use these CORS-enabled REST & SSE endpoints to build your native mobile companion app (React Native / Expo, Flutter, SwiftUI, Kotlin) or use the built-in installable PWA at **`/remote`**.

---

## Authentication

Get your secret API token from **Studio CMS (`/admin`) → Dynamic Hero → Real-Life Triggers & 1-Tap Remote API**.

Pass it in any of the following ways:

- `Authorization: Bearer <TOKEN>` *(recommended for mobile apps)*
- `X-API-Key: <TOKEN>`
- `?token=<TOKEN>` *(convenient for SSE `EventSource` or 1-tap iOS Shortcuts)*

---

## Endpoints

### 1. Bootstrap App State (`GET /api/mobile/bootstrap`)
Call once on app launch to hydrate your entire mobile UI (live hero, active weather override state, character actions, and recent enquiries) in a single request.

**Response (`200 OK`):**
```json
{
  "serverTime": "2026-12-18T09:00:00.000Z",
  "hero": {
    "activeActionId": 1,
    "fallbackActionId": 1,
    "actionExpiresAt": null,
    "customCaption": "",
    "effectiveCaption": "Ideas into experiences",
    "weatherMode": "auto",
    "manualWeather": "clear",
    "manualTimeOfDay": "auto",
    "weatherExpiresAt": null,
    "locationName": "Nellaidhoo, Maldives",
    "latitude": 6.7151,
    "longitude": 72.9468,
    "backdropUrl": "https://yourdomain.com/images/backdrops/day-clear.jpg",
    "brandLogoUrl": null,
    "activeAction": { "id": 1, "slug": "planning", "name": "Dreaming & Planning", "badge": "Planning" }
  },
  "weather": {
    "source": "live",
    "location": "Nellaidhoo, Maldives",
    "temperatureC": 29,
    "condition": "clear",
    "conditionLabel": "Mostly Clear",
    "timeOfDay": "day",
    "timeLabel": "Daylight"
  },
  "actions": [
    {
      "id": 1,
      "slug": "planning",
      "name": "Dreaming & Planning",
      "badge": "Planning",
      "caption": "Ideas into experiences",
      "imageUrl": "https://yourdomain.com/images/characters/planning.png",
      "accentColor": "#f0b744",
      "defaultDurationMinutes": null,
      "isLive": true,
      "isFallback": true
    }
  ],
  "enquiriesSummary": {
    "total": 4,
    "unreadCount": 1,
    "recent": []
  }
}
```

---

### 2. Fetch Added Actions (`GET /api/mobile/actions`)
Returns all active character actions with absolute transparent PNG URLs (`imageUrl`), accent colors, default auto-revert durations, and `isLive` flag.

---

### 3. 1-Tap Switch Live Action (`POST /api/mobile/actions/activate`)
Trigger an instant live hero change when the user taps an action card in your mobile app.

**Request Body:**
```json
{
  "slug": "coffee",
  "caption": "Quick espresso break",
  "durationMinutes": 45
}
```
- Pass either `actionId` (number) or `slug` (string).
- Omit `durationMinutes` (or set `useDefaultDuration: true`) to automatically apply that action's CMS default timer (e.g., `45m` for Coffee Break, `90m` for Football).
- Pass `"durationMinutes": null` to keep it active permanently until changed.

---

### 4. 1-Tap Weather Override (`GET` / `POST` / `PATCH /api/mobile/weather`)
Override the live hero's sky/weather condition whenever local island weather differs from Open-Meteo — with optional **Auto Clock** time-of-day tracking and **auto-revert timer** so the site returns to live weather automatically.

#### Read Current Weather State (`GET /api/mobile/weather`)
Returns `{ ok, hero: { weatherMode, manualWeather, manualTimeOfDay, weatherExpiresAt, backdropUrl }, weather }`.

#### Override Weather Condition (`POST` or `PATCH /api/mobile/weather`)
```json
{
  "mode": "manual",
  "condition": "rain",
  "timeOfDay": "auto",
  "durationMinutes": 120
}
```
- **`condition`**: `"clear"` | `"cloudy"` | `"rain"` | `"storm"` | `"auto"` *(passing `"auto"` resets immediately to live Open-Meteo weather)*
- **`mode`**: `"manual"` | `"auto"` *(optional — passing a `condition` automatically sets `mode: "manual"`)*
- **`timeOfDay`**: `"auto"` *(recommended — follows real Maldives Dawn / Day / Sunset / Night clock while overriding only the weather condition)* | `"dawn"` | `"day"` | `"sunset"` | `"night"`
- **`durationMinutes`**: `5`–`1440` minutes (e.g., `60`, `120`, `240`) to automatically revert back to `"auto"` live weather once the squall passes, or `null` to hold manually until reset.

#### Revert Back to Live Weather (`POST /api/mobile/weather`)
```json
{ "mode": "auto" }
```

**Response (`200 OK`):**
```json
{
  "ok": true,
  "hero": {
    "weatherMode": "manual",
    "manualWeather": "rain",
    "manualTimeOfDay": "auto",
    "weatherExpiresAt": "2026-12-18T11:15:00.000Z",
    "backdropUrl": "https://yourdomain.com/images/backdrops/day-rain.jpg"
  },
  "weather": {
    "source": "manual",
    "location": "Nellaidhoo, Maldives",
    "temperatureC": 27,
    "condition": "rain",
    "conditionLabel": "Tropical Rain",
    "timeOfDay": "day",
    "timeLabel": "Daylight"
  }
}
```

*(Automatically broadcasts a `hero.updated` SSE event so all connected devices and PWA sessions stay in sync.)*

---

### 5. Receive Enquiries (`GET /api/mobile/enquiries`)
Fetch contact form submissions for your mobile inbox.

**Query Parameters:**
- `status`: `all` (default) | `new` | `read` | `replied` | `archived`
- `sinceId`: numeric ID (returns only newer enquiries where `id > sinceId`)
- `since`: ISO timestamp
- `limit`: `1`–`200` (default `50`)

---

### 6. Update / Delete Enquiry (`PATCH` / `DELETE /api/mobile/enquiries/:id`)
Mark an enquiry `read`, `replied`, or `archived` directly from your app:
```json
{ "status": "replied" }
```

---

### 7. Real-Time Push Stream (`GET /api/mobile/stream`)
Server-Sent Events (SSE) stream that pushes live events to connected mobile apps:
- `event: enquiry.created` — fires the instant someone submits the website contact form
- `event: enquiry.updated` — fires when an enquiry status changes
- `event: hero.updated` — fires when the live hero action **or weather override** changes from CMS, PWA, iOS Shortcut, GitHub, or another device

---

### 8. Lock-Screen Mobile Push Notifications (When App Is Closed)
In **Studio CMS → Dynamic Hero → New Enquiry Push Webhook URL**, paste any push endpoint:
- **Zero-code instant mobile push via `ntfy.sh`**: Install **ntfy** on iOS/Android, subscribe to a private topic (e.g. `https://ntfy.sh/ahmed-studio-9f8a2c`), paste that URL into CMS, and click **Test Push**.
- **Custom Expo / Firebase / Telegram backend**: Point the URL to your push relay; it receives a JSON `POST` with `{ event, title, body, enquiry, sentAt }`.

---

## Mobile App Build Plan (React Native / Expo)

Build a fast, single-thumb native companion app that mirrors and extends the `/remote` PWA with native haptics, lock-screen notifications, and home-screen widgets.

### Architecture & Tech Stack
- **Framework**: Expo (React Native + TypeScript + Expo Router) — single codebase for iOS & Android
- **Storage**: `expo-secure-store` for the API Bearer token & base URL; AsyncStorage/MMKV cache for instant cold-start rendering
- **Networking**: Thin typed API client (`src/api/client.ts`) + `react-native-sse` (or foreground polling fallback on `AppState` resume) for live sync
- **Feedback**: `expo-haptics` light impact on every 1-tap action/weather switch
- **Push Notifications**: `expo-notifications` (FCM/APNs via a lightweight push relay subscribed to `enquiry_webhook_url`) or direct `ntfy` deep-linking into the Enquiries screen

### Screen Map
1. **Connect / Onboarding Screen**
   - Base URL (`https://yourdomain.com`) + Secret API Token (supports QR code scan or paste)
   - Validates immediately against `GET /api/mobile/bootstrap` and stores securely in Keychain/Keystore
2. **Home Remote Tab (1-Tap Control)**
   - **Live Hero Preview Card**: Layered `backdropUrl` + active character cutout + live badge, caption, location, temperature, and override countdown pill
   - **Sky & Weather Override Strip** *(above actions for instant reach)*:
     - Single 5-button row: `Auto` · `Clear` · `Cloudy` · `Rain` · `Storm`
     - Collapsible **Time & Timer** row: `Auto Clock` / `Dawn` / `Day` / `Sunset` / `Night` + auto-revert timer (`1h`, `2h`, `4h`, `Hold`)
     - Optimistic UI update + subtle haptic tick; syncs via `POST /api/mobile/weather`
   - **Action Timer Bar**: `Auto Timer` · `Permanent` · `30m` · `1h` · `2h`
   - **2-Column Action Tile Grid**: Dynamically rendered from `bootstrap.actions` (automatically reflects new cutouts uploaded to `r2storage` in CMS!) — 1 tap calls `POST /api/mobile/actions/activate`
3. **Enquiries Inbox Tab**
   - Filter chips (`All`, `New`, `Replied`, `Archived`) + unread badge on tab icon
   - Live prepend on `enquiry.created` SSE events + pull-to-refresh
   - Swipe/button actions: **Reply** (`mailto:` / WhatsApp deep link), **Mark Read**, **Archive**, **Delete**
4. **Settings / Shortcuts Sheet**
   - Connection status, server health check (`GET /api/health`), switch server/token, default weather override timer (`1h`/`2h`/`4h`/`Hold`), and copyable iOS Shortcut / Siri triggers

### Phased Build Milestones
- **Phase 1 — Auth, Bootstrap & 1-Tap Actions**: Secure token onboarding, `GET /api/mobile/bootstrap`, Live Hero card, 2-column action grid with `POST /api/mobile/actions/activate` and haptic feedback.
- **Phase 2 — 1-Tap Weather Override**: Add the `Auto / Clear / Cloudy / Rain / Storm` quick strip + collapsible `Time of Day` (`Auto Clock` default) and `Auto-Reset` timer backed by `POST /api/mobile/weather`.
- **Phase 3 — Live Enquiries & Push Notifications**: Enquiries list (`GET /api/mobile/enquiries`), status updates (`PATCH`/`DELETE`), SSE stream (`GET /api/mobile/stream`), and background push notifications via `enquiry_webhook_url`.
- **Phase 4 — Native Extras**: iOS/Android Home Screen Widget (quick 1-tap action + weather toggle), Siri Shortcuts / Android Quick Settings tiles hitting `/api/mobile/actions/activate` and `/api/mobile/weather`.

---

## Quick React Native / Expo Client Example

```ts
const BASE_URL = "https://yourdomain.com/api/mobile";
const TOKEN = "YOUR_SECRET_TOKEN";

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  "Content-Type": "application/json",
};

// 1. Load actions, weather state + enquiries on app open
export const fetchBootstrap = () =>
  fetch(`${BASE_URL}/bootstrap`, { headers }).then((r) => r.json());

// 2. 1-Tap activate an action
export const activateAction = (actionId: number) =>
  fetch(`${BASE_URL}/actions/activate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ actionId, useDefaultDuration: true }),
  }).then((r) => r.json());

// 3. 1-Tap override weather condition (keeps real local day/night clock by default)
export const overrideWeather = (
  condition: "clear" | "cloudy" | "rain" | "storm",
  options?: {
    timeOfDay?: "auto" | "dawn" | "day" | "sunset" | "night";
    durationMinutes?: number | null;
  }
) =>
  fetch(`${BASE_URL}/weather`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      mode: "manual",
      condition,
      timeOfDay: options?.timeOfDay ?? "auto",
      durationMinutes: options?.durationMinutes ?? 120,
    }),
  }).then((r) => r.json());

// 4. Revert weather back to automatic live weather
export const resetWeatherToAuto = () =>
  fetch(`${BASE_URL}/weather`, {
    method: "POST",
    headers,
    body: JSON.stringify({ mode: "auto" }),
  }).then((r) => r.json());

// 5. Poll or refresh enquiries
export const fetchEnquiries = (sinceId = 0) =>
  fetch(`${BASE_URL}/enquiries?sinceId=${sinceId}`, { headers }).then((r) =>
    r.json()
  );
```
