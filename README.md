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

## Documentation

- Full API Docs: https://layoutaura.com/docs
- Supported Apps & Integrations: https://layoutaura.com/integrations
- GitHub: https://github.com/layoutaura/layoutaura-nodejs-sdk
