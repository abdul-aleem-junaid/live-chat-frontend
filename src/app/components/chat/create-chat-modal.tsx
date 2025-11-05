"use client";
import { useState, useEffect, useMemo } from "react";
import { X, Check, Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { useQuery } from "@tanstack/react-query";
import api from "@/app/lib/axios-instance";
import { API_ROUTES } from "@/app/config";
import { CreateChatUser, User } from "@/app/types";

interface CreateChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  chatType: "single" | "group";
  onCreateChat: (selectedUsers: CreateChatUser[], chatName?: string) => void;
  excludeUserIds?: string[];
}

export function CreateChatModal({
  isOpen,
  onClose,
  chatType,
  onCreateChat,
  excludeUserIds = [],
}: CreateChatModalProps) {
  const [selectedUsers, setSelectedUsers] = useState<CreateChatUser[]>([]);
  const [chatName, setChatName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const {
    data: users = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["users", debouncedQuery],
    queryFn: async () => {
      try {
        const { data } = await api.get(
          API_ROUTES.GET_ALL_USERS.replace("searchQuery", encodeURIComponent(debouncedQuery))
        );
        return (data.users || []).map((user: User): CreateChatUser => ({
          id: user._id,
          name: user.username,
          username: user.username,
          isOnline: Math.random() > 0.5
        }));
      } catch {
        return [];
      }
    },
    enabled: isOpen,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const displayUsers = useMemo(() => {
    const safeUsers = Array.isArray(users) ? users : [];
    const availableUsers = safeUsers.filter((user) => !excludeUserIds.includes(user.id));
    if (!debouncedQuery.trim()) return availableUsers;
    return availableUsers.filter((user) =>
      user?.name?.toLowerCase()?.includes(debouncedQuery.toLowerCase()) ||
      user?.username?.toLowerCase()?.includes(debouncedQuery.toLowerCase())
    );
  }, [users, debouncedQuery, excludeUserIds]);

  const resetModal = () => {
    setSelectedUsers([]);
    setChatName("");
    setSearchQuery("");
    setDebouncedQuery("");
  };

  useEffect(() => {
    if (!isOpen) resetModal();
  }, [isOpen]);

  const handleUserSelect = (user: CreateChatUser) => {
    if (chatType === "single") {
      setSelectedUsers([user]);
    } else {
      setSelectedUsers((prev) =>
        prev.find((u) => u.id === user.id)
          ? prev.filter((u) => u.id !== user.id)
          : [...prev, user]
      );
    }
  };

  const handleCreate = () => {
    if (selectedUsers.length > 0) {
      onCreateChat(selectedUsers, chatType === "group" ? chatName : undefined);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-xl border border-slate-700 w-full max-w-md max-h-[80vh] flex flex-col">
        <div className="p-4 border-b border-slate-700 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">
            Create {chatType === "group" ? "Group" : "Single"} Chat
          </h3>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-4 space-y-4 flex-1 overflow-hidden flex flex-col">
          {chatType === "group" && (
            <Input
              placeholder="Group name..."
              value={chatName}
              onChange={(e) => setChatName(e.target.value)}
              className="bg-slate-800 border-slate-600"
            />
          )}

          <Input
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-slate-800 border-slate-600"
          />

          <div className="flex-1 overflow-y-auto space-y-2">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
                <span className="ml-2 text-slate-400">Loading users...</span>
              </div>
            ) : error ? (
              <div className="text-center py-8 text-red-400">
                Failed to load users
              </div>
            ) : displayUsers.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                {debouncedQuery ? "No users found" : "No users available"}
              </div>
            ) : (
              displayUsers.map((user) => {
                const isSelected = selectedUsers.find(
                  (u) => u.id === user.id
                );
                return (
                  <div
                    key={user.id}
                    onClick={() => handleUserSelect(user)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors border ${
                      isSelected
                        ? "bg-purple-600/20 border-purple-500"
                        : "bg-slate-800 border-slate-700 hover:bg-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <div className="w-8 h-8 bg-linear-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center text-white text-sm font-semibold">
                            {user.username.charAt(0)}
                          </div>
                          {user.isOnline && (
                            <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-900"></div>
                          )}
                        </div>
                        <div>
                          <p className="text-white font-medium">{user.name}</p>
                          <p className="text-slate-400 text-sm">@{user.username}</p>
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="w-5 h-5 text-purple-400" />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-700 flex gap-2">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            disabled={
              selectedUsers.length === 0 ||
              (chatType === "group" && !chatName.trim())
            }
            className="flex-1 bg-linear-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white cursor-pointer"
          >
            Create Chat
          </Button>
        </div>
      </div>
    </div>
  );
}
