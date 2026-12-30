import type { ClipOptions } from "./lib/remix";

export default function ClipControls({
  value,
  change,
}: {
  value: ClipOptions;
  change: (next: ClipOptions) => void;
}) {
  return (
    <details>
      <summary>
        Local animation · {value.width}p · {value.seconds}s
      </summary>
      <label>
        Camera motion
        <select
          value={value.motion}
          onChange={(e) =>
            change({
              ...value,
              motion: e.target.value as ClipOptions["motion"],
            })
          }
        >
          <option value="pulse">Zoom loop</option>
          <option value="push">Slow push in</option>
          <option value="pan">Pan across</option>
          <option value="lights">Lights only</option>
        </select>
      </label>
      <label>
        Recording size
        <select
          value={value.width}
          onChange={(e) => change({ ...value, width: Number(e.target.value) })}
        >
          {[540, 720, 1080].map((w) => (
            <option key={w} value={w}>
              {w} × {(w * 16) / 9}
            </option>
          ))}
        </select>
      </label>
      <label>
        Recording length
        <select
          value={value.seconds}
          onChange={(e) =>
            change({ ...value, seconds: Number(e.target.value) })
          }
        >
          {[2, 4, 6, 10].map((n) => (
            <option key={n} value={n}>
              {n} seconds
            </option>
          ))}
        </select>
      </label>
      <p>Silent portrait crop. Keep the screen open while recording.</p>
    </details>
  );
}
