import { z } from "zod";

/** Shared API contracts. The web app imports these as types only. */

export const CURRENCIES = ["DKK", "EUR", "USD", "GBP", "SEK", "NOK", "CAD", "AUD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export type Role = "parent" | "child";

export interface Task {
  id: string;
  name: string;
  emoji: string;
  reward: number; // cents
  count: number; // unpaid completions
  earned: number; // unpaid cents for this task
  lastDoneAt: string | null;
}

export interface Payout {
  id: string;
  amount: number;
  taskCount: number;
  createdAt: string;
}

export interface Dashboard {
  tasks: Task[];
  balance: number;
  doneCount: number;
  lifetimePaid: number;
  payouts: Payout[];
  currency: Currency;
}

export interface SessionInfo {
  authenticated: boolean;
  role: Role | null;
  authRequired: boolean;
}

export const CreateTaskSchema = z.object({
  name: z.string().trim().min(1).max(60),
  emoji: z.string().trim().min(1).max(16).default("✨"),
  reward: z.number().int().min(0).max(1_000_000),
});
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

export const UpdateTaskSchema = CreateTaskSchema.partial();
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

export const SettingsSchema = z.object({ currency: z.enum(CURRENCIES) });
export type SettingsInput = z.infer<typeof SettingsSchema>;

export const LoginSchema = z.object({ password: z.string().min(1).max(200) });
