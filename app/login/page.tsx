"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/components/AuthProvider";

export default function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="w-full max-w-sm flex flex-col items-center gap-8">
        <Logo />
        <Button onClick={signIn} className="w-full">
          Sign in with Google
        </Button>
        <p className="text-xs text-neutral-500 text-center">
          Data sourced from Agmarknet (Govt. of India). For research and procurement use.
          Not investment advice.
        </p>
      </div>
    </main>
  );
}
