"use client";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ROUTES } from "../config";
import { useEffect } from "react";
import { Loading } from "../components/ui/loading";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push(ROUTES.SIGN_IN);
    }
  }, [status, router]);

  if (status === "loading") {
    return <Loading />;
  }

  if (status === "unauthenticated") {
    return null;
  }

  return <>{children}</>;
}
