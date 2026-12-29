"use client";

import React, { useEffect } from "react";

type EntityModalProps<T> = {
  visible: boolean;
  onClose: () => void;
  onSave: (data: T) => void;
  FormComponent: React.ComponentType<{
    onSave: (data: T) => void;
    onCancel: () => void;
    id?: string;
  }>;
};

export function EntityModal<T>({
  visible,
  onClose,
  onSave,
  FormComponent,
}: EntityModalProps<T>) {
  useEffect(() => {
    if (!visible) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white border border-gray-200/80 p-6 lg:p-8 rounded-2xl shadow-xl max-w-2xl w-full relative max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <FormComponent
          onSave={(data) => {
            onSave(data);
            onClose();
          }}
          onCancel={onClose}
          id={undefined}
        />
      </div>
    </div>
  );
}
