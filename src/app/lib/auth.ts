// lib/auth.ts
import { getServerSession } from "next-auth";
import { authOptions } from "./next-auth-options";

export const getCurrentUser = async () => {
  return await getServerSession(authOptions);
};
