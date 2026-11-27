import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  BookingSlotChip,
  Button,
  DataTable,
  EmptyState,
  ErrorBanner,
  ImageUploadField,
  Input,
  Modal,
  Select,
  StatusBadge,
  Toast,
} from "@/components/ui";

describe("M5 Reusable UI Components", () => {
  it("renders Button variants, loading aria-busy state, and click handling", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="primary" size="lg" onClick={onClick}>
        Book Slot
      </Button>,
    );

    const btn = screen.getByRole("button", { name: "Book Slot" });
    expect(btn).toBeEnabled();
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="primary" isLoading onClick={onClick}>
        বুক করুন
      </Button>,
    );
    const loadingBtn = screen.getByRole("button", { name: "বুক করুন" });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute("aria-busy", "true");
  });

  it("renders Input and Select with accessible labels, helper text, and error alerts", () => {
    render(
      <div>
        <Input
          label="ইমেইল"
          required
          helperText="আপনার ইমেইল লিখুন"
          error="সঠিক ইমেইল দিন"
        />
        <Select
          label="Sport"
          placeholder="Select a sport"
          defaultValue=""
          options={[
            { value: "football", label: "Football" },
            { value: "cricket", label: "Cricket" },
          ]}
        />
      </div>,
    );

    const emailInput = screen.getByLabelText(/ইমেইল/);
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("সঠিক ইমেইল দিন");
    expect(screen.getByLabelText("Sport")).toBeInTheDocument();
  });

  it("renders StatusBadge in English and Bangla and DataTable with empty state", () => {
    render(
      <div>
        <StatusBadge tone="success">যাচাইকৃত</StatusBadge>
        <DataTable
          columns={[
            { key: "name", header: "Facility", render: (r: { name: string }) => r.name },
          ]}
          rows={[]}
          getRowKey={(r) => r.name}
          emptyMessage="No bookings yet."
        />
      </div>,
    );

    expect(screen.getByText("যাচাইকৃত")).toBeInTheDocument();
    expect(screen.getByText("No bookings yet.")).toBeInTheDocument();
  });

  it("renders EmptyState, ErrorBanner retry, Toast dismiss, and Modal Escape close", () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    const onClose = vi.fn();

    render(
      <div>
        <EmptyState title="No results" description="Try another filter." />
        <ErrorBanner message="Failed to load" retryLabel="Retry" onRetry={onRetry} />
        <Toast tone="success" message="Saved" dismissLabel="Dismiss" onDismiss={onDismiss} />
        <Modal open title="Details" closeLabel="Close dialog" onClose={onClose}>
          <p>Dialog body</p>
        </Modal>
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("traps focus inside Modal, supports backdrop close, and restores focus on close", () => {
    function ModalHarness() {
      const [open, setOpen] = React.useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Modal
          </button>
          <Modal
            open={open}
            title="Accessible Dialog"
            closeLabel="Close dialog"
            onClose={() => setOpen(false)}
          >
            <button type="button">Confirm Action</button>
          </Modal>
        </div>
      );
    }

    render(<ModalHarness />);
    const trigger = screen.getByRole("button", { name: "Open Modal" });
    trigger.focus();
    fireEvent.click(trigger);

    const closeBtn = screen.getByRole("button", { name: "Close dialog" });
    const confirmBtn = screen.getByRole("button", { name: "Confirm Action" });

    // Initial focus enters the modal
    expect(document.activeElement).toBe(closeBtn);

    // Tab wraps from last focusable back to first
    confirmBtn.focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab wraps from first focusable back to last
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    // Backdrop click closes and restores focus to trigger
    fireEvent.click(screen.getByTestId("modal-backdrop"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it("preserves focus inside Modal when onClose identity changes on rerender and restores trigger focus on close", () => {
    const trigger = document.createElement("button");
    trigger.textContent = "Trigger";
    document.body.appendChild(trigger);
    trigger.focus();

    const firstClose = vi.fn();
    const secondClose = vi.fn();

    const { rerender } = render(
      <Modal open title="Stable Focus" closeLabel="Close dialog" onClose={firstClose}>
        <button type="button">Inner Button</button>
      </Modal>,
    );

    const innerBtn = screen.getByRole("button", { name: "Inner Button" });
    innerBtn.focus();
    expect(document.activeElement).toBe(innerBtn);

    // Rerender with a new onClose function identity while staying open
    rerender(
      <Modal open title="Stable Focus" closeLabel="Close dialog" onClose={secondClose}>
        <button type="button">Inner Button</button>
      </Modal>,
    );

    // Focus must remain on Inner Button (not stolen back to Close button)
    expect(document.activeElement).toBe(innerBtn);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);

    rerender(
      <Modal open={false} title="Stable Focus" closeLabel="Close dialog" onClose={secondClose}>
        <button type="button">Inner Button</button>
      </Modal>,
    );

    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it("enforces interactive vs non-interactive BookingSlotChip states and mock ImageUploadField", () => {
    const onSelect = vi.fn();
    const onImagesChange = vi.fn();

    render(
      <div>
        <BookingSlotChip
          timeLabel="17:00 - 18:00"
          priceLabel="৳1,500"
          state="available"
          statusLabel="Available"
          onSelect={onSelect}
        />
        <BookingSlotChip
          timeLabel="18:00 - 19:00"
          state="booked"
          statusLabel="Booked"
          onSelect={onSelect}
        />
        <ImageUploadField
          label="Facility Images"
          selectLabel="Select images"
          removeLabel="Remove"
          images={[{ id: "img-1", fileName: "turf.jpg", previewUrl: null }]}
          onChange={onImagesChange}
        />
      </div>,
    );

    const availableSlot = screen.getByRole("button", { name: /17:00 - 18:00/ });
    const bookedSlot = screen.getByRole("button", { name: /18:00 - 19:00/ });
    expect(availableSlot).toHaveAttribute("aria-pressed", "false");
    expect(bookedSlot).toBeDisabled();

    fireEvent.click(availableSlot);
    expect(onSelect).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Remove: turf.jpg" }));
    expect(onImagesChange).toHaveBeenCalledWith([]);
  });
});
