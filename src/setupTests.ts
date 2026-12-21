import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Some components load the client at import time, even in a unit test.
// Always use isolated values so a developer's .env cannot target a live project.
vi.stubEnv("VITE_SUPABASE_URL", "https://guildforce-test.invalid");
vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "unit-test-placeholder");
