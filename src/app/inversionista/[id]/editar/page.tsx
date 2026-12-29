"use client";

import InversionistaForm from "@/app/components/InversionistaForm";
import { useParams } from "next/navigation";

export default function EditarInversionistaPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : undefined;

  return <InversionistaForm id={id} />;
}
