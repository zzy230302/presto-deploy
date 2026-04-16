import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("UI flows (Feature Set 2.6)", () => {
  it(
    "happy path: register -> create presentation -> edit meta -> add/switch slides -> delete presentation -> logout -> login",
    async () => {
      const user = userEvent.setup();
      const runId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const email = `ui-${runId}@example.com`;
      const password = "password123";

      window.history.pushState({}, "", "/register");
      render(<App />);

      await user.type(screen.getByPlaceholderText("Name"), "Ada Lovelace");
      await user.type(screen.getByPlaceholderText("Email"), email);
      await user.type(screen.getByPlaceholderText("Password"), password);
      await user.type(screen.getByPlaceholderText("Confirm password"), password);
      await user.click(screen.getByRole("button", { name: /register/i }));

      // Dashboard
      const newBtn = await screen.findByRole("button", { name: /new presentation/i });
      await user.click(newBtn);

      await user.type(screen.getByPlaceholderText(/enter presentation name/i), "Demo Deck");
      await user.type(
        screen.getByPlaceholderText(/enter presentation description/i),
        "A short description",
      );
      await user.click(screen.getByRole("button", { name: /^create$/i }));

      // Card appears
      const cardTitle = await screen.findByRole("heading", { name: "Demo Deck" });
      const card = cardTitle.closest("button");
      expect(card).toBeTruthy();
      await user.click(card!);

      // Edit meta
      await screen.findByRole("button", { name: /edit title \/ thumbnail/i });
      await user.click(screen.getByRole("button", { name: /edit title \/ thumbnail/i }));

      const titleInput = screen.getByLabelText(/title/i);
      await user.clear(titleInput);
      await user.type(titleInput, "Renamed Deck");

      const thumbInput = screen.getByLabelText(/thumbnail/i);
      await user.clear(thumbInput);
      await user.type(thumbInput, "https://example.com/thumb.png");

      await user.click(screen.getByRole("button", { name: /^save$/i }));
      await screen.findByRole("heading", { name: "Renamed Deck" });

      // Slides: add two more (total 3)
      await user.click(screen.getByRole("button", { name: /new slide/i }));
      await screen.findByText(/slide 2/i);
      await user.click(screen.getByRole("button", { name: /new slide/i }));
      await screen.findByText(/slide 3/i);

      // Switch slides via arrows
      await user.click(screen.getByRole("button", { name: /previous slide/i }));
      await screen.findByText(/slide 2/i);
      await user.click(screen.getByRole("button", { name: /next slide/i }));
      await screen.findByText(/slide 3/i);

      // Delete presentation confirm
      await user.click(screen.getByRole("button", { name: /delete presentation/i }));
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByText(/are you sure\?/i)).toBeTruthy();
      await user.click(within(dialog).getByRole("button", { name: /^yes$/i }));

      // Back to dashboard, card removed
      await screen.findByRole("button", { name: /new presentation/i });
      expect(screen.queryByRole("heading", { name: "Renamed Deck" })).toBeNull();

      // Logout -> landing
      await user.click(screen.getByRole("button", { name: /logout/i }));
      await screen.findByRole("heading", { name: /presto/i });

      // Login again
      await user.click(screen.getByRole("link", { name: /log in/i }));
      await user.type(screen.getByPlaceholderText("Email"), email);
      await user.type(screen.getByPlaceholderText("Password"), password);
      await user.click(screen.getByRole("button", { name: /login/i }));
      await screen.findByRole("button", { name: /new presentation/i });
    },
    30_000,
  );

  it(
    "alternate path: register password mismatch shows ErrorModal",
    async () => {
      const user = userEvent.setup();
      const runId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const email = `ui-mismatch-${runId}@example.com`;

      window.history.pushState({}, "", "/register");
      render(<App />);

      await user.type(screen.getByPlaceholderText("Name"), "Grace Hopper");
      await user.type(screen.getByPlaceholderText("Email"), email);
      await user.type(screen.getByPlaceholderText("Password"), "pass1");
      await user.type(screen.getByPlaceholderText("Confirm password"), "pass2");
      await user.click(screen.getByRole("button", { name: /register/i }));

      await screen.findByText(/passwords do not match/i);
      await user.click(screen.getByRole("button", { name: /close/i }));
      expect(screen.queryByText(/passwords do not match/i)).toBeNull();
    },
    30_000,
  );
});

