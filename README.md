# `@layoutaura/sdk`

Official, zero-dependency **Node.js & TypeScript SDK** for **[LayoutAura Notification Engine](https://layoutaura.com)**.

Works natively across **Express**, **NestJS**, **Next.js (App Router & Pages)**, **Fastify**, **Hono**, **Cloudflare Workers**, and **Node.js 18+**.

## Installation

```bash
npm install @layoutaura/sdk
```

## Quick Start

```ts
import { LayoutAura } from '@layoutaura/sdk';

const layoutaura = new LayoutAura({
  clientId: process.env.LAYOUTAURA_CLIENT_ID!,
  clientSecret: process.env.LAYOUTAURA_CLIENT_SECRET!,
});

// 1. Send SMS with Automatic Provider Failover
await layoutaura.sms.send({
  provider: 'msg91',
  to: '+919876543210',
  message: 'Your OTP is 482910',
  failover: true,
  priority_order: ['msg91', 'fast2sms', 'android_sms'],
});

// 2. Send Email via Resend, Brevo, Hostinger, Gmail, or SMTP
await layoutaura.email.send({
  provider: 'resend',
  to: 'user@example.com',
  subject: 'Welcome to LayoutAura',
  html: '<h1>Welcome!</h1>',
  failover: true,
  priority_order: ['resend', 'brevo', 'smtp'],
});

// 3. Send Push Notification (Web Push VAPID, FCM, APNs)
await layoutaura.push.send({
  user_id: 'user_123',
  title: 'Order Shipped',
  body: 'Order #1045 is out for delivery.',
  url: 'https://layoutaura.com',
  failover: true,
});
```

## Framework Examples

- **Next.js App Router (`app/api/notify/route.ts`):** Import `LayoutAura` directly inside your Route Handler or Server Action.
- **Express:** Call `layoutaura.sms.send(...)` in any route, and verify webhooks with `layoutaura.webhooks.verifySignature(req.body, req.headers['x-layoutaura-signature'], secret)`.
- **NestJS:** Provide `new LayoutAura(...)` in an `@Injectable()` service and inject it into any controller.

## In-App Inbox UI (`<la-inbox>` v1.9.0)

Drop a real-time Bell Popover or Full Inbox Page into any website or mobile WebView using **Managed 7-Day Storage + Live SSE**:

```html
<!-- Frontend (only client-id — never put client_secret in browser HTML) -->
<script src="https://cdn.jsdelivr.net/gh/layoutaura/inbox@main/la-inbox.js" defer></script>
<la-inbox mode="popover" client-id="YOUR_CLIENT_ID" user-id="user_123" platform="web"></la-inbox>
```

```ts
// Backend (@layoutaura/sdk v1.3.0+)
await layoutaura.inbox.signal({
  notification_id: 'ntf_101',
  title: 'Payment Received',
  body: '<b>₹500</b> added to your wallet.',
  category: 'billing',
  target: 'user',
  user_id: 'user_123',
});

// Optional: HMAC-sign user_id for Strict HMAC mode (require_inbox_hmac)
const userHash = layoutaura.inbox.signUserId('user_123');
```

### Inbox API Endpoints

| Method & Endpoint | Auth | Purpose | Request / Query Structure | Response |
| :--- | :--- | :--- | :--- | :--- |
| **`POST /api/inbox/signal`** | `X-Client-Id` + `X-Client-Secret` | Save notification (7-day TTL) & broadcast live SSE ping | `{ notification_id, title, body, type?, category?, badge?, thumbnail?, url?, actor?, actors?, count?, group_items?, actions?, pinned?, target, user_id?, user_ids?, platforms? }` | `{ ok, signal_id, signal_uuid, notification_id, stored_content, retention_days: 7 }` |
| **`GET /api/inbox/feed`** | Public (`client_id` + optional/strict `user_hash`) | Fetch paginated notifications from LayoutAura DB | `?client_id=&user_id=&user_hash=&platform=&mode=&tab=&category=&cursor=&limit=` | `{ ok, storage: "layoutaura_managed_7d", unread, has_more, next_cursor, items }` |
| **`POST /api/inbox/state`** | Public (`client_id` + optional/strict `user_hash`) | Persist per-user item actions | `{ client_id, user_id, user_hash?, action: "read"\|"unread"\|"archive"\|"delete"\|"snooze", id: "<id>"\|"all", hours?, until? }` | `{ ok, action, id }` |
| **`GET /api/inbox/stream`** | Public (`client_id` + optional/strict `user_hash`) | Real-time SSE wake-up stream | `?client_id=&user_id=&user_hash=&platform=&mode=&last_signal_id=` | `event: inbox_signal` (`{ signal_id, notification_id, ts }`) |
| **`GET /api/inbox/poll`** | Public (`client_id` + optional/strict `user_hash`) | Polling fallback for restricted networks | `?client_id=&user_id=&user_hash=&platform=&mode=&last_signal_id=` | `{ ok, signals, last_signal_id }` |
| **`GET /api/inbox/config`** | Public (`client_id`) | Auto-load saved UI appearance & bell icon | `?client_id=` | `{ ok, configured, config }` |
| **`POST /api/inbox/config`** | `X-Client-Id` + `X-Client-Secret` | Save UI appearance, bell icon & security settings | `{ theme, accent, bg_color, text_color, show_branding, allow_html, bell_icon, require_inbox_hmac, allowed_origins }` | `{ ok, saved, config }` |
| **`POST /api/inbox/clear`** | `X-Client-Id` + `X-Client-Secret` | Delete all signals, notifications & user state for App | `{}` | `{ ok, cleared, notifications_cleared }` |

### `<la-inbox>` Features & Implementation

| Category | Feature | API / Attribute / Payload | How to Implement |
| :--- | :--- | :--- | :--- |
| **Embed** | Permanent CDN Script | `https://cdn.jsdelivr.net/gh/layoutaura/inbox@main/la-inbox.js` | Add `<script src="...la-inbox.js" defer></script>` once in `<head>`. |
| **Modes** | Bell Popover / Full Page | `mode="popover"` or `mode="page"` | Add `inbox-url="/inbox"` & `see-more-label="See more →"` on popover. |
| **Hosted View** | Iframe / Mobile WebView | `https://layoutaura.com/embed/inbox?client_id=...&user_id=...&platform=android` | Load inside Android WebView, iOS WKWebView, Flutter, or `<iframe>`. |
| **Targeting** | User / Group / Guest / Platform | `target` + `platforms: ["web","android","ios","desktop","macos"]` | Pass in `POST /api/inbox/signal`; widget sends `user-id` & `platform` automatically. |
| **Feed UX** | Pagination / Infinite Scroll | `{ unread, has_more, next_cursor, items }` | Built-in `IntersectionObserver` + **`Load more`** fallback; preserves scroll. |
| **Feed UX** | Read / Unread / Archive / Snooze / Delete | `POST /api/inbox/state` | Hover/touch quick actions + bulk **`Archive all`** & **`Mark all read`**. |
| **Feed UX** | Cross-Tab Sync & Seen/Read | Automatic (`BroadcastChannel`) | Opening bell clears badge (seen); actions sync across tabs instantly. |
| **Feed UX** | Custom Tabs & Pinned Items | `tabs='[...]'`, `"pinned": true` | Live counts per tab; pinned cards stick to top with **`📌 Pinned`** badge. |
| **Feed UX** | Custom Empty States | `empty-states='{...}'` | JSON map keyed by tab ID (`all`, `unread`, `archived`, or custom). |
| **Rich Cards** | Custom HTML Card Mode | `"type": "html"`, `allow-html="true"` | Full card HTML + safe inline `style="..."` (`max-height: 280px`, DOM sanitizer). |
| **Rich Cards** | Grouped Digest Cards | `"type": "group"`, `actors`, `count`, `group_items` | Overlapping avatar stack + summary + expandable **`Show details ▼`** list. |
| **Actions** | Async Inline Action Buttons | `actions: [{ label, action, payload, action_url, style, done_label }]` | Handle via `el.onAction`, `la:action` event, or `action_url` (spinner + **`Retry`**). |
| **Styling** | Theme, Colors & Bell Icon | `theme`, `accent`, `bg-color`, `text-color`, `show-branding`, `bell-icon` | Synced from Dashboard; inline HTML attributes always override server config. |
| **A11y / Keys** | Keyboard & Mobile Sheet | Built-in | `j`/`k`/`↓`/`↑`, `Enter`, `e`, `Shift+A`, `Esc`, focus trap, `≤640px` bottom sheet. |
| **Security** | Strict HMAC & CORS Allowlist | `user-hash`, `require_inbox_hmac`, `allowed_origins` | Reject unsigned `user_id` calls with `401`; restrict CORS origins per app. |
| **Security** | DOM Allowlist Sanitizer | Automatic | Blocks `<script>`, `<iframe>`, `on*`, `javascript:`, `position: fixed`, `data:image/svg+xml`. |
| **SDK** | Node.js & Edge ESM | `@layoutaura/sdk` (`v1.3.0`) | `.inbox.signal()`, `.feed()`, `.state()`, `.getConfig()`, `.saveConfig()`, `.clear()`, `.signUserId()`. |

## Documentation

- Full API Docs: https://layoutaura.com/docs
- Inbox UI Docs: https://layoutaura.com/docs/inbox
- Supported Apps & Integrations: https://layoutaura.com/integrations
- GitHub: https://github.com/layoutaura/layoutaura-nodejs-sdk
