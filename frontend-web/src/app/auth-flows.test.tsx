import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/login/page";
import SignupPage from "@/app/signup/page";

const mocks = vi.hoisted(() => ({
  api: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    signup: vi.fn(),
  },
  auth: { clearLegacyCredentials: vi.fn() },
  router: { push: vi.fn(), replace: vi.fn() },
}));

vi.mock("@/utils/api", () => ({ default: mocks.api }));
vi.mock("@/utils/auth", () => ({ default: mocks.auth }));
vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href }, children),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.api.getCurrentUser.mockRejectedValue(new Error("signed out"));
});

describe("authentication pages", () => {
  it("logs in and routes to the dashboard", async () => {
    mocks.api.login.mockResolvedValue({ email: "student@example.com", expiresIn: 3600 });
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct horse" } });
    fireEvent.click(screen.getByRole("button", { name: "Log In" }));

    await waitFor(() => expect(mocks.api.login).toHaveBeenCalledWith("student@example.com", "correct horse"));
    expect(mocks.router.push).toHaveBeenCalledWith("/dashboard");
  });

  it("shows a login failure without navigating", async () => {
    mocks.api.login.mockRejectedValue(new Error("Invalid email or password"));
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong password" } });
    fireEvent.click(screen.getByRole("button", { name: "Log In" }));

    expect(await screen.findByText("Invalid email or password")).toBeTruthy();
    expect(mocks.router.push).not.toHaveBeenCalled();
  });

  it("shows a signup failure without navigating", async () => {
    mocks.api.signup.mockRejectedValue(new Error("Unable to create account"));
    render(<SignupPage />);
    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password (min 8 chars)"), { target: { value: "password1" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "password1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    expect(await screen.findByText("Unable to create account")).toBeTruthy();
    expect(mocks.router.push).not.toHaveBeenCalled();
  });

  it("rejects mismatched signup passwords before calling the API", () => {
    render(<SignupPage />);
    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password (min 8 chars)"), { target: { value: "password1" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "password2" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    expect(screen.getByText("Passwords do not match")).toBeTruthy();
    expect(mocks.api.signup).not.toHaveBeenCalled();
  });

  it("creates an account and routes to login after success", async () => {
    vi.useFakeTimers();
    mocks.api.signup.mockResolvedValue({ userId: "user-1", message: "User registered successfully" });
    render(<SignupPage />);
    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("Password (min 8 chars)"), { target: { value: "password1" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "password1" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    });
    expect(screen.getByText("User registered successfully")).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(mocks.router.push).toHaveBeenCalledWith("/login");
    vi.useRealTimers();
  });
});
