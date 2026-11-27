"use client";

import * as React from "react";

/**
 * MOCK-ONLY IMAGE UPLOAD UI (Phase 1.3 Milestone 5 — ADR-014)
 * Demonstrates client-side file selection & preview only.
 * No actual file upload or persistent Supabase Storage happens in Phase 1.3.
 */
export interface MockSelectedImage {
  id: string;
  fileName: string;
  previewUrl: string | null;
}

export interface ImageUploadFieldProps {
  label: string;
  helperText?: string;
  selectLabel: string;
  removeLabel: string;
  multiple?: boolean;
  images: MockSelectedImage[];
  onChange: (next: MockSelectedImage[]) => void;
}

export function ImageUploadField({
  label,
  helperText,
  selectLabel,
  removeLabel,
  multiple = true,
  images,
  onChange,
}: ImageUploadFieldProps) {
  const inputId = React.useId();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const added: MockSelectedImage[] = Array.from(fileList).map((file, idx) => ({
      id: `mock-img-${Date.now()}-${idx}`,
      fileName: file.name,
      previewUrl:
        typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
          ? URL.createObjectURL(file)
          : null,
    }));

    onChange(multiple ? [...images, ...added] : added.slice(0, 1));
    e.target.value = "";
  }

  function handleRemove(id: string) {
    onChange(images.filter((img) => img.id !== id));
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
        {label}
      </label>

      <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed border-border-strong bg-bg-surface p-4">
        <input
          id={inputId}
          type="file"
          accept="image/*"
          multiple={multiple}
          onChange={handleFileChange}
          className="sr-only"
        />
        <label
          htmlFor={inputId}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-brand-primary bg-bg-surface px-4 text-sm font-medium text-brand-primary hover:bg-brand-primary-subtle"
        >
          {selectLabel}
        </label>
        {helperText ? (
          <span className="text-xs text-text-secondary">{helperText}</span>
        ) : null}
      </div>

      {images.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {images.map((img) => (
            <li
              key={img.id}
              className="flex items-center gap-2 rounded-sm border border-border-subtle bg-bg-surface px-3 py-1.5 text-xs text-text-primary"
            >
              <span>{img.fileName}</span>
              <button
                type="button"
                onClick={() => handleRemove(img.id)}
                aria-label={`${removeLabel}: ${img.fileName}`}
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xs text-status-error-text hover:bg-status-error-bg"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
