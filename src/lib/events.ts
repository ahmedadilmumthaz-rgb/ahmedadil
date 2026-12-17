import { EventEmitter } from "events";
import type { Enquiry } from "./types";

export interface MobileStreamEvent {
  type: "enquiry.created" | "enquiry.updated" | "hero.updated";
  timestamp: string;
  payload: unknown;
}

// Persist emitter across Next.js hot reloads / route bundles in the same Node process
const globalForBus = globalThis as unknown as {
  __mobileEventBus?: EventEmitter;
};

function getBus(): EventEmitter {
  if (!globalForBus.__mobileEventBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    globalForBus.__mobileEventBus = emitter;
  }
  return globalForBus.__mobileEventBus;
}

export function publishMobileEvent(
  type: MobileStreamEvent["type"],
  payload: unknown
) {
  const event: MobileStreamEvent = {
    type,
    timestamp: new Date().toISOString(),
    payload,
  };
  getBus().emit("event", event);
}

export function subscribeMobileEvents(
  listener: (event: MobileStreamEvent) => void
): () => void {
  const bus = getBus();
  bus.on("event", listener);
  return () => {
    bus.off("event", listener);
  };
}

/**
 * Fires an optional outbound push webhook when a new enquiry arrives.
 * Supports:
 * - ntfy.sh topics (https://ntfy.sh/...) -> sends native mobile push title/tags/body
 * - Any JSON webhook receiver (Expo push backend, Firebase function, Telegram bridge, Discord, Slack, Zapier, Make)
 */
export async function dispatchEnquiryPushWebhook(
  webhookUrl: string,
  enquiry: Enquiry
): Promise<{ delivered: boolean; status?: number; error?: string }> {
  const target = webhookUrl.trim();
  if (!target || !/^https?:\/\//i.test(target)) {
    return { delivered: false };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const isNtfy = /ntfy\.sh\//i.test(target);

    let res: Response;
    if (isNtfy) {
      res = await fetch(target, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Title: `New Enquiry: ${enquiry.name}`,
          Priority: "4",
          Tags: "envelope,sparkles",
        },
        body: `${enquiry.project_type}${enquiry.budget ? ` (${enquiry.budget})` : ""}\nFrom: ${enquiry.email}\n\n${enquiry.message}`,
      });
    } else {
      res = await fetch(target, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "enquiry.created",
          title: `New Enquiry from ${enquiry.name}`,
          body: `${enquiry.project_type}: ${enquiry.message.slice(0, 180)}`,
          enquiry,
          sentAt: new Date().toISOString(),
        }),
      });
    }
    clearTimeout(timeout);
    return { delivered: res.ok, status: res.status };
  } catch (err) {
    return {
      delivered: false,
      error: err instanceof Error ? err.message : "Push request failed",
    };
  }
}
