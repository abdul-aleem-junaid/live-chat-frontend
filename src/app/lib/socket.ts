import { io, Socket } from "socket.io-client";
import { getSession } from "next-auth/react";

class SocketManager {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private connecting = false;

  async connect(): Promise<Socket> {
    if (this.socket?.connected) return this.socket;
    if (this.connecting) return this.socket!;

    this.connecting = true;
    try {
      const session = await getSession();
      if (!session?.accessToken) throw new Error("No auth token");

      this.socket = io(
        process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") ||
          "http://localhost:8000",
        {
          auth: { token: session.accessToken },
          transports: ["websocket", "polling"],
          timeout: 20000,
          forceNew: false,
        }
      );

      this.setupEventHandlers();
      this.connecting = false;
      return this.socket;
    } catch (error) {
      this.connecting = false;
      throw error;
    }
  }

  private setupEventHandlers() {
    if (!this.socket) return;

    this.socket.on("connect", () => {
      this.reconnectAttempts = 0;
      this.socket?.emit("join-chats");
    });

    this.socket.on("connect_error", (error) => {
      console.error("Socket connection error:", error);
      this.handleReconnect();
    });
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      setTimeout(() => this.connect(), 1000 * this.reconnectAttempts);
    }
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.connecting = false;
    this.reconnectAttempts = 0;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  joinChat(chatId: string, isGroup: boolean = false): void {
    if (this.socket?.connected) {
      this.socket.emit("join-chat", { chatId, isGroup });
    } else {
      console.warn("Cannot join chat - socket not connected");
    }
  }

  rejoinAllChats(): void {
    if (this.socket?.connected) {
      this.socket.emit("join-chats");
    }
  }

  sendMessage(
    chatId: string,
    content: string,
    isGroup: boolean = false
  ): boolean {
    if (this.socket?.connected) {
      this.socket.emit("send-message", { chatId, content, isGroup });
      return true;
    }
    console.warn("Cannot send message - socket not connected");
    return false;
  }
}

export const socketManager = new SocketManager();
