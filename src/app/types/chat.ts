export interface User {
  _id: string;
  username: string;
  email?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  _id?: string;
  sender: User;
  content: string;
  timestamp: string;
}

export interface Chat {
  _id: string;
  participants: User[];
  messages: Message[];
  isGroup?: boolean;
  groupName?: string;
  groupAdmin?: User;
  createdAt: string;
  updatedAt: string;
}

export interface ChatListItem {
  id: string;
  name: string;
  lastMessage: string;
  timestamp: string;
  isGroup: boolean;
  unreadCount?: number;
  participants: User[];
  messages: Message[];
  groupName?: string;
  groupAdmin?: User;
}

export interface CreateChatUser {
  id: string;
  name: string;
  username: string;
  isOnline: boolean;
}