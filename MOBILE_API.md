# Ahmed Adil Portfolio — Mobile Companion API

Use these CORS-enabled REST & SSE endpoints to build your native mobile app (React Native / Expo, Flutter, SwiftUI, Kotlin) or use the built-in installable PWA at **`/remote`**.

## Authentication

Get your secret API token from **Studio CMS (`/admin`) → Dynamic Hero → Real-Life Triggers & 1-Tap Remote API**.

Pass it in any of the following ways:

- `Authorization: Bearer <TOKEN>` *(recommended for mobile apps)*
- `X-API-Key: <TOKEN>`
- `?token=<TOKEN>` *(convenient for SSE `EventSource` or 1-tap iOS Shortcuts)*

---

## Endpoints

### 1. Bootstrap App State (`GET /api/mobile/bootstrap`)
Call once on app launch to hydrate your entire mobile UI in a single request.

**Response (`200 OK`):**
```json
{
  "serverTime": "2026-12-17T03:00:00.000Z",
  "hero": {
    "activeActionId": 1,
    "fallbackActionId": 1,
    "actionExpiresAt": null,
    "customCaption": "",
    "effectiveCaption": "Ideas into experiences",
    "weatherMode": "auto",
    "locationName": "Nellaidhoo, Maldives",
    "latitude": 6.7151,
    "longitude": 72.9468,
    "backdropUrl": "https://yourdomain.com/images/backdrops/night-clear.jpg",
    "activeAction": { "id": 1, "slug": "planning", "name": "Dreaming & Planning", "badge": "Planning" }
  },
  "weather": {
    "source": "live",
    "location": "Nellaidhoo, Maldives",
    "temperatureC": 27,
    "condition": "clear",
    "conditionLabel": "Mostly Clear",
    "timeOfDay": "night"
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
- You can pass either `actionId` (number) or `slug` (string).
- Omit `durationMinutes` (or set `useDefaultDuration: true`) to automatically apply that action's CMS default timer (e.g., `45m` for Coffee Break, `90m` for Football).
- Pass `"durationMinutes": null` to keep it active permanently until changed.

---

### 4. Receive Enquiries (`GET /api/mobile/enquiries`)
Fetch contact form submissions for your mobile inbox.

**Query Parameters:**
- `status`: `all` (default) | `new` | `read` | `replied` | `archived`
- `sinceId`: numeric ID (returns only newer enquiries where `id > sinceId` — great for background polling!)
- `since`: ISO timestamp
- `limit`: `1`–`200` (default `50`)

**Response (`200 OK`):**
```json
{
  "serverTime": "2026-12-17T03:05:00.000Z",
  "total": 12,
  "unreadCount": 2,
  "enquiries": [
    {
      "id": 12,
      "name": "Amina Hassan",
      "email": "amina@example.com",
      "project_type": "Business Support & Administration",
      "budget": "$500 – $1,500",
      "message": "Need help registering a new business.",
      "status": "new",
      "created_at": "2026-12-17 03:01:22"
    }
  ]
}
```

---

### 5. Update / Delete Enquiry (`PATCH` / `DELETE /api/mobile/enquiries/:id`)
Mark an enquiry `read`, `replied`, or `archived` directly from your app:
```json
{ "status": "replied" }
```

---

### 6. Real-Time Push Stream (`GET /api/mobile/stream`)
Server-Sent Events (SSE) stream that pushes live events to connected mobile apps:
- `event: enquiry.created` — fires the instant someone submits the website contact form
- `event: enquiry.updated` — fires when an enquiry status changes
- `event: hero.updated` — fires when the live hero action changes from CMS, iOS Shortcut, GitHub, or another device

---

### 7. Lock-Screen Mobile Push Notifications (When App Is Closed)
In **Studio CMS → Dynamic Hero → New Enquiry Push Webhook URL**, paste any push endpoint:
- **Zero-code instant mobile push via `ntfy.sh`**: Install the free **ntfy** app on iOS/Android, subscribe to a private topic (e.g. `https://ntfy.sh/ahmed-studio-9f8a2c`), paste that URL into CMS, and click **Test Push**. Every website enquiry sends a native phone notification instantly!
- **Custom Expo / Firebase / Telegram backend**: Point the URL to your push relay; it receives a JSON `POST` payload:
  ```json
  {
    "event": "enquiry.created",
    "title": "New Enquiry from Amina Hassan",
    "body": "Business Support & Administration: Need help registering...",
    "enquiry": { ... }
  }
  ```

---

## Quick React Native / Expo Example

```ts
const BASE_URL = "https://yourdomain.com/api/mobile";
const TOKEN = "YOUR_SECRET_TOKEN";

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  "Content-Type": "application/json",
};

// 1. Load actions + enquiries on app open
export const fetchBootstrap = () =>
  fetch(`${BASE_URL}/bootstrap`, { headers }).then((r) => r.json());

// 2. 1-Tap activate an action
export const activateAction = (actionId: number) =>
  fetch(`${BASE_URL}/actions/activate`, {
    method: "POST",
    headers,
    body: JSON.stringify({ actionId, useDefaultDuration: true }),
  }).then((r) => r.json());

// 3. Poll or refresh enquiries
export const fetchEnquiries = (sinceId = 0) =>
  fetch(`${BASE_URL}/enquiries?sinceId=${sinceId}`, { headers }).then((r) =>
    r.json()
  );
```
