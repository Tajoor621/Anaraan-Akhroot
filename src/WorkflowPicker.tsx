const workflows = [
  [
    "text",
    "Text to photo",
    "AI generation",
    "M4 5h16M12 5v14m-4 0h8M4 5v3m16-3v3",
  ],
  [
    "photo",
    "Photo to photo",
    "Edit or restyle",
    "M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3 17l5-5 4 4 4-6 5 7M8 8h.01",
  ],
  [
    "enhance",
    "Enhance",
    "Photo & video",
    "M4 20 16 8l-3-3L1 17l3 3Zm5-11 3 3M18 2v4m-2-2h4m0 9v6m-3-3h6M5 2v4M3 4h4",
  ],
  ["video", "Image to video", "Animate a still", "M3 5h18v14H3zM10 9l5 3-5 3z"],
] as const;
export type Workflow = (typeof workflows)[number][0];
export default function WorkflowPicker({
  active,
  onPick,
  busy,
}: {
  active: Workflow | undefined;
  onPick: (id: Workflow) => void;
  busy: boolean;
}) {
  return (
    <div className="workflows" role="group" aria-label="Studio tools">
      {workflows.map(([id, name, hint, path]) => (
        <button
          key={id}
          type="button"
          disabled={busy}
          aria-pressed={active === id}
          aria-label={id === "enhance" ? "Enhance photo / video" : name}
          onClick={() => onPick(id)}
        >
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.65"
            aria-hidden="true"
          >
            <path d={path} />
          </svg>
          <span>{name}</span>
          <span>{hint}</span>
        </button>
      ))}
    </div>
  );
}
