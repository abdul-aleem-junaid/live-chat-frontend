import CredentialsProvider from "next-auth/providers/credentials";
import type { NextAuthOptions } from "next-auth";
import { API_ROUTES, ROUTES } from "../config";
import api from "./axios-instance";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        try {
          const res = await api.post(API_ROUTES.SIGN_IN, {
            email: credentials.email,
            password: credentials.password,
          });

          const { token, user } = res.data;

          if (token && user) {
            return { ...user, accessToken: token };
          }

          return null;
        } catch {
          return null;
        }
      },
    }),
  ],

  session: {
    strategy: "jwt",
  },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.accessToken = user.accessToken;
        token.user = user;
      }
      return token;
    },

    async session({ session, token }) {
      if (token.user) {
        session.user = token.user as typeof session.user & { accessToken?: string };
      }
      session.accessToken = token.accessToken as string;
      return session;
    },
  },

  pages: {
    signIn: ROUTES.SIGN_IN,
  },
};
