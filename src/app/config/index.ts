export class ROUTES {
  // Home page
  static HOME = "/";

  //   Auth
  static SIGN_IN = "/signIn";
  static SIGN_UP = "/signUp";
}

export class API_ROUTES {
  // Base URL
  static BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

  //   Auth
  static AUTH = this.BASE + "/user";
  static SIGN_IN = this.AUTH + "/signin";
  static SIGN_UP = this.AUTH + "/signup";

  // Users
  static USERS = this.BASE + "/user";
  static GET_ALL_USERS = this.USERS + "/getAllUsers?search=searchQuery";

  //   Chat
  static CHATS = this.BASE + "/chat";
  static CREATE_CHAT = this.CHATS + "/chats";
  static GET_CHATS = this.CHATS + "/chats";
  static SEND_MESSAGE = this.CHATS + "/chats" + "/message";
  static GET_CHAT_MESSAGES = (chatId: string) => this.CHATS + `/chats/${chatId}/messages`;
}
