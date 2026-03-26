import {
  socketFrameSchema,
  type SocketFrame
} from "@/types";

type SessionPayload = {
  type: "answer" | "finalize";
  content: string;
};

type SessionWebSocketHandlers = {
  onOpen?: () => void;
  onMessage?: (frame: SocketFrame) => void;
  onClose?: () => void;
  onError?: (error: Error) => void;
};

export class SessionWebSocket {
  private socket: WebSocket | null = null;

  constructor(
    private readonly sessionId: string,
    private readonly handlers: SessionWebSocketHandlers
  ) {}

  connect(): void {
    const baseUrl = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000";
    const socketUrl = new URL(`/ws/session/${this.sessionId}`, baseUrl);
    this.socket = new WebSocket(socketUrl);

    this.socket.onopen = () => this.handlers.onOpen?.();
    this.socket.onclose = () => this.handlers.onClose?.();
    this.socket.onerror = () =>
      this.handlers.onError?.(new Error("The WebSocket connection closed unexpectedly."));
    this.socket.onmessage = (event) => {
      try {
        const frame = socketFrameSchema.parse(JSON.parse(event.data));
        this.handlers.onMessage?.(frame);
      } catch {
        this.handlers.onError?.(new Error("Prompfi received an invalid stream frame."));
      }
    };
  }

  send(payload: SessionPayload): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("The session is not connected yet.");
    }
    this.socket.send(JSON.stringify(payload));
  }

  close(): void {
    this.socket?.close();
    this.socket = null;
  }
}
