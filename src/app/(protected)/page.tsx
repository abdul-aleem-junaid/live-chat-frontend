"use client";
import { useState, useEffect } from "react";
import { Button } from "../components/ui/button";
import { signOut, useSession } from "next-auth/react";
import { ROUTES } from "../config";
import { Loading } from "../components/ui/loading";
import { ChatSidebar } from "../components/chat/chat-sidebar";
import { ChatWindow } from "../components/chat/chat-window";
import { EmptyState } from "../components/chat/empty-state";
import { ChatListItem, CreateChatUser } from "../types";
import { useSocket } from "../hooks/use-socket";
import { useQueryClient } from "@tanstack/react-query";

export default function Home() {
  const { data: session, status } = useSession();
  const [selectedChat, setSelectedChat] = useState<ChatListItem | null>(null);
  const { socket, isConnected } = useSocket();
  const queryClient = useQueryClient();

  // Global socket listener for all messages and new chats
  useEffect(() => {
    if (!socket) return;

    const handleGlobalMessage = (data: { chatId: string; message: any }) => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
    };

    const handleGlobalNewChat = (data: { chat: any }) => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      // Auto-join the new chat room
      if (data.chat._id) {
        socket.emit("join-chat", {
          chatId: data.chat._id,
          isGroup: data.chat.isGroup,
        });
      }
    };

    socket.on("new-message", handleGlobalMessage);
    socket.on("new-chat", handleGlobalNewChat);

    return () => {
      socket.off("new-message", handleGlobalMessage);
      socket.off("new-chat", handleGlobalNewChat);
    };
  }, [socket, queryClient]);

  if (status === "loading") {
    return <Loading />;
  }

  return (
    <div className="h-screen bg-linear-to-br from-slate-900 via-purple-900 to-slate-900 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-700 bg-slate-900/50 backdrop-blur-xl">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold bg-linear-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
            Live Chat
          </h1>
          <div className="flex items-center gap-4">
            <span className="text-slate-300">
              Welcome, {session?.user?.username || "User"}!
            </span>
            <Button
              onClick={() => signOut({ callbackUrl: ROUTES.SIGN_IN })}
              variant="outline"
              size="sm"
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              Logout
            </Button>
          </div>
        </div>
      </div>

      {/* Chat Interface */}
      <div className="flex-1 flex overflow-hidden">
        <ChatSidebar
          onChatSelect={setSelectedChat}
          selectedChatId={selectedChat?.id}
          currentUserId={session?.user?.id}
        />
        {selectedChat ? <ChatWindow chat={selectedChat} /> : <EmptyState />}
      </div>
    </div>
  );
}
