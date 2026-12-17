"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TemplateCreator } from "@/components/creator/TemplateCreator";

export default function TemplateCreatorPage() {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!localStorage.getItem("album_builder_token")) router.replace("/login");
    else setOk(true);
  }, [router]);
  return ok ? <TemplateCreator /> : null;
}
