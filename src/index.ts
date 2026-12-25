import crypto from 'node:crypto';

export type SmsProvider = 'msg91' | 'fast2sms' | 'android_sms' | 'twilio' | (string & {});
export type EmailProvider = 'sandbox' | 'resend' | 'brevo' | 'msg91' | 'hostinger' | 'gmail' | 'smtp' | (string & {});
export type PushProvider = 'web_push' | 'fcm' | 'apns' | (string & {});

export interface LayoutAuraConfig {
  clientId: string;
  clientSecret: string;
  baseUrl?: string;
}

export interface SendSmsParams {
  provider?: SmsProvider;
  to: string;
  message?: string;
  template_id?: string;
  variables?: Record<string, unknown>;
  sim_slot?: 1 | 2;
  device_id?: string;
  dlt_template_id?: string;
  msg91_template_id?: string;
  sender_id?: string;
  from_number?: string;
  failover?: boolean;
  priority_order?: SmsProvider[] | 'auto';
  device_priority_order?: Array<string | number> | 'auto';
  sim_priority_order?: Array<1 | 2> | 'auto';
  android_failover?: boolean | 'auto';
  redact_log?: boolean;
}

export interface SendEmailParams {
  provider?: EmailProvider;
  to: string | string[];
  subject?: string;
  html?: string;
  text?: string;
  from?: string;
  from_email?: string;
  reply_to?: string;
  template_id?: string;
  msg91_template_id?: string;
  variables?: Record<string, unknown>;
  failover?: boolean;
  priority_order?: EmailProvider[] | 'auto';
  account_priority_order?: string[] | 'auto';
  redact_log?: boolean;
}

export interface SendPushParams {
  provider?: PushProvider;
  user_id?: string;
  platform?: 'web' | 'android' | 'ios';
  token?: string;
  subscription?: Record<string, unknown>;
  title: string;
  body: string;
  url?: string;
  icon?: string;
  data?: Record<string, unknown>;
  failover?: boolean;
  priority_order?: PushProvider[];
}

export type InboxPlatform = 'web' | 'android' | 'ios' | 'desktop' | 'macos';
export type InboxTarget = 'user' | 'users' | 'registered' | 'anonymous' | 'all';

export type InboxCardType = 'alert' | 'like' | 'comment' | 'follow' | 'order' | 'story' | 'media' | 'html';
export type InboxStateAction = 'read' | 'unread' | 'archive' | 'delete' | 'snooze';

export interface SendInboxSignalParams {
  notification_id: string;
  target?: InboxTarget;
  user_id?: string;
  user_ids?: string[];
  platforms?: InboxPlatform[];
  /** Stored for 7 days in LayoutAura DB when title or body is provided */
  title?: string;
  body?: string;
  type?: InboxCardType;
  category?: string;
  actor?: { name: string; avatar?: string };
  badge?: string;
  thumbnail?: string;
  url?: string;
  actions?: Array<{ label: string; url?: string }>;
  pinned?: boolean;
}

export interface SaveInboxConfigParams {
  theme?: 'light' | 'dark';
  accent?: string;
  bg_color?: string;
  text_color?: string;
  show_branding?: boolean;
  allow_html?: boolean;
  bell_icon?: string;
}

export interface RegisterPushTokenParams {
  user_id: string;
  platform: 'web' | 'android' | 'ios';
  token?: string;
  subscription?: Record<string, unknown>;
  device_name?: string;
}

export interface SaveSubscriberParams {
  external_id?: string;
  email?: string;
  phone?: string;
  timezone?: string;
  custom_data?: Record<string, unknown>;
}

export interface EmailFallbackTarget {
  provider: EmailProvider;
  account_uuid?: string;
  label?: string;
}

export interface FallbackConfig {
  sms?: {
    auto_fallback?: boolean;
    provider_order?: SmsProvider[];
    android_device_order?: number[];
    android_sim_order?: Array<1 | 2>;
  };
  email?: {
    auto_fallback?: boolean;
    auto_list?: EmailFallbackTarget[];
    provider_account_fallback?: {
      hostinger?: boolean;
      gmail?: boolean;
      smtp?: boolean;
    };
  };
}

export class LayoutAuraError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'LayoutAuraError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const SDK_VERSION = '1.2.0';

export class LayoutAura {
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly baseUrl: string;

  constructor(config: LayoutAuraConfig) {
    if (!config?.clientId || !config?.clientSecret) {
      throw new Error('LayoutAura: clientId and clientSecret are required.');
    }
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.baseUrl = (config.baseUrl || 'https://layoutaura.com/api').replace(/\/+$/, '');
  }

  async request<T = Record<string, unknown>>(
    method: 'GET' | 'POST',
    path: string,
    body?: Record<string, unknown>,
    query?: Record<string, string | number | boolean | undefined>,
  ): Promise<T> {
    const cleanPath = path.replace(/^\/+/, '');
    const url = new URL(`${this.baseUrl}/${cleanPath}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
      }
    }

    const res = await fetch(url.toString(), {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Id': this.clientId,
        'X-Client-Secret': this.clientSecret,
        'X-LayoutAura-Client': `@layoutaura/sdk/${SDK_VERSION}`,
      },
      ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || data.ok === false) {
      throw new LayoutAuraError(
        String(data.error || `LayoutAura API failed with HTTP ${res.status}`),
        res.status,
        typeof data.code === 'string' ? data.code : undefined,
        data,
      );
    }

    return data as T;
  }

  readonly channels = {
    list: () => this.request('GET', '/channels'),
  };

  readonly providers = {
    list: (channel?: 'sms' | 'email' | 'push' | 'in_app') =>
      this.request('GET', '/providers', undefined, { channel }),
    save: (payload: Record<string, unknown>) => this.request('POST', '/providers/save', payload),
    toggle: (payload: Record<string, unknown>) => this.request('POST', '/providers/toggle', payload),
  };

  readonly sms = {
    send: (params: SendSmsParams) => {
      const { provider = 'msg91', ...payload } = params;
      return this.request('POST', `/sms/${encodeURIComponent(provider)}/send`, payload);
    },
    sendOtp: (payload: { mobile: string; template_id?: string; otp_length?: number; otp_expiry?: number }) =>
      this.request('POST', '/sms/msg91/otp/send', payload as unknown as Record<string, unknown>),
    verifyOtp: (payload: { mobile: string; otp: string }) =>
      this.request('POST', '/sms/msg91/otp/verify', payload as unknown as Record<string, unknown>),
    resend: (taskUuid: string, provider?: SmsProvider) =>
      this.request('POST', provider ? `/sms/${encodeURIComponent(provider)}/resend` : '/sms/resend', { task_uuid: taskUuid }),
    delete: (taskUuid: string) => this.request('POST', '/sms/delete', { task_uuid: taskUuid }),
    clear: () => this.request('POST', '/sms/clear'),
    logs: (limit = 50) => this.request('GET', '/sms', undefined, { limit }),
    get: (taskUuid: string) => this.request('GET', '/sms/get', undefined, { task_uuid: taskUuid }),
    devices: () => this.request('GET', '/sms/android_sms/devices'),
  };

  readonly email = {
    send: (params: SendEmailParams) => {
      const { provider = 'resend', ...payload } = params;
      return this.request('POST', `/email/${encodeURIComponent(provider)}/send`, payload);
    },
    resend: (taskUuid: string, provider?: EmailProvider) =>
      this.request('POST', provider ? `/email/${encodeURIComponent(provider)}/resend` : '/email/resend', { task_uuid: taskUuid }),
    delete: (taskUuid: string) => this.request('POST', '/email/delete', { task_uuid: taskUuid }),
    clear: () => this.request('POST', '/email/clear'),
    logs: (limit = 50) => this.request('GET', '/email', undefined, { limit }),
    get: (taskUuid: string) => this.request('GET', '/email/get', undefined, { task_uuid: taskUuid }),
    msg91Templates: {
      list: () => this.request('GET', '/email/msg91/templates'),
      push: (templateUuid: string) =>
        this.request('POST', '/email/msg91/templates/push', { template_uuid: templateUuid }),
      import: (payload: { msg91_template_id: string; name?: string; subject?: string; body?: string }) =>
        this.request('POST', '/email/msg91/templates/import', payload as unknown as Record<string, unknown>),
    },
  };

  readonly inbox = {
    /** Send notification (stored 7 days in LayoutAura DB when title/body provided) + live SSE ping */
    signal: (params: SendInboxSignalParams) =>
      this.request('POST', '/inbox/signal', params as unknown as Record<string, unknown>),
    /** Fetch managed 7-day feed for a user/platform with optional pagination & tab filter */
    feed: (params: {
      user_id?: string;
      user_hash?: string;
      platform?: InboxPlatform;
      mode?: 'registered' | 'anonymous';
      tab?: string;
      category?: string;
      cursor?: string;
      limit?: number;
    } = {}) =>
      this.request('GET', '/inbox/feed', undefined, {
        client_id: this.clientId,
        user_id: params.user_id,
        user_hash: params.user_hash,
        platform: params.platform,
        mode: params.mode,
        tab: params.tab,
        category: params.category,
        cursor: params.cursor,
        limit: params.limit,
      }),
    /** Persist read, unread, archive, delete, or snooze state for a user */
    state: (params: {
      action: InboxStateAction;
      id: string;
      user_id?: string;
      user_hash?: string;
      hours?: number;
      until?: string;
    }) =>
      this.request('POST', '/inbox/state', {
        client_id: this.clientId,
        user_id: params.user_id ?? '',
        ...(params.user_hash ? { user_hash: params.user_hash } : {}),
        action: params.action,
        id: params.id,
        ...(params.hours !== undefined ? { hours: params.hours } : {}),
        ...(params.until !== undefined ? { until: params.until } : {}),
      }),
    /** Read saved appearance config (theme, colors, branding, allow_html, bell_icon) */
    getConfig: () =>
      this.request('GET', '/inbox/config', undefined, { client_id: this.clientId }),
    /** Save appearance config synced to all connected <la-inbox> widgets */
    saveConfig: (config: SaveInboxConfigParams) =>
      this.request('POST', '/inbox/config', config as unknown as Record<string, unknown>),
    /** Clear ephemeral signals, managed notifications, and user state for this App */
    clear: () => this.request('POST', '/inbox/clear'),
    /** Generate HMAC-SHA256 user_hash for verified SSE / feed / state requests */
    signUserId: (userId: string): string =>
      crypto.createHmac('sha256', this.clientSecret).update(userId).digest('hex'),
    poll: (params: { user_id?: string; user_hash?: string; platform?: InboxPlatform; mode?: 'registered' | 'anonymous'; last_signal_id?: number }) =>
      this.request('GET', '/inbox/poll', undefined, {
        client_id: this.clientId,
        user_id: params.user_id,
        user_hash: params.user_hash,
        platform: params.platform,
        mode: params.mode,
        last_signal_id: params.last_signal_id,
      }),
  };

  readonly push = {
    status: () => this.request('GET', '/push/status'),
    send: (params: SendPushParams) => {
      const { provider, ...payload } = params;
      const route = provider ? `/push/${encodeURIComponent(provider)}/send` : '/push/send';
      return this.request('POST', route, payload);
    },
    registerToken: (params: RegisterPushTokenParams) =>
      this.request('POST', '/subscribers/push-token', params as unknown as Record<string, unknown>),
    listTokens: (userId?: string) =>
      this.request('GET', '/subscribers/push-tokens', undefined, { user_id: userId }),
    deleteToken: (tokenUuid: string) =>
      this.request('POST', '/subscribers/push-token/delete', { token_uuid: tokenUuid }),
    delete: (taskUuid: string) => this.request('POST', '/push/delete', { task_uuid: taskUuid }),
    clear: () => this.request('POST', '/push/clear'),
    logs: (limit = 50) => this.request('GET', '/push', undefined, { limit }),
  };

  readonly templates = {
    list: (channel?: 'email' | 'sms' | 'universal') =>
      this.request('GET', '/templates', undefined, { channel }),
    get: (templateId: string) =>
      this.request('GET', '/templates/get', undefined, { template_id: templateId }),
    save: (payload: Record<string, unknown>) => this.request('POST', '/templates/save', payload),
    delete: (templateId: string) =>
      this.request('POST', '/templates/delete', { template_id: templateId }),
  };

  readonly subscribers = {
    list: (limit = 50) => this.request('GET', '/subscribers', undefined, { limit }),
    save: (params: SaveSubscriberParams) =>
      this.request('POST', '/subscribers/save', params as unknown as Record<string, unknown>),
    send: (payload: Record<string, unknown>) => this.request('POST', '/subscribers/send', payload),
    delete: (subscriberUuid: string) =>
      this.request('POST', '/subscribers/delete', { subscriber_uuid: subscriberUuid }),
  };

  readonly topics = {
    list: () => this.request('GET', '/topics'),
    save: (payload: Record<string, unknown>) => this.request('POST', '/topics/save', payload),
    send: (payload: Record<string, unknown>) => this.request('POST', '/topics/send', payload),
  };

  readonly webhooks = {
    get: () => this.request('GET', '/webhooks'),
    save: (payload: Record<string, unknown>) => this.request('POST', '/webhooks/save', payload),
    verifySignature: (rawBody: string | Buffer, signatureHeader: string, secret: string): boolean => {
      if (!signatureHeader || !secret) return false;
      const expected = crypto
        .createHmac('sha256', secret)
        .update(rawBody)
        .digest('hex');
      const provided = signatureHeader.replace(/^sha256=/i, '').trim();
      const a = Buffer.from(expected, 'utf8');
      const b = Buffer.from(provided, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    },
  };

  readonly fallback = {
    get: () => this.request('GET', '/fallback'),
    save: (config: FallbackConfig) =>
      this.request('POST', '/fallback/save', config as unknown as Record<string, unknown>),
  };
}

export default LayoutAura;
