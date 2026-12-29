"use client";

import PrestamoForm from "@/app/components/PrestamoForm";
import { useParams } from "next/navigation";

export default function EditarPrestamoPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : undefined;

  return <PrestamoForm id={id} />;
}
