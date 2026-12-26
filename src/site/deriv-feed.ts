/**
 * Lightweight Deriv WebSocket client used by the landing page live tape and the
 * manual trader. It speaks the same JSON protocol as the bot engine but keeps
 * its streams separate from the bot's connection.
 */

type PendingRequest = {
    resolve: (data: DerivFrame) => void;
    reject: (error: Error) => void;
};

export type DerivFrame = Record<string, any>;

const MAX_RECONNECT_DELAY_MS = 8000;

export class DerivFeed {
    private ws: WebSocket | null = null;
    private req_id = 0;
    private pending = new Map<number, PendingRequest>();
    private listeners = new Map<number, (data: DerivFrame) => void>();
    private closed = false;
    private reconnect_attempts = 0;
    private reconnect_timer: ReturnType<typeof setTimeout> | null = null;

    onStatus?: (connected: boolean) => void;

    constructor(private readonly url: string) {}

    connect() {
        this.closed = false;
        this.open();
    }

    close() {
        this.closed = true;
        if (this.reconnect_timer) clearTimeout(this.reconnect_timer);
        this.reconnect_timer = null;
        this.listeners.clear();
        this.rejectPending(new Error('Connection closed'));
        if (this.ws) {
            this.ws.onclose = null;
            this.ws.close();
            this.ws = null;
        }
        this.onStatus?.(false);
    }

    private open() {
        const ws = new WebSocket(this.url);
        this.ws = ws;

        ws.onopen = () => {
            this.reconnect_attempts = 0;
            this.onStatus?.(true);
        };

        ws.onmessage = event => {
            try {
                this.handle(JSON.parse(event.data));
            } catch (error) {
                console.error('[JX] Unreadable Deriv message', error);
            }
        };

        ws.onclose = () => {
            if (this.ws === ws) this.ws = null;
            if (this.closed) return;
            this.onStatus?.(false);
            this.listeners.clear();
            this.rejectPending(new Error('Connection lost'));
            this.scheduleReconnect();
        };

        ws.onerror = () => {
            // The close event that follows drives the reconnect.
        };
    }

    private scheduleReconnect() {
        if (this.reconnect_timer) return;
        const delay = Math.min(1500 * 2 ** this.reconnect_attempts, MAX_RECONNECT_DELAY_MS);
        this.reconnect_attempts += 1;
        this.reconnect_timer = setTimeout(() => {
            this.reconnect_timer = null;
            if (!this.closed) this.open();
        }, delay);
    }

    private rejectPending(error: Error) {
        this.pending.forEach(({ reject }) => reject(error));
        this.pending.clear();
    }

    private send(payload: Record<string, unknown>, req_id: number) {
        this.ws?.send(JSON.stringify({ ...payload, req_id }));
    }

    private handle(data: DerivFrame) {
        const id: number | undefined = data.req_id;
        if (typeof id !== 'number') return;

        const listener = this.listeners.get(id);
        if (listener) listener(data);

        const pending = this.pending.get(id);
        if (!pending) return;
        this.pending.delete(id);

        if (data.error) {
            this.listeners.delete(id);
            pending.reject(new Error(data.error.message || data.error.code || 'Request failed'));
            return;
        }
        pending.resolve(data);
    }

    request<T extends DerivFrame = DerivFrame>(payload: Record<string, unknown>): Promise<T> {
        return new Promise((resolve, reject) => {
            if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
                reject(new Error('Not connected to Deriv'));
                return;
            }
            const req_id = ++this.req_id;
            this.pending.set(req_id, { resolve: resolve as PendingRequest['resolve'], reject });
            this.send(payload, req_id);
        });
    }

    /** Subscribes to a streaming request. Every streamed frame (including the first) goes to onData. */
    subscribe(payload: Record<string, unknown>, onData: (data: DerivFrame) => void): Promise<() => void> {
        return new Promise((resolve, reject) => {
            if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
                reject(new Error('Not connected to Deriv'));
                return;
            }
            const req_id = ++this.req_id;
            let stream_id: string | undefined;

            this.listeners.set(req_id, data => {
                if (data.subscription?.id) stream_id = data.subscription.id;
                onData(data);
            });

            this.pending.set(req_id, {
                resolve: () => {
                    resolve(() => {
                        this.listeners.delete(req_id);
                        if (stream_id && this.ws?.readyState === WebSocket.OPEN) {
                            this.send({ forget: stream_id }, ++this.req_id);
                        }
                    });
                },
                reject,
            });

            this.send({ ...payload, subscribe: 1 }, req_id);
        });
    }
}
