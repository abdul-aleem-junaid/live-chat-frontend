"use client";
import { useState, useEffect } from "react";
import { Users, MessageCircle, Search, Plus, Loader2 } from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { CreateChatModal } from "./create-chat-modal";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/app/lib/axios-instance";
import { API_ROUTES } from "@/app/config";
import toast from "react-hot-toast";
import { Chat, ChatListItem, CreateChatUser, User } from "@/app/types";
import { useSocket } from "@/app/hooks/use-socket";

interface ChatSidebarProps {
  onChatSelect: (chat: ChatListItem) => void;
  selectedChatId?: string;
  currentUserId?: string;
}

export function ChatSidebar({
  onChatSelect,
  selectedChatId,
  currentUserId,
}: ChatSidebarProps) {
  const [chatType, setChatType] = useState<"single" | "group">("single");
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  // Listen for new messages and chats to update sidebar
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (data: { chatId: string; message: any }) => {
      // Update the specific chat with new message for immediate sidebar update
      queryClient.setQueryData(["chats"], (old: ChatListItem[] | undefined) => {
        return old?.map((chat) => {
          if (chat.id === data.chatId) {
            return {
              ...chat,
              lastMessage: data.message.content,
              timestamp: new Date(data.message.timestamp).toLocaleTimeString(),
              messages: [...chat.messages, data.message],
            };
          }
          return chat;
        });
      });
      // Also invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ["chats"] });
    };

    const handleChatCreated = (data: { chat: any }) => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      // Auto-join the new chat room
      if (data.chat._id) {
        socket.emit("join-chat", {
          chatId: data.chat._id,
          isGroup: data.chat.isGroup,
        });
      }
    };

    socket.on("new-message", handleNewMessage);
    socket.on("chat-created", handleChatCreated);

    return () => {
      socket.off("new-message", handleNewMessage);
      socket.off("chat-created", handleChatCreated);
    };
  }, [socket, queryClient]);

  const {
    data: chats = [],
    isLoading,
    error,
  } = useQuery<ChatListItem[]>({
    queryKey: ["chats"],
    queryFn: async () => {
      const response = await api.get(API_ROUTES.GET_CHATS);
      const data = response.data;

      if (!Array.isArray(data)) {
        console.error("Invalid chats data:", data);
        return [];
      }

      return data.map((chat: any): ChatListItem => {
        const otherUser = chat.participants?.find(
          (p: User) => p._id !== currentUserId
        );

        return {
          id: chat._id,
          name: chat.isGroup
            ? chat.groupName || `Group (${chat.participants?.length || 0})`
            : otherUser?.username || "Unknown",
          lastMessage: chat.lastMessage?.content || "No messages",
          timestamp: chat.lastMessage
            ? new Date(chat.lastMessage.timestamp).toLocaleTimeString()
            : "--",
          isGroup: Boolean(chat.isGroup),
          participants: chat.participants || [],
          messages: chat.messages || [],
          groupName: chat.groupName,
          groupAdmin: chat.groupAdmin,
        };
      });
    },
    staleTime: 1000 * 5,
    retry: 2,
    refetchOnWindowFocus: false,
  });

  // Debug logging
  if (error) {
    console.error("Chats query error:", error);
  }

  const createChatMutation = useMutation({
    mutationFn: async ({
      participants,
      isGroup,
      groupName,
    }: {
      participants: string[];
      isGroup: boolean;
      groupName?: string;
    }): Promise<Chat> => {
      const { data } = await api.post(API_ROUTES.CREATE_CHAT, {
        participants,
        isGroup,
        groupName,
      });
      return data;
    },
    onSuccess: (data: Chat) => {
      // Immediately add the new chat to the cache
      const otherUser = data.participants.find((p) => p._id !== currentUserId);

      const newChat: ChatListItem = {
        id: data._id,
        name: data.isGroup
          ? data.groupName || `Group (${data.participants.length})`
          : otherUser?.username || "Unknown User",
        lastMessage: "No messages",
        timestamp: "--",
        isGroup: data.isGroup || false,
        participants: data.participants,
        messages: data.messages || [],
        groupName: data.groupName,
        groupAdmin: data.groupAdmin,
      };

      // Add to cache immediately and update name properly
      queryClient.setQueryData(["chats"], (old: ChatListItem[] | undefined) => {
        const existing = old?.find((c) => c.id === data._id);
        if (existing) {
          // Update existing chat with proper name
          return old?.map((c) =>
            c.id === data._id ? { ...c, name: newChat.name } : c
          );
        }
        return old ? [...old, newChat] : [newChat];
      });

      onChatSelect(newChat);

      // Then refresh for server data
      queryClient.invalidateQueries({ queryKey: ["chats"] });

      if (data._id && socket?.connected) {
        socket.emit("join-chat", { chatId: data._id, isGroup: data.isGroup });
        // Notify all participants about the new chat
        socket.emit("chat-created", { chat: data });
      }
      toast.success(
        `${data.isGroup ? "Group chat" : "Chat"} created successfully!`
      );
    },
    onError: () => {
      toast.error("Failed to create chat");
    },
  });

  const filteredChats = chats.filter(
    (chat) =>
      chat.isGroup === (chatType === "group") &&
      chat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Get users already in chats of current type
  const usersInCurrentChatType = chats
    .filter((chat) => chat.isGroup === (chatType === "group"))
    .flatMap((chat) => chat.participants.map((p) => p._id))
    .filter((id) => id !== currentUserId);

  const handleCreateChat = (
    selectedUsers: CreateChatUser[],
    chatName?: string
  ) => {
    const participants = selectedUsers.map((user) => user.id);
    const isGroup = chatType === "group";
    createChatMutation.mutate({
      participants,
      isGroup,
      groupName: isGroup ? chatName : undefined,
    });
  };

  return (
    <div className="w-80 bg-slate-900/50 border-r border-slate-700 flex flex-col">
      <div className="p-4 border-b border-slate-700">
        <h2 className="text-xl font-semibold text-white mb-4">Chats</h2>

        <div className="flex gap-2 mb-4">
          <Button
            variant={chatType === "single" ? "default" : "outline"}
            size="sm"
            onClick={() => setChatType("single")}
            className="flex-1"
          >
            <MessageCircle className="w-4 h-4 mr-2" />
            Single
          </Button>
          <Button
            variant={chatType === "group" ? "default" : "outline"}
            size="sm"
            onClick={() => setChatType("group")}
            className="flex-1"
          >
            <Users className="w-4 h-4 mr-2" />
            Group
          </Button>
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
            <Input
              placeholder="Search chats..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-slate-800 border-slate-600"
            />
          </div>

          <Button
            onClick={() => setIsModalOpen(true)}
            className="w-full bg-linear-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white cursor-pointer"
            size="sm"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create New Chat
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="relative">
              <div className="w-8 h-8 border-2 border-purple-200 border-t-purple-600 rounded-full animate-spin"></div>
              <div
                className="absolute inset-0 w-8 h-8 border-2 border-transparent border-t-pink-400 rounded-full animate-spin"
                style={{
                  animationDirection: "reverse",
                  animationDuration: "1.5s",
                }}
              ></div>
            </div>
            <p className="text-slate-400 mt-3 animate-pulse">
              Loading chats...
            </p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 px-4">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mb-4">
              <MessageCircle className="w-8 h-8 text-red-400" />
            </div>
            <h3 className="text-red-300 font-medium mb-2">
              Failed to load chats
            </h3>
            <p className="text-slate-400 text-sm text-center">
              {(() => {
                if (error instanceof Error) {
                  return (error as any)?.response?.data?.message || error.message;
                }
                return "Something went wrong";
              })()}
            </p>
            <Button
              onClick={() =>
                queryClient.invalidateQueries({ queryKey: ["chats"] })
              }
              variant="outline"
              size="sm"
              className="mt-3"
            >
              Retry
            </Button>
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4">
            <div className="w-16 h-16 bg-linear-to-r from-purple-500/20 to-pink-500/20 rounded-full flex items-center justify-center mb-4">
              <MessageCircle className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-slate-300 font-medium mb-2">No chats found</h3>
            <p className="text-slate-400 text-sm text-center leading-relaxed">
              {searchQuery
                ? "No chats match your search"
                : `No ${chatType} chats yet`}
            </p>
            {!searchQuery && (
              <p className="text-slate-500 text-xs mt-2">
                Create a new chat to get started
              </p>
            )}
          </div>
        ) : (
          filteredChats.map((chat) => (
            <div
              key={chat.id}
              onClick={() => onChatSelect(chat)}
              className={`p-4 border-b border-slate-700/50 cursor-pointer hover:bg-slate-800/50 transition-colors ${
                selectedChatId === chat.id ? "bg-slate-800" : ""
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-medium text-white truncate">{chat.name}</h3>
                <span className="text-xs text-slate-400">{chat.timestamp}</span>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400 truncate">
                  {chat.lastMessage}
                </p>
                {chat.unreadCount && (
                  <span className="bg-purple-600 text-white text-xs rounded-full px-2 py-1 min-w-5 text-center">
                    {chat.unreadCount}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <CreateChatModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        chatType={chatType}
        onCreateChat={handleCreateChat}
        excludeUserIds={usersInCurrentChatType}
      />
    </div>
  );
}
