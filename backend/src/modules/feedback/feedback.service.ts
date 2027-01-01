import { createHash } from "crypto";
import { AppError, NotFoundError } from "../../common/errors.js";
import type { CreateFeedbackInput, ReportChange, ReportStatus } from "./feedback.schema.js";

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
const TITLE_START = "[Feedback] ";

const FEEDBACK_LABEL = "feedback";
/** Ends the message in an issue; the client's name follows. */
const CONTEXT_START = "---\n- Klient: ";

/** A request to the issues of the feedback repository. */
const github = async (token: string, path: string, init: RequestInit = {}): Promise<Response> => {
  const repo = process.env.GITHUB_FEEDBACK_REPO || DEFAULT_REPO;
  try {
    return await fetch(`https://api.github.com/repos/${repo}/issues${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "gymgate-backend",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("GitHub did not answer:", error);
    throw new AppError("GitHub nie odpowiada. Spróbuj ponownie później.", 502);
  }
};

const refused = async (res: Response, message: string): Promise<never> => {
  console.error(`GitHub answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  throw new AppError(message, 502);
};

/** Test outbox (NODE_ENV=test only). */
export const createdIssues: FeedbackIssue[] = [];

/** Breaks @mentions and #references so user text cannot notify people or link other issues. */
const neutralise = (text: string) => text.replace(/@/g, "@​").replace(/#(\d)/g, "#​$1");

/** Short, stable, non-reversible id: the owner can tell reports of one user apart without knowing who it is. */
export const anonymousUserId = (userId: string) => createHash("sha256").update(userId).digest("hex").slice(0, 10);

const titleOf = (type: CreateFeedbackInput["type"], message: string): string => {
  const firstLine = message.split("\n")[0]!.trim();
  const snippet = firstLine.length > TITLE_SNIPPET ? `${firstLine.slice(0, TITLE_SNIPPET - 1)}…` : firstLine;
  return `${TITLE_START}${TYPE_LABELS[type].name}: ${neutralise(snippet)}`;
};

export const buildFeedbackIssue = (input: CreateFeedbackInput, userId: string): FeedbackIssue => {
  const { client, appVersion, platform, screen } = input.context;
  const body = [
    neutralise(input.message),
    "",
    `${CONTEXT_START}${client === "app" ? "aplikacja" : "PWA"}`,
    `- Wersja: ${neutralise(appVersion || "brak")}`,
    `- System: ${neutralise(platform || "brak")}`,
    `- Ekran: ${neutralise(screen || "brak")}`,
    `- Użytkownik (anonimowo): \`${anonymousUserId(userId)}\``,
    "",
    "_Zgłoszenie wysłane z aplikacji._",
  ].join("\n");
  return { title: titleOf(input.type, input.message), body, labels: [FEEDBACK_LABEL, TYPE_LABELS[input.type].label] };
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
  const res = await github(token, "", { method: "POST", body: JSON.stringify(issue) });
  if (!res.ok) await refused(res, "Nie udało się wysłać uwagi. Spróbuj ponownie później.");
};

export interface FeedbackReport {
  number: number;
  type: CreateFeedbackInput["type"];
  message: string;
  /** null = the issue was not written by a client. */
  client: "pwa" | "app" | null;
  appVersion: string | null;
  status: ReportStatus;
  createdAt: string;
  url: string;
}

interface GitHubIssue {
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  state_reason?: string | null;
  labels: Array<{ name: string }>;
  created_at: string;
  html_url: string;
  /** Present when the "issue" is a pull request. */
  pull_request?: object;
}

const PAGE = 50;
const GITHUB_STATE: Record<ReportStatus, { state: string; state_reason: string }> = {
  OPEN: { state: "open", state_reason: "reopened" },
  DONE: { state: "closed", state_reason: "completed" },
  REJECTED: { state: "closed", state_reason: "not_planned" },
};

const isReport = (issue: GitHubIssue) => !issue.pull_request && issue.labels.some((l) => l.name === FEEDBACK_LABEL);

/** An issue's body as the message and what the client added under it ("" when there is nothing). */
const splitBody = (issue: GitHubIssue): { text: string; context: string } => {
  const body = (issue.body ?? "").replace(/\r\n/g, "\n");
  // The last one: a person may have typed the same line in the message.
  const end = body.lastIndexOf(CONTEXT_START);
  return end < 0 ? { text: body, context: "" } : { text: body.slice(0, end), context: body.slice(end) };
};

/** Reads back an issue made by `buildFeedbackIssue`. */
export const toReport = (issue: GitHubIssue): FeedbackReport => {
  const { text, context } = splitBody(issue);
  const type = (Object.keys(TYPE_LABELS) as Array<keyof typeof TYPE_LABELS>).find((t) => issue.labels.some((l) => l.name === TYPE_LABELS[t].label));
  const version = /^- Wersja: (.+)$/m.exec(context)?.[1];
  return {
    number: issue.number,
    type: type ?? "OTHER",
    message: text.replace(/([@#])\u200b/g, "$1").trim() || issue.title,
    client: !context ? null : context.startsWith(`${CONTEXT_START}aplikacja`) ? "app" : "pwa",
    appVersion: version && version !== "brak" ? version : null,
    status: issue.state === "open" ? "OPEN" : issue.state_reason === "not_planned" ? "REJECTED" : "DONE",
    createdAt: issue.created_at,
    url: issue.html_url,
  };
};

const adminToken = (): string => {
  const token = process.env.GITHUB_FEEDBACK_TOKEN;
  if (!token) throw new AppError("Zgłoszenia są niedostępne: serwer nie ma dostępu do GitHuba.", 503);
  return token;
};

/** Reports of one kind, the newest first; `next` = the page with older ones. */
export const listReports = async (open: boolean, page: number): Promise<{ reports: FeedbackReport[]; next: number | null }> => {
  const query = new URLSearchParams({ labels: FEEDBACK_LABEL, state: open ? "open" : "closed", per_page: String(PAGE), page: String(page) });
  const res = await github(adminToken(), `?${query}`);
  if (!res.ok) await refused(res, "Nie udało się wczytać zgłoszeń z GitHuba. Spróbuj ponownie.");
  const issues = (await res.json()) as GitHubIssue[];
  return { reports: issues.filter(isReport).map(toReport), next: issues.length === PAGE ? page + 1 : null };
};

/** A better description: the context under the message stays, and the title follows unless somebody wrote their own on GitHub. */
const withMessage = (issue: GitHubIssue, message: string) => {
  const { context } = splitBody(issue);
  return {
    body: context ? `${neutralise(message)}\n\n${context}` : neutralise(message),
    ...(issue.title.startsWith(TITLE_START) && { title: titleOf(toReport(issue).type, message) }),
  };
};

/** The token may change every issue of the repository, so the label is checked first. */
export const changeReport = async (number: number, { status, message }: ReportChange): Promise<FeedbackReport> => {
  const failed = "Nie udało się zapisać zmiany na GitHubie. Spróbuj ponownie.";
  const token = adminToken();
  const found = await github(token, `/${number}`);
  if (found.status === 404 || found.status === 410) throw new NotFoundError("Nie ma takiego zgłoszenia");
  if (!found.ok) await refused(found, failed);
  const issue = (await found.json()) as GitHubIssue;
  if (!isReport(issue)) throw new NotFoundError("Nie ma takiego zgłoszenia");
  const res = await github(token, `/${number}`, { method: "PATCH", body: JSON.stringify({ ...(status && GITHUB_STATE[status]), ...(message && withMessage(issue, message)) }) });
  if (!res.ok) await refused(res, failed);
  return toReport((await res.json()) as GitHubIssue);
};
