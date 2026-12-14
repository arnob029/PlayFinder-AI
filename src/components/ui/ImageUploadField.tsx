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

  const ownedObjectUrls = React.useRef(new Set<string>());

  React.useEffect(() => {
    const urls = ownedObjectUrls.current;
    return () => {
      urls.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      urls.clear();
    };
  }, []);

  function createImageId() {
    if (
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
    ) {
      return crypto.randomUUID();
    }

    return `mock-img-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;

    if (!fileList || fileList.length === 0) return;

    const selectedFiles = Array.from(fileList).filter((file) =>
      file.type.startsWith("image/"),
    );

    const added: MockSelectedImage[] = selectedFiles.map((file) => {
      let previewUrl: string | null = null;

      if (
        typeof URL !== "undefined" &&
        typeof URL.createObjectURL === "function"
      ) {
        previewUrl = URL.createObjectURL(file);
        ownedObjectUrls.current.add(previewUrl);
      }

      return {
        id: createImageId(),
        fileName: file.name,
        previewUrl,
      };
    });

    const nextImages = multiple
      ? [...images, ...added]
      : added.slice(0, 1);

    const retainedUrls = new Set(
      nextImages
        .map((image) => image.previewUrl)
        .filter((url): url is string => Boolean(url)),
    );

    ownedObjectUrls.current.forEach((url) => {
      if (!retainedUrls.has(url)) {
        URL.revokeObjectURL(url);
        ownedObjectUrls.current.delete(url);
      }
    });

    onChange(nextImages);
    e.target.value = "";
  }

  function handleRemove(id: string) {
    const nextImages = images.filter((img) => img.id !== id);

    const retainedUrls = new Set(
      nextImages
        .map((image) => image.previewUrl)
        .filter((url): url is string => Boolean(url)),
    );

    ownedObjectUrls.current.forEach((url) => {
      if (!retainedUrls.has(url)) {
        URL.revokeObjectURL(url);
        ownedObjectUrls.current.delete(url);
      }
    });

    onChange(nextImages);
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="text-sm font-medium text-text-primary"
      >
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
        <ul className="flex flex-wrap gap-3">
          {images.map((img) => (
            <li
              key={img.id}
              className="flex flex-col gap-2 rounded-sm border border-border-subtle bg-bg-surface p-2 text-xs text-text-primary"
            >
              {img.previewUrl ? (
                <img
                  src={img.previewUrl}
                  alt={img.fileName}
                  className="h-24 w-32 rounded-sm object-cover"
                />
              ) : null}

              <div className="flex items-center gap-2">
                <span className="max-w-32 break-all">{img.fileName}</span>

                <button
                  type="button"
                  onClick={() => handleRemove(img.id)}
                  aria-label={`${removeLabel}: ${img.fileName}`}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xs text-status-error-text hover:bg-status-error-bg"
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}