"use client";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ROUTES } from "../config";
import { useEffect } from "react";
import { Loading } from "../components/ui/loading";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      router.push(ROUTES.HOME);
    }
  }, [session, status, router]);

  if (status === "loading" || status === "authenticated") {
    return <Loading />;
  }

  return <>{children}</>;
}
