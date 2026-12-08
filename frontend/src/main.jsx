import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const stages = [
  ["requirements", "Requirements", "01", "Goals, users, and project boundaries"],
  ["research", "Technology research", "02", "Recommended tools and why they fit"],
  ["architecture", "System architecture", "03", "How the product fits together"],
  ["sprint_plan", "Three-sprint plan", "04", "A practical path from idea to launch"],
  ["documentation", "Project documentation", "05", "The key documents to get started"],
];

const workflow = [
  ["Requirements", "Scope the problem"],
  ["Research", "Compare technology choices"],
  ["Architecture", "Design the system"],
  ["Sprint plan", "Sequence the work"],
  ["Documentation", "Package the proposal"],
];

const quickStarts = [
  ["SaaS MVP", "A SaaS MVP that helps small teams manage projects, assign tasks, and track progress."],
  ["Mobile app", "A mobile app that helps people build healthy habits with reminders and progress tracking."],
  ["AI automation", "An AI automation tool that helps support teams classify incoming requests and draft useful replies."],
  ["E-commerce store", "An e-commerce store for independent makers to showcase products and manage orders."],
];

const blueprintDeliverables = [
  "Clear requirements and user stories",
  "Recommended technology stack",
  "System architecture and data design",
  "API endpoints and integration notes",
  "Three-sprint build roadmap",
];

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

async function requestJson(url, options = {}) {
  const response = await fetch(`${API_BASE_URL}${url}`, options);
  if (response.status === 204) return null;

  let payload;

  try {
    payload = await response.json();
  } catch {
    throw new Error(`The server returned an unreadable response (${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(payload.detail || `Request failed (${response.status}).`);
  }
  return payload;
}

function LoadingOverlay({ title, message }) {
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-card">
        <div className="loader-art" aria-hidden="true">
          <span className="loader-orbit loader-orbit-one" />
          <span className="loader-orbit loader-orbit-two" />
          <span className="loader-core">
            <span className="loader-core-mark">M</span>
          </span>
          <span className="orbit-dot orbit-dot-one" />
          <span className="orbit-dot orbit-dot-two" />
          <span className="orbit-dot orbit-dot-three" />
        </div>
        <p className="eyebrow">YOUR AI PLANNING STUDIO</p>
        <h2>{title}</h2>
        <p className="loading-copy">{message}</p>
        <div className="loader-stage-strip" aria-hidden="true">
          {stages.map(([, label, number], index) => (
            <span
              className="loader-stage"
              key={label}
              style={{ "--stage-delay": `${index * 180}ms` }}
            >
              {number}
            </span>
          ))}
        </div>
        <span className="loader-bar" aria-hidden="true">
          <span />
        </span>
        <p className="loading-footnote">Five connected stages. One thoughtful plan.</p>
      </div>
    </div>
  );
}

function DeleteConfirmation({ project, busy, onCancel, onConfirm }) {
  return (
    <div className="confirm-overlay">
      <section
        aria-labelledby="delete-title"
        aria-modal="true"
        className="confirm-dialog"
        role="alertdialog"
      >
        <span className="delete-dialog-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M4.5 7h15M9 7V4.5h6V7m-8.5 0 1 12h9l1-12M10 10.5v5m4-5v5" />
          </svg>
        </span>
        <p className="eyebrow">REMOVE FROM YOUR WORKSPACE</p>
        <h2 id="delete-title">Delete this blueprint?</h2>
        <p className="delete-description">
          This saved plan will be permanently removed from your local history.
        </p>
        <p className="delete-project-title">{project.project_title || project.project_idea}</p>
        <div className="confirm-actions">
          <button className="cancel-button" disabled={busy} onClick={onCancel} type="button">
            Keep blueprint
          </button>
          <button className="delete-confirm-button" disabled={busy} onClick={onConfirm} type="button">
            {busy ? "Deleting…" : "Delete blueprint"}
          </button>
        </div>
      </section>
    </div>
  );
}

function PlanResults({ plan, onActionError, onRegenerateStage, regenerating }) {
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [copied, setCopied] = useState(false);
  const [stageKey, stageLabel, stageNumber, stageDescription] = stages[activeStageIndex];

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    setFeedbackOpen(false);
    setFeedback("");
  }, [activeStageIndex, plan.project_id]);

  async function copyBlueprintJson() {
    if (!navigator.clipboard?.writeText) {
      onActionError("Clipboard access is unavailable in this browser.");
      return;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(plan, null, 2));
      setCopied(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Clipboard permission was denied.";
      onActionError(`Could not copy the blueprint: ${message}`);
    }
  }

  async function submitRegeneration(event) {
    event.preventDefault();
    const succeeded = await onRegenerateStage(Number(stageNumber), feedback);
    if (succeeded) {
      setFeedbackOpen(false);
      setFeedback("");
    }
  }

  return (
    <section className="plan-results" aria-labelledby="plan-title" id="generated-blueprint">
      <div className="results-heading reveal-up">
        <div>
          <p className="eyebrow">YOUR GENERATED BLUEPRINT</p>
          <h2 id="plan-title">{plan.project_title || plan.project_idea}</h2>
          <p className="results-subtitle">{plan.project_idea}</p>
        </div>
        <div className="results-actions">
          <button
            className="blueprint-action"
            onClick={() => downloadFile(
              blueprintFilename(plan.project_title || plan.project_idea, "md"),
              formatBlueprintMarkdown(plan),
              "text/markdown;charset=utf-8",
            )}
            type="button"
          >
            Export .md
          </button>
          <button className="blueprint-action" onClick={copyBlueprintJson} type="button">
            {copied ? "Copied!" : "Copy JSON"}
          </button>
          <button
            className="blueprint-action"
            onClick={() => downloadFile(
              blueprintFilename(plan.project_title || plan.project_idea, "json"),
              JSON.stringify(plan, null, 2),
              "application/json;charset=utf-8",
            )}
            type="button"
          >
            Download .json
          </button>
          <span className="saved-badge">
            <span aria-hidden="true">✓</span> Saved locally
          </span>
        </div>
      </div>
      <nav className="plan-stepper" aria-label="Plan stages">
        {stages.map(([key, label, number], index) => (
          <button
            aria-controls="active-plan-stage"
            aria-current={index === activeStageIndex ? "step" : undefined}
            aria-label={`Stage ${number}: ${label}`}
            className="plan-step-button"
            key={key}
            onClick={() => setActiveStageIndex(index)}
            type="button"
          >
            <span className="plan-step-number">{number}</span>
            <span className="plan-step-label">{label}</span>
          </button>
        ))}
      </nav>
      <section
        aria-labelledby="active-stage-title"
        aria-live="polite"
        className="plan-stage-panel"
        id="active-plan-stage"
      >
        <header className="plan-stage-header">
          <div>
            <span className="plan-stage-kicker">STAGE {stageNumber} OF {stages.length}</span>
            <h3 id="active-stage-title">{stageLabel}</h3>
            <p>{stageDescription}</p>
          </div>
          <div className="stage-header-tools">
            <button
              aria-expanded={feedbackOpen}
              className="regenerate-stage-button"
              disabled={regenerating}
              onClick={() => setFeedbackOpen((open) => !open)}
              type="button"
            >
              Regenerate stage
            </button>
            <span className="plan-stage-mark" aria-hidden="true">{stageNumber}</span>
          </div>
        </header>
        {feedbackOpen && (
          <form className="regenerate-form" onSubmit={submitRegeneration}>
            <label className="sr-only" htmlFor="stage-feedback">
              Optional feedback or changes for this stage
            </label>
            <textarea
              id="stage-feedback"
              maxLength={2000}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="Optional feedback or changes for this stage..."
              value={feedback}
            />
            <div className="regenerate-actions">
              <button className="regenerate-run" disabled={regenerating} type="submit">
                {regenerating ? "Running..." : "Run"}
              </button>
              <button
                className="regenerate-cancel"
                disabled={regenerating}
                onClick={() => {
                  setFeedbackOpen(false);
                  setFeedback("");
                }}
                type="button"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        <div className="plan-stage-content">
          <PlanValue value={plan[stageKey]} />
        </div>
        <nav className="plan-stage-navigation" aria-label="Move between plan stages">
          <button
            disabled={activeStageIndex === 0}
            onClick={() => setActiveStageIndex((index) => index - 1)}
            type="button"
          >
            <span aria-hidden="true">←</span> Previous
          </button>
          <span>Stage {activeStageIndex + 1} of {stages.length}</span>
          <button
            onClick={() => setActiveStageIndex((index) => (index + 1) % stages.length)}
            type="button"
          >
            {activeStageIndex === stages.length - 1 ? "Review from start" : "Next stage"}
            <span aria-hidden="true">→</span>
          </button>
        </nav>
      </section>
    </section>
  );
}

const labelOverrides = {
  api_endpoints: "API endpoints",
  best_practices: "Best practices",
  database_design: "Database design",
  functional_requirements: "Functional requirements",
  non_functional_requirements: "Quality requirements",
  project_proposal: "Project proposal",
  readme_draft: "README draft",
  srs_outline: "SRS outline",
  user_stories: "User stories",
};

function formatLabel(value) {
  return labelOverrides[value] || value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function recordHeading(value) {
  if (typeof value.name === "string") return value.name;
  if (typeof value.entity === "string") return value.entity;
  if (typeof value.method === "string" && typeof value.path === "string") {
    return `${value.method} ${value.path}`;
  }
  return "";
}

function formatMarkdownValue(value, indent = "") {
  if (value === null || value === undefined || value === "") {
    return `${indent}No details provided.`;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return `${indent}No items provided.`;
    return value.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return `${indent}- ${String(item)}`;
      }

      const heading = recordHeading(item) || "Item";
      const headingFields = new Set(
        typeof item.method === "string" && typeof item.path === "string"
          ? ["method", "path"]
          : ["name", "entity"].filter((key) => key in item),
      );
      const fields = Object.entries(item).filter(([key]) => !headingFields.has(key));
      const detailLines = fields.map(([key, child]) => {
        const label = formatLabel(key);
        if (child !== null && typeof child === "object") {
          return `${indent}  - **${label}:**\n${formatMarkdownValue(child, `${indent}    `)}`;
        }
        return `${indent}  - **${label}:** ${String(child)}`;
      });
      return [`${indent}- **${heading}**`, ...detailLines].join("\n");
    }).join("\n");
  }

  if (typeof value === "object") {
    return Object.entries(value).map(([key, child]) => {
      const label = formatLabel(key);
      if (child !== null && typeof child === "object") {
        return `${indent}- **${label}:**\n${formatMarkdownValue(child, `${indent}  `)}`;
      }
      return `${indent}- **${label}:** ${String(child)}`;
    }).join("\n");
  }

  return `${indent}${String(value)}`;
}

function formatArchitectureMarkdown(architecture = {}) {
  const details = architecture && typeof architecture === "object" && !Array.isArray(architecture)
    ? architecture
    : {};
  const sections = [
    ["System Architecture", details.system_architecture],
    ["Components", details.components],
    ["Database Schema", details.database_design],
    ["API Endpoints", details.api_endpoints],
  ].filter(([, value]) => value !== undefined);
  const knownFields = new Set([
    "system_architecture",
    "components",
    "database_design",
    "api_endpoints",
  ]);
  const additionalDetails = Object.fromEntries(
    Object.entries(details).filter(([key]) => !knownFields.has(key)),
  );
  if (Object.keys(additionalDetails).length > 0) {
    sections.push(["Additional Architecture Details", additionalDetails]);
  }
  return sections
    .map(([heading, value]) => `### ${heading}\n\n${formatMarkdownValue(value)}`)
    .join("\n\n");
}

function formatBlueprintMarkdown(plan) {
  const title = plan.project_title || plan.project_idea || "Project Blueprint";
  const sections = stages.map(([key, label, number]) => {
    const body = key === "architecture"
      ? formatArchitectureMarkdown(plan[key])
      : formatMarkdownValue(plan[key]);
    return `## Stage ${number} - ${label}\n\n${body}`;
  });
  return [
    `# ${title}`,
    "## Original Prompt",
    plan.project_idea || "No original prompt provided.",
    ...sections,
  ].join("\n\n");
}

function downloadFile(filename, content, mimeType) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function blueprintFilename(title, extension) {
  const slug = String(title || "project-blueprint")
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `${slug || "project-blueprint"}-blueprint.${extension}`;
}

function PlanValue({ value, record = false }) {
  if (value === null || value === undefined || value === "") {
    return <p className="plan-empty">No details provided.</p>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return <p className="plan-empty">No items provided.</p>;

    if (value.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
      return (
        <div className="plan-item-grid">
          {value.map((item, index) => (
            <PlanValue key={index} record value={item} />
          ))}
        </div>
      );
    }

    return (
      <ul className="plan-list">
        {value.map((item, index) => (
          <li key={index}>
            {item && typeof item === "object" ? (
              <PlanValue record value={item} />
            ) : (
              String(item)
            )}
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === "object") {
    const heading = record ? recordHeading(value) : "";
    const hiddenFields = heading
      ? new Set(
          typeof value.method === "string" && typeof value.path === "string"
            ? ["method", "path"]
            : ["name", "entity"].filter((key) => key in value),
        )
      : new Set();
    const fields = Object.entries(value).filter(([key]) => !hiddenFields.has(key));

    return (
      <div className={record ? "plan-record" : "plan-structure"}>
        {heading && <h4 className="plan-record-heading">{heading}</h4>}
        <div className="plan-fields">
          {fields.map(([key, child]) => {
            const label = formatLabel(key);
            if (child !== null && typeof child === "object") {
              return (
                <section className="plan-group" key={key}>
                  <h4>{label}</h4>
                  <PlanValue value={child} />
                </section>
              );
            }

            const isLongText = [
              "system_architecture",
              "project_proposal",
              "readme_draft",
            ].includes(key);
            return (
              <article
                className={`plan-fact${isLongText ? " plan-fact-wide" : ""}`}
                key={key}
              >
                <span className="plan-label">{label}</span>
                <p>{child === null ? "No details provided." : String(child)}</p>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  return <p className="plan-copy">{String(value)}</p>;
}

function App() {
  const [idea, setIdea] = useState("");
  const [search, setSearch] = useState("");
  const [plans, setPlans] = useState([]);
  const [savedPlanCount, setSavedPlanCount] = useState(0);
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [notice, setNotice] = useState(null);
  const [regeneratingStage, setRegeneratingStage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  async function refreshHistory(query = search) {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const trimmedQuery = query.trim();
      const params = new URLSearchParams({ search: trimmedQuery });
      const [nextPlans, allPlans] = await Promise.all([
        requestJson(`/api/plans?${params}`),
        trimmedQuery ? requestJson("/api/plans") : Promise.resolve(null),
      ]);
      setPlans(nextPlans);
      if (allPlans) {
        setSavedPlanCount(allPlans.length);
      } else if (!trimmedQuery) {
        setSavedPlanCount(nextPlans.length);
      }
    } catch (error) {
      setHistoryError(error.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => refreshHistory(search), search ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [search]);

  async function handleSubmit(event) {
    event.preventDefault();
    const projectIdea = idea.trim();
    if (!projectIdea || busy) return;

    setBusy(true);
    setNotice(null);
    try {
      const result = await requestJson("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_idea: projectIdea }),
      });
      setPlan(result);
      setIdea("");
      setNotice({ message: "Your blueprint is ready and saved locally.", type: "success" });
      await refreshHistory(search);
      window.setTimeout(() => {
        document.querySelector("#generated-blueprint")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (error) {
      setNotice({ message: error.message, type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function openSavedPlan(project) {
    setBusy(true);
    setNotice(null);
    try {
      const result = await requestJson(
        `/api/plans/${encodeURIComponent(project.project_id)}`,
      );
      setPlan(result);
      setNotice({ message: "Saved blueprint opened.", type: "success" });
      window.setTimeout(() => {
        document.querySelector("#generated-blueprint")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (error) {
      setNotice({ message: error.message, type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function regenerateStage(stageNumber, feedback) {
    if (!plan || busy || regeneratingStage) return false;

    setRegeneratingStage(true);
    setNotice(null);
    try {
      const updatedPlan = await requestJson(
        `/api/plans/${encodeURIComponent(plan.project_id)}/regenerate-stage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stage_number: stageNumber, feedback }),
        },
      );
      setPlan(updatedPlan);
      await refreshHistory(search);
      setNotice({ message: `Stage ${String(stageNumber).padStart(2, "0")} regenerated and saved.`, type: "success" });
      return true;
    } catch (error) {
      setNotice({ message: error.message, type: "error" });
      return false;
    } finally {
      setRegeneratingStage(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deletingId) return;

    const projectId = deleteTarget.project_id;
    setDeletingId(projectId);
    try {
      await requestJson(`/api/plans/${encodeURIComponent(projectId)}`, {
        method: "DELETE",
      });
      setPlans((currentPlans) =>
        currentPlans.filter((project) => project.project_id !== projectId),
      );
      const remainingCount = Math.max(0, savedPlanCount - 1);
      setSavedPlanCount(remainingCount);
      setPlan((currentPlan) =>
        currentPlan?.project_id === projectId ? null : currentPlan,
      );
      setDeleteTarget(null);
      if (remainingCount < 3 && search) {
        setSearch("");
      }
      setNotice({ message: "Blueprint deleted from your local history.", type: "success" });
    } catch (error) {
      setDeleteTarget(null);
      setNotice({ message: error.message, type: "error" });
    } finally {
      setDeletingId(null);
    }
  }

  const showHistoryControls = savedPlanCount >= 3;

  return (
    <>
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <main className="app-shell">
        <header className="topbar">
          <a className="brand" href="/" aria-label="Project Mentor home">
            <span className="brand-mark">M</span>
            <span className="brand-name">PROJECT <b>MENTOR</b></span>
          </a>
          <span className="topbar-note">
            <span className="live-dot" /> AI PLANNING STUDIO
          </span>
        </header>

        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow hero-eyebrow"><span /> IDEA TO BUILDABLE PLAN</p>
            <h1>
              Big ideas deserve
              <br />
              <span>beautiful beginnings.</span>
            </h1>
            <p className="hero-description">
              Tell us what you want to build. Five specialist AI stages will shape
              your idea into a clear, actionable project blueprint.
            </p>
            <div className="hero-proof">
              <span className="proof-avatars" aria-hidden="true">
                <i>R</i><i>⌘</i><i>✦</i>
              </span>
              <span>From first thought to first sprint.</span>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="visual-glow" />
            <div className="visual-orbit orbit-outer" />
            <div className="visual-orbit orbit-inner" />
            <div className="visual-spark spark-one">✦</div>
            <div className="visual-spark spark-two">✧</div>
            <div className="visual-card">
              <span className="visual-card-icon">✳</span>
              <span className="visual-card-lines"><i /><i /><i /></span>
              <span className="visual-card-check">✓</span>
            </div>
            <span className="visual-label label-top">YOUR IDEA</span>
            <span className="visual-label label-bottom">A PLAN THAT MOVES</span>
          </div>
        </section>

        <section className="stage-ribbon" aria-label="Five planning stages">
          {workflow.map(([name], index) => (
            <div className="ribbon-step" key={name}>
              <span className="ribbon-number">{String(index + 1).padStart(2, "0")}</span>
              <span>{name}</span>
              {index < workflow.length - 1 && <span className="ribbon-arrow" aria-hidden="true">→</span>}
            </div>
          ))}
        </section>

        <section className="workspace">
          <div className="main-column">
            <form className="idea-card" onSubmit={handleSubmit}>
              <div className="card-heading">
                <div className="heading-icon" aria-hidden="true">✦</div>
                <div>
                  <p className="eyebrow">LET'S MAKE IT REAL</p>
                  <h2>What are you dreaming up?</h2>
                </div>
              </div>
              <label className="sr-only" htmlFor="project-idea">Describe your project idea</label>
              <textarea
                id="project-idea"
                maxLength={10000}
                onChange={(event) => setIdea(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="A booking app that helps neighborhood tutors schedule lessons and share resources with students..."
                required
                value={idea}
              />
              <div className="quick-starts" aria-label="Quick-start project ideas">
                <span className="quick-start-label">Quick start</span>
                {quickStarts.map(([label, prompt]) => (
                  <button
                    className="quick-start-chip"
                    key={label}
                    onClick={() => setIdea(prompt)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="form-footer">
                <span className="character-count">{idea.length.toLocaleString()} <i>/ 10,000</i></span>
                <div className="submit-actions">
                  <span className="submit-shortcut"><kbd>⌘</kbd> + <kbd>Enter</kbd> / <kbd>Ctrl</kbd> + <kbd>Enter</kbd></span>
                  <button className="primary-button" disabled={busy || !idea.trim()} type="submit">
                    <span>{busy ? "Creating your plan" : "Create my plan"}</span>
                    <span className="button-icon" aria-hidden="true">{busy ? "◌" : "↗"}</span>
                  </button>
                </div>
              </div>
            </form>

            {notice && (
              <div className={`notice notice-${notice.type}`} role={notice.type === "error" ? "alert" : "status"}>
                <span aria-hidden="true">{notice.type === "error" ? "!" : "✓"}</span>
                {notice.message}
                <button aria-label="Dismiss message" onClick={() => setNotice(null)} type="button">×</button>
              </div>
            )}

            <section
              className={`history-card${savedPlanCount === 0 ? " history-card-empty" : ""}`}
              aria-labelledby="history-heading"
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">YOUR LOCAL WORKSPACE</p>
                  <h2 id="history-heading">Saved blueprints <span className="count-pill">{plans.length}</span></h2>
                </div>
                {showHistoryControls && (
                  <button className="refresh-button" disabled={historyLoading} onClick={() => refreshHistory(search)} type="button">
                    <span className={historyLoading ? "refresh-icon spinning" : "refresh-icon"} aria-hidden="true">↻</span>
                    Refresh
                  </button>
                )}
              </div>
              {showHistoryControls && (
                <>
                  <label className="sr-only" htmlFor="history-search">Search saved plans</label>
                  <div className="search-wrap">
                    <span aria-hidden="true">⌕</span>
                    <input
                      autoComplete="off"
                      id="history-search"
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search"
                      type="search"
                      value={search}
                    />
                    {search && <button aria-label="Clear search" onClick={() => setSearch("")} type="button">×</button>}
                  </div>
                </>
              )}
              {historyLoading ? (
                <div className="history-skeleton" aria-label="Loading saved plans">
                  <span /><span /><span />
                </div>
              ) : historyError ? (
                <p className="history-empty history-error">{historyError}</p>
              ) : plans.length === 0 ? (
                <div className="history-empty">
                  <span aria-hidden="true">✧</span>
                  <p>{search ? "No blueprints match that search." : "Your first blueprint will appear here."}</p>
                </div>
              ) : (
                <ul className="history-list">
                  {plans.map((project) => (
                    <li className="history-row" key={project.project_id}>
                      <button
                        className="history-item"
                        disabled={busy}
                        onClick={() => openSavedPlan(project)}
                        type="button"
                      >
                        <span className="history-item-icon" aria-hidden="true">↗</span>
                        <span className="history-item-copy">
                          <span className="history-idea">{project.project_title || project.project_idea}</span>
                          <span className="history-meta">
                            {new Date(project.created_at).toLocaleString()}
                            <code>{project.project_id.slice(0, 8)}</code>
                          </span>
                        </span>
                        <span className="history-chevron" aria-hidden="true">›</span>
                      </button>
                      <button
                        aria-label={`Delete blueprint: ${project.project_title || project.project_idea}`}
                        className="delete-history-button"
                        disabled={busy || Boolean(deletingId)}
                        onClick={(event) => {
                          event.stopPropagation();
                          setDeleteTarget(project);
                        }}
                        title="Delete blueprint"
                        type="button"
                      >
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M4.5 7h15M9 7V4.5h6V7m-8.5 0 1 12h9l1-12M10 10.5v5m4-5v5" />
                        </svg>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="workflow-card">
            <div className="workflow-top">
              <p className="eyebrow">BUILT FOR YOUR NEXT STEP</p>
              <span className="workflow-icon" aria-hidden="true">✳</span>
            </div>
            <h2>What you'll get<br /><span>in your blueprint.</span></h2>
            <p className="workflow-intro">A connected, practical foundation to move from idea to execution.</p>
            <ol className="workflow-list">
              {blueprintDeliverables.map((deliverable, index) => (
                <li key={deliverable} style={{ "--step-delay": `${index * 90}ms` }}>
                  <span className="workflow-index">{String(index + 1).padStart(2, "0")}</span>
                  <span className="workflow-copy"><b>{deliverable}</b></span>
                  {index < blueprintDeliverables.length - 1 && <span className="workflow-connector" />}
                </li>
              ))}
            </ol>
            <div className="workflow-note">
              <span aria-hidden="true">✦</span>
              Ready to turn a thought into a plan.
            </div>
          </aside>
        </section>

        <div id="results" aria-live="polite">
          {plan && (
            <PlanResults
              onActionError={(message) => setNotice({ message, type: "error" })}
              onRegenerateStage={regenerateStage}
              plan={plan}
              regenerating={regeneratingStage}
            />
          )}
        </div>

        <footer className="footer">
          <a className="brand footer-brand" href="/">
            <span className="brand-mark">M</span>
            <span className="brand-name">PROJECT <b>MENTOR</b></span>
          </a>
          <span>Made for the ideas you can't stop thinking about.</span>
        </footer>
      </main>
      {busy && (
        <LoadingOverlay
          title="Giving your idea its game plan"
          message="Our planning team is connecting the details into one thoughtful blueprint."
        />
      )}
      {deleteTarget && (
        <DeleteConfirmation
          busy={deletingId === deleteTarget.project_id}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
          project={deleteTarget}
        />
      )}
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
