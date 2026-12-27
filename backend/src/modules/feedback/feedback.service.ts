import { createHash } from "crypto";
import { AppError } from "../../common/errors.js";
import type { CreateFeedbackInput } from "./feedback.schema.js";

/**
 * In-app feedback becomes an issue in the project's GitHub repository.
 * Env: GITHUB_FEEDBACK_TOKEN (fine-grained token, Issues: read and write), GITHUB_FEEDBACK_REPO ("owner/name").
 * Without a token: tests collect issues in `createdIssues`, development logs them, production answers 503.
 * The repository is public: the issue never carries the user's e-mail or name, only a short hash of the id.
 */
export interface FeedbackIssue {
  title: string;
  body: string;
  labels: string[];
}

const DEFAULT_REPO = "mateuszciolkowski/gymgate";
const TYPE_LABELS: Record<CreateFeedbackInput["type"], { label: string; name: string }> = {
  BUG: { label: "bug", name: "Błąd" },
  IDEA: { label: "enhancement", name: "Pomysł" },
  OTHER: { label: "question", name: "Inne" },
};
const TITLE_SNIPPET = 60;

/** Test outbox (NODE_ENV=test only). */
export const createdIssues: FeedbackIssue[] = [];

/** Breaks @mentions and #references so user text cannot notify people or link other issues. */
const neutralise = (text: string) => text.replace(/@/g, "@​").replace(/#(\d)/g, "#​$1");

/** Short, stable, non-reversible id: the owner can tell reports of one user apart without knowing who it is. */
export const anonymousUserId = (userId: string) => createHash("sha256").update(userId).digest("hex").slice(0, 10);

export const buildFeedbackIssue = (input: CreateFeedbackInput, userId: string): FeedbackIssue => {
  const type = TYPE_LABELS[input.type];
  const firstLine = input.message.split("\n")[0]!.trim();
  const snippet = firstLine.length > TITLE_SNIPPET ? `${firstLine.slice(0, TITLE_SNIPPET - 1)}…` : firstLine;
  const { client, appVersion, platform, screen } = input.context;
  const body = [
    neutralise(input.message),
    "",
    "---",
    `- Klient: ${client === "app" ? "aplikacja" : "PWA"}`,
    `- Wersja: ${neutralise(appVersion || "brak")}`,
    `- System: ${neutralise(platform || "brak")}`,
    `- Ekran: ${neutralise(screen || "brak")}`,
    `- Użytkownik (anonimowo): \`${anonymousUserId(userId)}\``,
    "",
    "_Zgłoszenie wysłane z aplikacji._",
  ].join("\n");
  return { title: `[Feedback] ${type.name}: ${neutralise(snippet)}`, body, labels: ["feedback", type.label] };
};

export const createFeedback = async (input: CreateFeedbackInput, userId: string): Promise<void> => {
  const issue = buildFeedbackIssue(input, userId);
  if (process.env.NODE_ENV === "test") {
    createdIssues.push(issue);
    return;
  }
  const token = process.env.GITHUB_FEEDBACK_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV === "production") {
      console.error("GITHUB_FEEDBACK_TOKEN is not set: feedback not sent");
      throw new AppError("Wysyłanie uwag jest chwilowo niedostępne. Spróbuj później.", 503);
    }
    console.log(`💬 [dev, not sent] ${issue.title} [${issue.labels.join(", ")}]\n${issue.body}`);
    return;
  }
  const repo = process.env.GITHUB_FEEDBACK_REPO || DEFAULT_REPO;
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "gymgate-backend",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify(issue),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    console.error(`GitHub answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    throw new AppError("Nie udało się wysłać uwagi. Spróbuj ponownie później.", 502);
  }
};
