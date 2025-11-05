"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Send, Paperclip, Smile } from "lucide-react";
import {
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";

import { Input } from "../ui/input";
import { Button } from "../ui/button";
import api from "@/app/lib/axios-instance";
import { API_ROUTES } from "@/app/config";
import { useSocket } from "@/app/hooks/use-socket";
import type { ChatListItem, Message } from "@/app/types";

interface ChatWindowProps {
  chat: ChatListItem;
}

interface MessageResponse {
  messages: Message[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
}

interface SocketMessageData {
  chatId: string;
  message: Message;
}

export function ChatWindow({ chat }: ChatWindowProps) {
  const [message, setMessage] = useState("");
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const lastFetchTime = useRef(0);
  const { socket, isConnected } = useSocket();

  const currentUserId = session?.user?.id || session?.user?._id;

  // Infinite query for messages with proper typing
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
    isLoading,
    error,
  } = useInfiniteQuery<MessageResponse>({
    queryKey: ["chat-messages", chat.id],
    queryFn: async ({ pageParam = 1 }) => {
      const response = await api.get<MessageResponse>(
        `${API_ROUTES.GET_CHAT_MESSAGES(chat.id)}?page=${pageParam}&limit=20`
      );
      return response.data;
    },
    getNextPageParam: (lastPage) =>
      lastPage.pagination?.hasMore ? lastPage.pagination.page + 1 : undefined,
    initialPageParam: 1,
    enabled: !!chat.id,
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 10, // 10 minutes
    refetchOnWindowFocus: false,
    retry: 2,
  });

  // Combine and order messages properly
  const messages =
    data?.pages
      .slice()
      .reverse()
      .flatMap((page) => page.messages) || [];

  // Get display name with proper fallback
  const getDisplayName = useCallback(() => {
    const chats = queryClient.getQueryData<ChatListItem[]>(["chats"]) || [];
    const liveChat = chats.find((c) => c.id === chat.id);
    const currentChat = liveChat || chat;

    if (
      currentChat.name &&
      currentChat.name !== "Unknown User" &&
      currentChat.name !== "Unknown"
    ) {
      return currentChat.name;
    }

    if (currentChat.isGroup) {
      return (
        currentChat.groupName || `Group (${currentChat.participants.length})`
      );
    }

    return "Loading...";
  }, [chat, queryClient]);

  const displayName = getDisplayName();

  // Socket connection management
  useEffect(() => {
    if (socket?.connected && chat.id) {
      socket.emit("join-chat", { chatId: chat.id, isGroup: chat.isGroup });
      socket.emit("join-chats");
    }
  }, [socket, chat.id, chat.isGroup]);

  // Intersection Observer for smooth infinite scroll
  useEffect(() => {
    if (!loadMoreRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const now = Date.now();
        const shouldFetch =
          entry.isIntersecting &&
          hasNextPage &&
          !isFetchingNextPage &&
          now - lastFetchTime.current > 1000;

        if (shouldFetch) {
          lastFetchTime.current = now;

          const container = messagesContainerRef.current;
          if (!container) return;

          const scrollHeightBefore = container.scrollHeight;
          const scrollTopBefore = container.scrollTop;

          fetchNextPage().then(() => {
            requestAnimationFrame(() => {
              if (container) {
                const scrollHeightAfter = container.scrollHeight;
                const heightDifference = scrollHeightAfter - scrollHeightBefore;
                container.scrollTop = scrollTopBefore + heightDifference;
              }
            });
          });
        }
      },
      {
        threshold: 0.8,
        rootMargin: "20px",
      }
    );

    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Auto scroll to bottom on initial load
  useEffect(() => {
    if (
      data?.pages.length === 1 &&
      messages.length > 0 &&
      messagesEndRef.current
    ) {
      messagesEndRef.current.scrollIntoView({ behavior: "instant" });
    }
  }, [data?.pages.length, messages.length]);

  // Socket message handler with proper typing
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (data: SocketMessageData) => {
      if (data.chatId === chat.id) {
        refetch();
      }

      queryClient.setQueryData<ChatListItem[]>(["chats"], (old) => {
        if (!old) return old;

        return old.map((c) => {
          if (c.id === data.chatId) {
            const filteredMessages = c.messages.filter(
              (m) => !m._id?.startsWith("temp-")
            );
            return {
              ...c,
              messages: [...filteredMessages, data.message],
              lastMessage: data.message.content,
              timestamp: new Date().toLocaleTimeString(),
            };
          }
          return c;
        });
      });
    };

    const handleError = (error: { message: string }) => {
      toast.error(error.message || "Connection error");
    };

    socket.on("new-message", handleNewMessage);
    socket.on("error", handleError);

    return () => {
      socket.off("new-message", handleNewMessage);
      socket.off("error", handleError);
    };
  }, [socket, chat.id, queryClient, refetch]);

  // Send message mutation with proper error handling
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      if (socket && isConnected) {
        socket.emit("send-message", {
          chatId: chat.id,
          content,
          isGroup: chat.isGroup,
        });
        return { success: true };
      } else {
        const response = await api.post(API_ROUTES.SEND_MESSAGE, {
          chatId: chat.id,
          content,
        });
        return response.data;
      }
    },
    onSuccess: () => {
      setMessage("");
      if (!socket || !isConnected) {
        refetch();
      }
    },
    onError: (error) => {
      toast.error("Failed to send message");
    },
  });

  const handleSend = useCallback(() => {
    const trimmedMessage = message.trim();
    if (trimmedMessage) {
      sendMessageMutation.mutate(trimmedMessage);
    }
  }, [message, sendMessageMutation]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  // Loading state
  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900/30">
        <div className="flex items-center space-x-2 text-slate-400">
          <div className="w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
          <span>Loading messages...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900/30">
        <div className="text-center text-slate-400">
          <p>Failed to load messages</p>
          <Button
            onClick={() => refetch()}
            variant="outline"
            size="sm"
            className="mt-2"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-900/30">
      {/* Chat Header */}
      <header className="p-4 border-b border-slate-700 bg-slate-900/50">
        <div className="flex items-center">
          <div className="w-10 h-10 bg-linear-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center text-white font-semibold">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="ml-3">
            <h3 className="font-semibold text-white">{displayName}</h3>
            <p className="text-sm text-slate-400">
              {chat.isGroup ? "Group chat" : "Online"}
            </p>
          </div>
        </div>
      </header>

      {/* Messages Container */}
      <main
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 chat-scrollbar"
      >
        {/* Load More Trigger */}
        {hasNextPage && (
          <div
            ref={loadMoreRef}
            className="flex justify-center py-4 min-h-[60px]"
          >
            {isFetchingNextPage ? (
              <div className="flex items-center space-x-2 text-slate-400">
                <div className="w-4 h-4 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
                <span className="text-sm">Loading...</span>
              </div>
            ) : (
              <div className="text-xs text-slate-500 opacity-50">
                ↑ Scroll up for older messages
              </div>
            )}
          </div>
        )}

        {/* Messages List */}
        {messages.map((msg, index) => {
          const isOwn =
            msg.sender._id === currentUserId ||
            msg.sender._id === session?.user?.id;

          return (
            <article
              key={`${msg._id}-${index}`}
              className={`flex ${isOwn ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                  isOwn
                    ? "bg-linear-to-r from-purple-600 to-pink-600 text-white"
                    : "bg-slate-700 text-white"
                }`}
              >
                {!isOwn && chat.isGroup && (
                  <p className="text-xs text-slate-300 mb-1">
                    {msg.sender.username}
                  </p>
                )}
                <p className="text-sm break-word">{msg.content}</p>
                <time
                  className={`text-xs mt-1 block ${
                    isOwn ? "text-purple-100" : "text-slate-400"
                  }`}
                  dateTime={msg.timestamp}
                >
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </time>
              </div>
            </article>
          );
        })}

        <div ref={messagesEndRef} />
      </main>

      {/* Message Input */}
      <footer className="p-4 border-t border-slate-700 bg-slate-900/50">
        <div className="flex items-center space-x-2">
          <div className="flex-1 relative">
            <Input
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              className="bg-slate-800 border-slate-600 pr-10"
              disabled={sendMessageMutation.isPending}
              maxLength={1000}
            />
          </div>

          <Button
            onClick={handleSend}
            disabled={!message.trim() || sendMessageMutation.isPending}
            className="bg-linear-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </footer>
    </div>
  );
}
