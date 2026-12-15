import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";
import en from "../../../messages/en/auth.json";
import bn from "../../../messages/bn/auth.json";
import { PasswordResetPage, ResetRequestForm } from "./PasswordReset";

const actions = vi.hoisted(() => ({ request: vi.fn(), finish: vi.fn(), replace:vi.fn() }));
vi.mock("@/lib/auth/recovery-actions", () => ({ requestPasswordRecovery:actions.request,finishPasswordRecovery:actions.finish }));
vi.mock("next/navigation", () => ({ useRouter:()=>({ replace:actions.replace }) }));
beforeEach(()=>{ vi.clearAllMocks();actions.request.mockResolvedValue({ status:"sent",retryAt:Date.now()+60000 });actions.finish.mockResolvedValue("saved"); });

it.each([["en",en],["bn",bn]] as const)("shows only email-link recovery and a resend cooldown in %s",async(locale,auth)=>{
  const { container }=render(<NextIntlClientProvider locale={locale} messages={{auth}}><ResetRequestForm /></NextIntlClientProvider>);
  fireEvent.change(screen.getByLabelText(auth.password.recovery.email),{target:{value:"synthetic@example.test"}});
  fireEvent.submit(container.querySelector("form")!);
  expect(await screen.findByRole("status")).toHaveTextContent(auth.password.recovery.sent);
  await waitFor(()=>expect(screen.getByRole("button")).toBeDisabled());
  expect(container.querySelector('[name="code"]')).toBeNull();
  expect(container.querySelector('input[type="password"]')).toBeNull();
});
it("blocks the update form when recovery is unverified",()=>{
  const {container}=render(<NextIntlClientProvider locale="en" messages={{auth:en}}><PasswordResetPage verified={false}/></NextIntlClientProvider>);
  expect(screen.getByRole("alert")).toHaveTextContent(en.password.recovery.expired);
  expect(container.querySelector('input[name="newPassword"]')).toBeNull();
});
it("requires matching passwords, then reports the actual update result",async()=>{
  const {container}=render(<NextIntlClientProvider locale="en" messages={{auth:en}}><PasswordResetPage verified/></NextIntlClientProvider>);
  fireEvent.change(screen.getByLabelText(en.password.recovery.password),{target:{value:"synthetic-long-password"}});
  fireEvent.change(screen.getByLabelText(en.password.recovery.confirm),{target:{value:"mismatch"}});
  expect(screen.getByRole("button",{name:en.password.recovery.update})).toBeDisabled();
  fireEvent.change(screen.getByLabelText(en.password.recovery.confirm),{target:{value:"synthetic-long-password"}});
  fireEvent.submit(container.querySelector("form")!);
  expect(await screen.findByRole("status")).toHaveTextContent(en.password.recovery.saved);
  expect(actions.finish).toHaveBeenCalledOnce();
});
