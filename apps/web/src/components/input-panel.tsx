import type { GenerationMode } from "../lib/experiment";
import { sample } from "../lib/sample";

type InputPanelProps = {
  input: string;
  setInput: (input: string) => void;
  running: boolean;
  configured: boolean | null;
  generate: (mode: GenerationMode) => Promise<void>;
};

export function InputPanel({
  input,
  setInput,
  running,
  configured,
  generate,
}: InputPanelProps) {
  return (
    <section className="input-panel" aria-labelledby="input-heading">
      <div className="panel-heading">
        <h2 id="input-heading">Input</h2>
        <button
          type="button"
          className="button-quiet"
          disabled={running}
          onClick={() => setInput(JSON.stringify(sample, null, 2))}
        >
          Load sample
        </button>
      </div>
      <label htmlFor="json-input">JSON records</label>
      <p className="field-help" id="input-help">
        An array of objects. Each needs a unique <code>id</code>.
      </p>
      <textarea
        id="json-input"
        aria-describedby="input-help input-limits"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        spellCheck={false}
        disabled={running}
      />
      <div className="editor-footer" id="input-limits">
        <span>Up to 24 records · 48 KB</span>
        <span>JSON</span>
      </div>
      <div className="input-actions">
        <button
          type="button"
          className="button button-primary"
          disabled={running}
          onClick={() => void generate("live")}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="m7 4 7 6-7 6z" />
          </svg>
          Generate with Jev
        </button>
        <button
          type="button"
          className="button"
          disabled={running}
          onClick={() => void generate("demo")}
        >
          Run demo
        </button>
      </div>
      <p className="privacy-note">
        Generate sends this JSON to TypeSafe. Demo uses local rules and no AI
        calls.
      </p>
      {configured === false && (
        <p className="setup-note">
          Add <code>TYPESAFE_API_KEY</code> to <code>apps/web/.dev.vars</code>{" "}
          and restart the server to use Jev.
        </p>
      )}
      <details className="catalog">
        <summary>The component catalog</summary>
        <p>
          Jev chooses a stack or grid to create children, or a Card, Table, or
          property list to display records. Badges identify records; Skeletons
          mark pending decisions.
        </p>
        <p>
          Children inherit the input, their record IDs, ancestor decisions, and
          the tree so far. Runs stop at 32 nodes or 4 levels.
        </p>
      </details>
    </section>
  );
}
