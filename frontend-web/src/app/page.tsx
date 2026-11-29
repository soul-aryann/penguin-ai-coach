"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import auth from "@/utils/auth";
import api from "@/utils/api";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    auth.clearLegacyCredentials();
    api.getCurrentUser()
      .then(() => {
        if (active) router.replace("/dashboard");
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => { active = false; };
  }, [router]);

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#11140f]">
      <div className="relative flex items-center justify-center">
        <div className="h-12 w-12 rounded-full border-4 border-[#a9b879]/30 border-t-[#a9b879] animate-spin"></div>
      </div>
    </div>
  );
}
