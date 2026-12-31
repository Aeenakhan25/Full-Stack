import React, {
  useState,
  useEffect,
  useMemo,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  Routes,
  Route,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Provider, useSelector, useDispatch } from "react-redux";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";

const api = async (path, body, extraHeaders = {}) => {
  const headers = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  if (sessionStorage.token) {
    headers.Authorization = "Bearer " + sessionStorage.token;
  }
  const r = await fetch("/" + path, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await r.json();
  } catch {
    data = {};
  }
  if (!r.ok) {
    const err = new Error(
      Array.isArray(data.message)
        ? data.message.join("; ")
        : data.message || r.statusText,
    );
    err.status = r.status;
    throw err;
  }
  return data;
};

// Redux holds coordinated cross-view selection state (unsaved station picks)
const selection = createSlice({
  name: "selection",
  initialState: [],
  reducers: {
    toggle: (list, { payload: s }) =>
      list.includes(s) ? list.filter((i) => i !== s) : [...list, s],
    set: (_, a) => a.payload,
  },
});

const store = configureStore({ reducer: selection.reducer });

// Context shares campaign, role, world catalogue, and command runner
const Night = createContext(null);

const pct = (n) => (100 * n).toFixed(1) + "%";
const formatMs = (v) => (v === null || v === undefined ? "MISS" : `${v} ms`);

// Custom hook encapsulating remote campaign lifecycle + 5s polling (< 10s requirement)
function useNight(id, onAuthFail) {
  const [night, set] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, fail] = useState("");
  const [authError, setAuthError] = useState(false);

  const refresh = () =>
    api("api/night/" + id)
      .then((s) => {
        set(s);
        fail("");
        setAuthError(false);
        setLoading(false);
      })
      .catch((e) => {
        setLoading(false);
        if (e.status === 401) {
          setAuthError(true);
          fail("Your session expired. Sign in again to continue.");
          if (onAuthFail) onAuthFail();
        } else {
          fail(e.message);
        }
      });

  useEffect(() => {
    set(null);
    setLoading(true);
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [id]);

  return { night, loading, error, authError, refresh, set };
}

function Login({ enter }) {
  const [name, user] = useState("director");
  const [password, pass] = useState("");
  const [error, msg] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    msg("");
    try {
      const info = await api("login", { name, password });
      sessionStorage.token = info.token;
      sessionStorage.role = info.role;
      const returnTo = sessionStorage.returnTo || "/";
      sessionStorage.removeItem("returnTo");
      enter(info.role);
      navigate(returnTo, { replace: true });
    } catch (x) {
      msg(x.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container auth">
      <small>OBSERVATION NETWORK / CS-301L</small>
      <h1>Umbra</h1>
      <p>One star. Twelve telescopes. A moving shadow.</p>
      <form onSubmit={login} className="panel">
        <label>
          Console role
          <select value={name} onChange={(e) => user(e.target.value)}>
            {["director", "observer", "analyst"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Password
          <input
            required
            type="password"
            value={password}
            onChange={(e) => pass(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}

function SkyMap({ world, ids, savedIds, h, night, onInspect, inspected }) {
  const [time, move] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      move((prev) => (prev >= 4000 ? -4000 : prev + 50));
    }, 60);
    return () => clearInterval(t);
  }, [playing]);

  // Equal horizontal and vertical scale: 1 km = 9 SVG units
  const scale = 9;
  const ox = 330;
  const oy = 195;

  return (
    <div className="map-block">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-pressed={playing}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <label className="m-0 flex-grow-1">
          Network time: <strong>{time} ms</strong>
          <input
            type="range"
            className="form-range"
            min="-4000"
            max="4000"
            step="10"
            value={time}
            onChange={(e) => move(+e.target.value)}
            aria-label="Network time in milliseconds"
          />
        </label>
      </div>

      <svg
        viewBox="0 0 660 390"
        preserveAspectRatio="xMidYMid meet"
        aria-label={`Station transect and moving candidate shadow ${h.id} on equal horizontal and vertical scales`}
        role="img"
      >
        <rect width="660" height="390" rx="10" fill="#111f33" />
        <rect
          x="35"
          width="605"
          y={oy - (h.centre + h.radius) * scale}
          height={2 * scale * h.radius}
          fill="#233f54"
        />
        {[-15, -10, -5, 0, 5, 10, 15].map((n) => (
          <g key={"y" + n}>
            <path
              d={`M35 ${oy - scale * n}h605`}
              stroke="#3b5064"
              strokeDasharray="3,5"
            />
            <text x={6} y={oy + 4 - scale * n}>
              {n}
            </text>
          </g>
        ))}
        {[-20, -10, 0, 10, 20].map((n) => (
          <g key={"x" + n}>
            <path
              d={`M${ox + scale * n} 15v340`}
              stroke="#2a3d4f"
              strokeDasharray="2,6"
            />
            <text x={ox + scale * n - 8} y={362}>
              {n}
            </text>
          </g>
        ))}
        <circle
          cx={ox + (scale * world.speed * time) / 1000}
          cy={oy - scale * h.centre}
          r={scale * h.radius}
          fill="#8fcfc31f"
          stroke="#7bd8c4"
          strokeWidth="2"
        />
        {world.stations.map((s) => {
          const isDraft = ids.includes(s.id);
          const isSaved = savedIds.includes(s.id);
          const fill = isDraft ? "#f9ba65" : isSaved ? "#7de3d1" : "#eaf1f6";
          const report = night?.reports?.find((r) => r.station === s.id);
          return (
            <g
              key={s.id}
              transform={`translate(${ox + scale * s.x},${oy - scale * s.y})`}
              role="button"
              tabIndex={0}
              aria-label={`Inspect station ${s.id}, cost ${s.cost}, zone ${s.zone}, ${
                report ? report.kind : "Pending"
              }`}
              onClick={() => onInspect(s.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onInspect(s.id);
                }
              }}
              style={{ cursor: "pointer" }}
            >
              <circle
                r={inspected === s.id ? 9 : isDraft || isSaved ? 6 : 4.5}
                fill={fill}
                stroke={inspected === s.id ? "#ffffff" : "#091422"}
                strokeWidth="1.5"
              />
              <text
                x={s.x < 0 ? -10 : 10}
                textAnchor={s.x < 0 ? "end" : "start"}
                y={4}
              >
                {s.id}
              </text>
            </g>
          );
        })}
        <text x={18} y={380}>
          y (km) / {h.id} (centre {h.centre} km, R={h.radius} km) at t={time} ms
        </text>
        <text x={495} y={380}>
          x (km), +x motion →
        </text>
      </svg>

      {inspected && (() => {
        const s = world.stations.find((x) => x.id === inspected);
        if (!s) return null;
        const hIdx = world.hypotheses.findIndex((x) => x.id === h.id);
        const pred = s.predictions[hIdx];
        const r = night?.reports?.find((x) => x.station === s.id);
        return (
          <div className="panel mt-2">
            <div className="d-flex justify-content-between align-items-center">
              <h3 className="m-0">Station Inspector: {s.id}</h3>
              <button type="button" onClick={() => onInspect("")}>
                Close
              </button>
            </div>
            <div className="row g-2 mt-1 small">
              <div className="col-6 col-md-4">
                Coords: ({s.x}, {s.y}) km · Zone {s.zone}
              </div>
              <div className="col-6 col-md-4">
                Cost: {s.cost} credits · Clock: {s.clock} ms
              </div>
              <div className="col-6 col-md-4">
                Clear forecast: <strong>{pct(s.p)}</strong>
              </div>
              <div className="col-6 col-md-4">
                Weather: cloud {s.cloud}%, hum {s.humidity}%, wind {s.wind} m/s
              </div>
              <div className="col-6 col-md-4">
                Predicted ({h.id}):{" "}
                {pred ? `${pred.start} to ${pred.end} ms` : "MISS"}
              </div>
              <div className="col-6 col-md-4">
                Latest evidence:{" "}
                {r ? `${r.kind} (v${r.revision})` : "Pending"}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function Planner() {
  const { world, night, command, role, run, statusMsg } = useContext(Night);
  const ids = useSelector((x) => x);
  const dispatch = useDispatch();
  const [which, pick] = useState(0);
  const [result, show] = useState(null);
  const [excluded, omit] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [savedScore, setSavedScore] = useState(null);
  const [inspected, setInspected] = useState("");
  const [showModel, setShowModel] = useState(false);

  const activeH = world.hypotheses[which];
  const cost = useMemo(
    () =>
      world.stations
        .filter((s) => ids.includes(s.id))
        .reduce((v, s) => v + s.cost, 0),
    [world, ids],
  );

  useEffect(() => {
    if (night.sites.length) {
      api("api/score?sites=" + night.sites.join(","))
        .then(setSavedScore)
        .catch(() => setSavedScore(null));
    } else {
      setSavedScore(null);
    }
  }, [night.sites.join(",")]);

  const choose = (sites) => dispatch(selection.actions.set(sites));
  const isDirty =
    JSON.stringify([...ids].sort()) !== JSON.stringify([...night.sites].sort());
  const added = ids.filter((x) => !night.sites.includes(x));
  const removed = night.sites.filter((x) => !ids.includes(x));

  return (
    <div className="row g-4">
      <section className="col-lg-7">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <h2 className="m-0">Shadow track</h2>
          <span
            className={
              night.phase === "Live" || night.phase === "Sealed"
                ? "badge bg-success"
                : isDirty
                ? "badge bg-warning text-dark"
                : "badge bg-info text-dark"
            }
          >
            {night.phase === "Locked" || night.phase === "Live"
              ? "LOCKED NETWORK"
              : night.phase === "Sealed"
              ? "SEALED"
              : isDirty
              ? "UNSAVED PREVIEW"
              : "MATCHES SAVED PLAN"}
          </span>
        </div>

        <div className="mb-2" role="group" aria-label="Candidate shadows">
          {world.hypotheses.map((h, i) => (
            <button
              key={h.id}
              type="button"
              aria-pressed={i === which}
              onClick={() => pick(i)}
            >
              {h.id}
            </button>
          ))}
        </div>

        <SkyMap
          world={world}
          ids={ids}
          savedIds={night.sites}
          h={activeH}
          night={night}
          inspected={inspected}
          onInspect={setInspected}
        />

        <p className="small text-secondary">
          Amber: unsaved selection · Teal: saved/locked site · White: unselected.
          Click or press Enter on any station to inspect full details.
        </p>

        <div className="panel">
          <h3>
            {ids.length} / {world.limit} stations · {cost} / {world.budget}{" "}
            credits (unused: {world.budget - cost})
          </h3>
          <div className="d-flex flex-wrap">
            <button
              type="button"
              onClick={() =>
                run(async () => {
                  const r = await api("api/search?exclude=" + excluded.join(","));
                  choose(r.sites);
                  show(r);
                })
              }
            >
              Optimise
            </button>
            <button
              type="button"
              onClick={() =>
                run(async () =>
                  show(await api("api/score?sites=" + ids.join(","))),
                )
              }
            >
              Score selection
            </button>
            <button type="button" onClick={() => choose(night.sites)}>
              Use saved
            </button>
            {[0, 1].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() =>
                  run(async () =>
                    setComparison(
                      await api(
                        "api/compare?extra=" +
                          n +
                          "&exclude=" +
                          excluded.join(","),
                      ),
                    ),
                  )
                }
              >
                Compare ({world.budget + n} cr)
              </button>
            ))}
          </div>

          {role === "director" && night.phase === "Draft" && (
            <div className="mt-2 pt-2 border-top border-secondary">
              <button
                type="button"
                className="btn-accent"
                disabled={!ids.length || cost > world.budget || ids.length > world.limit}
                onClick={() => command({ action: "plan", sites: ids })}
              >
                Save plan
              </button>
              <button
                type="button"
                disabled={!night.sites.length}
                onClick={() => command({ action: "lock" })}
              >
                Lock saved plan
              </button>
              {statusMsg && <span className="ms-2 small">{statusMsg}</span>}
            </div>
          )}

          {result && (
            <div className="mt-3 pt-2 border-top border-secondary">
              <h4>Preview vs Saved Comparison</h4>
              <div className="row g-2 small">
                <div className="col-md-6">
                  <strong>Preview</strong>: {result.sites.join(", ")} · score{" "}
                  {result.score.toFixed(6)} · cost {result.cost}
                  {result.examined !== undefined &&
                    ` (${result.examined} plans examined)`}
                </div>
                <div className="col-md-6">
                  <strong>Saved</strong>:{" "}
                  {savedScore
                    ? `${savedScore.sites.join(", ")} · score ${savedScore.score.toFixed(6)} · cost ${savedScore.cost}`
                    : "None yet"}
                </div>
              </div>
              {savedScore && (
                <p className="small mt-1 mb-0">
                  Score delta:{" "}
                  <strong>
                    {(result.score - savedScore.score >= 0 ? "+" : "") +
                      (result.score - savedScore.score).toFixed(6)}
                  </strong>{" "}
                  · Added: {added.join(", ") || "none"} · Removed:{" "}
                  {removed.join(", ") || "none"}
                </p>
              )}
              <details className="mt-2">
                <summary>Pair breakdown (zone max probabilities)</summary>
                <div className="small">
                  {result.pairs.map((p) => (
                    <div key={p.left + p.right} className="py-1 border-bottom border-secondary">
                      <strong>
                        {p.left} / {p.right}
                      </strong>{" "}
                      · gain {p.gain.toFixed(5)} · P={pct(p.probability || 0)} ·{" "}
                      sites: {p.sites.join(", ") || "none"}{" "}
                      {p.zones &&
                        Object.keys(p.zones).length > 0 &&
                        `(${Object.entries(p.zones)
                          .map(([z, q]) => `${z}: ${pct(q)}`)
                          .join(", ")})`}
                    </div>
                  ))}
                </div>
              </details>
            </div>
          )}

          {comparison && (
            <div className="mt-3 pt-2 border-top border-secondary small">
              <h4>Policy Comparison (Budget: {comparison.budget} credits)</h4>
              <p className="mb-1">
                <strong>Optimum</strong>: {comparison.optimum.sites.join(", ")} ·{" "}
                score {comparison.optimum.score.toFixed(6)} · cost{" "}
                {comparison.optimum.cost}
              </p>
              <p className="mb-1">
                <strong>Greedy (by forecast)</strong>:{" "}
                {comparison.greedy
                  ? `${comparison.greedy.sites.join(", ")} · score ${comparison.greedy.score.toFixed(6)} · cost ${comparison.greedy.cost}`
                  : "None"}
              </p>
              <p className="mb-0">
                <strong>Director &gt;70% rule</strong>:{" "}
                {comparison.threshold70?.sites?.length
                  ? `${comparison.threshold70.sites.join(", ")} · score ${comparison.threshold70.score.toFixed(6)} · cost ${comparison.threshold70.cost}`
                  : comparison.threshold70?.note || "No deployment"}
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="col-lg-5">
        <h2>Station selection</h2>
        <p className="small">
          Accessible non-colour table of all stations, predictions for{" "}
          <strong>{activeH.id}</strong>, and exclusion controls.
        </p>
        <div className="table-responsive">
          <table aria-label="Station selection and predictions">
            <thead>
              <tr>
                <th>Use</th>
                <th>Site</th>
                <th>Zone</th>
                <th>Cost</th>
                <th>Clear</th>
                <th>{activeH.id} (ms)</th>
                <th>Excl</th>
              </tr>
            </thead>
            <tbody>
              {world.stations.map((s) => {
                const pred = s.predictions[which];
                return (
                  <tr key={s.id}>
                    <td>
                      <input
                        aria-label={`Select ${s.id}`}
                        type="checkbox"
                        checked={ids.includes(s.id)}
                        onChange={() => dispatch(selection.actions.toggle(s.id))}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-link-like"
                        onClick={() => setInspected(s.id)}
                      >
                        {s.id}
                      </button>
                    </td>
                    <td>{s.zone}</td>
                    <td>{s.cost}</td>
                    <td>{pct(s.p)}</td>
                    <td className="small">
                      {pred ? `${pred.start}..${pred.end}` : "MISS"}
                    </td>
                    <td>
                      <input
                        aria-label={`Exclude ${s.id}`}
                        type="checkbox"
                        checked={excluded.includes(s.id)}
                        onChange={() =>
                          omit(
                            excluded.includes(s.id)
                              ? excluded.filter((x) => x !== s.id)
                              : [...excluded, s.id],
                          )
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="panel mt-3 small">
          <div className="d-flex justify-content-between align-items-center">
            <span>
              Model: <strong>{world.model.version}</strong> (
              {world.model.selectedModel || "logistic"}) · Test Brier{" "}
              <strong>{world.model.brier.toFixed(4)}</strong>
            </span>
            <button type="button" onClick={() => setShowModel((x) => !x)}>
              {showModel ? "Hide details" : "Inspect model"}
            </button>
          </div>
          {showModel && (
            <div className="mt-2 pt-2 border-top border-secondary">
              <p className="mb-1">
                Features: {(world.model.featureOrder || []).join(", ")}
              </p>
              <p className="mb-1">
                Scales: {(world.model.featureScale || []).join(", ")}
              </p>
              <p className="mb-1">
                Dev Brier: {world.model.devBrier?.toFixed(4) ?? "n/a"} · Train
                rows: {world.model.trainingRows}
              </p>
              {world.model.modelCard?.limitations && (
                <p className="mb-0 text-secondary">
                  {world.model.modelCard.limitations}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Capture() {
  const { night, role, command, world, id, statusMsg } = useContext(Night);
  const draftKey = `umbra_draft_${id}_${role}`;

  const [site, setSite] = useState("");
  const current = night.sites.includes(site) ? site : night.sites[0] || "";
  const [kind, setKind] = useState("MISS");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [pendingKey, setPendingKey] = useState("");

  // Restore saved draft on mount/campaign change
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (saved) {
        if (saved.site) setSite(saved.site);
        if (saved.kind) setKind(saved.kind);
        if (saved.start !== undefined) setStart(saved.start);
        if (saved.end !== undefined) setEnd(saved.end);
        if (saved.pendingKey) setPendingKey(saved.pendingKey);
      }
    } catch {
      // ignore corrupted draft
    }
  }, [draftKey]);

  // Persist draft for interruption recovery
  useEffect(() => {
    if (role !== "observer") return;
    localStorage.setItem(
      draftKey,
      JSON.stringify({ site: current, kind, start, end, pendingKey }),
    );
  }, [draftKey, role, current, kind, start, end, pendingKey]);

  const rev =
    (night.reports.find((r) => r.station === current)?.revision || 0) + 1;
  const allReported =
    night.sites.length > 0 &&
    night.sites.every((s) => night.reports.some((r) => r.station === s));

  async function submit(e) {
    e.preventDefault();
    const key = pendingKey || crypto.randomUUID();
    setPendingKey(key);
    const payload = {
      action: "report",
      station: current,
      kind,
      revision: rev,
      ...(kind === "HIT" ? { start: Number(start), end: Number(end) } : {}),
    };
    const ok = await command(payload, key);
    if (ok) {
      setPendingKey("");
      setStart("");
      setEnd("");
      localStorage.removeItem(draftKey);
    }
  }

  return (
    <>
      <h2>Observation console</h2>
      {night.phase === "Draft" && (
        <p className="panel">
          Network is still in <strong>Draft</strong>. Director must save and lock
          a plan before observations can be submitted.
        </p>
      )}
      {night.phase === "Live" && role === "observer" && (
        <form className="panel" onSubmit={submit}>
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label>
                Station
                <select
                  className="form-select"
                  value={current}
                  onChange={(e) => setSite(e.target.value)}
                >
                  {night.sites.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="col-md-3">
              <label>
                Signal
                <select
                  className="form-select"
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  {["HIT", "MISS", "CLOUD"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            {kind === "HIT" && (
              <>
                <div className="col-md-3">
                  <label>
                    Start (local ms)
                    <input
                      className="form-control"
                      name="start"
                      required
                      type="number"
                      min="-60000"
                      max="60000"
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                    />
                  </label>
                </div>
                <div className="col-md-3">
                  <label>
                    End (local ms)
                    <input
                      className="form-control"
                      name="end"
                      required
                      type="number"
                      min="-60000"
                      max="60000"
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}
          </div>
          <div className="mt-2 d-flex flex-wrap align-items-center gap-2">
            <button type="submit">Submit revision {rev}</button>
            {pendingKey && (
              <span className="small text-warning">
                Pending retry key saved ({pendingKey.slice(0, 8)}…) — retrying
                is safe and idempotent.
              </span>
            )}
            {statusMsg && <span className="small">{statusMsg}</span>}
          </div>
        </form>
      )}

      <div className="table-responsive">
        <table aria-label="Deployed station observations">
          <thead>
            <tr>
              <th>Station</th>
              <th>Clock Offset</th>
              <th>Status</th>
              <th>Local Contacts</th>
              <th>Corrected (Network ms)</th>
            </tr>
          </thead>
          <tbody>
            {night.sites.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-secondary">
                  No stations deployed yet.
                </td>
              </tr>
            ) : (
              night.sites.map((s) => {
                const st = world.stations.find((x) => x.id === s);
                const r = night.reports.find((x) => x.station === s);
                const badgeClass = !r
                  ? "badge bg-secondary"
                  : r.kind === "HIT"
                  ? "badge bg-warning text-dark"
                  : r.kind === "MISS"
                  ? "badge bg-info text-dark"
                  : "badge bg-dark border border-secondary";
                return (
                  <tr key={s}>
                    <td>
                      <strong>{s}</strong>
                    </td>
                    <td>{st?.clock ?? 0} ms</td>
                    <td>
                      <span className={badgeClass}>
                        {r ? `${r.kind} v${r.revision}` : "PENDING"}
                      </span>
                    </td>
                    <td>
                      {r?.kind === "HIT" ? `${r.start} to ${r.end} ms` : "—"}
                    </td>
                    <td>
                      {r?.kind === "HIT"
                        ? `${r.start - (st?.clock ?? 0)} to ${r.end - (st?.clock ?? 0)} ms`
                        : "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {role === "director" && night.phase === "Live" && (
        <div className="mt-3">
          <button
            type="button"
            disabled={!allReported}
            onClick={() => command({ action: "seal" })}
          >
            Seal campaign
          </button>
          {!allReported && (
            <span className="ms-2 small text-secondary">
              Every deployed station must report before sealing.
            </span>
          )}
        </div>
      )}
    </>
  );
}

function Evidence() {
  const { night, id, run } = useContext(Night);
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const linkedAt = params.get("at");

  const [past, setPast] = useState(null);
  const [events, setEvents] = useState([]);
  const [omit, setOmit] = useState("");
  const [review, setReview] = useState(null);

  useEffect(() => {
    run(async () => setEvents(await api("api/night/" + id + "/events")));
  }, [id, night.version]);

  useEffect(() => {
    if (linkedAt !== null && /^\d+$/.test(linkedAt)) {
      run(async () =>
        setPast(await api("api/night/" + id + "?at=" + linkedAt)),
      );
    }
  }, [id, linkedAt]);

  const s = past || night;

  useEffect(() => {
    run(async () =>
      setReview(
        await api(
          "api/night/" +
            id +
            "/review?at=" +
            s.version +
            "&omit=" +
            encodeURIComponent(omit),
        ),
      ),
    );
  }, [id, s.version, omit]);

  return (
    <div className="row g-4">
      <section className="col-md-7">
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-2">
          <h2 className="m-0">
            Publication · {id} (v{s.version}
            {past ? " · HISTORICAL" : " · LIVE"})
          </h2>
          <button
            type="button"
            className="no-print"
            onClick={() => window.print()}
          >
            Print view
          </button>
        </div>

        <div className="panel no-print mb-3">
          <label className="m-0">
            Leave-one-out sensitivity preview (preserves official record)
            <select
              className="form-select mt-1"
              value={omit}
              onChange={(e) => setOmit(e.target.value)}
            >
              <option value="">All effective readings</option>
              {s.reports.map((r) => (
                <option key={r.station} value={r.station}>
                  Without {r.station}
                </option>
              ))}
            </select>
          </label>
        </div>

        {review && (
          <div className="panel mb-3">
            <strong>{omit ? "Temporary preview" : "Official assessment"}</strong>
            {" · "}Verdict:{" "}
            <span
              className={
                review.verdict === "Inconclusive"
                  ? "badge bg-warning text-dark"
                  : "badge bg-success"
              }
            >
              {review.verdict}
            </span>
            {" · "}Clear readings: {review.clear} · Model: {s.modelVersion}
          </div>
        )}

        {(review?.ranking || s.posterior).map((h) => (
          <details key={h.id} className="mb-1">
            <summary>
              <strong>{h.id}</strong> · {pct(h.p)} · centre {h.centre} km ·
              radius {h.radius} km
            </summary>
            <progress value={h.p} max="1" />
            <div className="small">
              {h.factors.map((f) => (
                <p key={f.station} className="mb-1">
                  {f.station} ({f.kind || "obs"}) · likelihood{" "}
                  {f.likelihood.toPrecision(4)}
                  {f.correctedStart !== undefined &&
                    ` · corrected ${f.correctedStart}..${f.correctedEnd} ms vs pred ${
                      f.predictedStart === null
                        ? "MISS"
                        : `${f.predictedStart}..${f.predictedEnd} ms`
                    }`}
                </p>
              ))}
            </div>
          </details>
        ))}
      </section>

      <section className="col-md-5 no-print">
        <h2>Decision journal</h2>
        <div className="d-flex flex-wrap gap-2 mb-2">
          <button
            type="button"
            onClick={() => {
              setPast(null);
              setOmit("");
            }}
          >
            Return to Live
          </button>
          <a
            className="btn-link-like"
            download={`${id}.json`}
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(events, null, 2))
            }
          >
            Export journal
          </a>
        </div>
        {events.length === 0 ? (
          <p className="text-secondary small">No accepted decisions yet.</p>
        ) : (
          events.map((e) => (
            <div key={e.seq} className="py-1 border-bottom border-secondary small">
              <button
                type="button"
                aria-pressed={past?.version === e.version}
                onClick={() =>
                  run(async () =>
                    setPast(
                      await api("api/night/" + id + "?at=" + e.version),
                    ),
                  )
                }
              >
                v{e.version}
              </button>{" "}
              <strong>{e.actor}</strong> / {e.command.action}{" "}
              {e.command.station || ""}
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function Desk({ role, logout }) {
  const [id, change] = useState(localStorage.campaign || "eclipse");
  const [world, setWorld] = useState(null);
  const [msg, tell] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const { night, loading, error, authError, refresh, set: update } = useNight(
    id,
    logout,
  );

  async function run(fn) {
    try {
      tell("");
      await fn();
    } catch (e) {
      if (e.status === 401) {
        logout();
        return;
      }
      tell(e.message);
    }
  }

  useEffect(() => {
    run(async () => setWorld(await api("api/sky")));
  }, []);

  async function command(body, explicitKey) {
    setStatusMsg("Pending…");
    try {
      const next = await api("api/night/" + id, {
        ...body,
        key: explicitKey || crypto.randomUUID(),
        version: night.version,
      });
      update(next);
      tell("");
      setStatusMsg("Accepted (v" + next.version + ")");
      return true;
    } catch (e) {
      if (e.status === 401) {
        logout();
        return false;
      }
      tell(e.message);
      setStatusMsg("Rejected");
      return false;
    }
  }

  return (
    <main className="container py-3 py-md-4">
      <header className="no-print">
        <b>UMBRA / {role}</b>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = e.target.campaign.value.trim();
            localStorage.campaign = val;
            change(val);
            store.dispatch(selection.actions.set([]));
          }}
        >
          <input
            aria-label="Campaign name"
            name="campaign"
            defaultValue={id}
            pattern="[a-z0-9\-]{1,40}"
            required
          />
          <button type="submit">Open</button>
        </form>
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </header>
      <nav className="no-print">
        {[
          ["/", "Plan"],
          ["/capture", "Observe"],
          ["/evidence", "Reconstruct"],
        ].map(([path, title]) => (
          <NavLink key={path} to={path}>
            {title}
          </NavLink>
        ))}
      </nav>
      {(msg || error) && (
        <p role="alert" className="panel">
          {authError ? "Authentication required: " : ""}
          {msg || error}{" "}
          <button type="button" onClick={refresh}>
            Refresh
          </button>
        </p>
      )}
      {world && night && !loading ? (
        <Night.Provider
          value={{ world, night, role, id, run, command, statusMsg }}
        >
          <p className="small mb-3">
            Campaign: <strong>{id}</strong> · Phase:{" "}
            <strong>{night.phase}</strong> · Version:{" "}
            <strong>v{night.version}</strong> · Saved sites:{" "}
            {night.sites.join(", ") || "none"}
          </p>
          <Routes key={id}>
            <Route path="/" element={<Planner />} />
            <Route path="/capture" element={<Capture />} />
            <Route path="/evidence" element={<Evidence />} />
          </Routes>
        </Night.Provider>
      ) : (
        <p>Reading the sky…</p>
      )}
    </main>
  );
}

function App() {
  const [role, enter] = useState(sessionStorage.role || "");
  const location = useLocation();

  useEffect(() => {
    if (!role && location.pathname !== "/") {
      sessionStorage.returnTo = location.pathname + location.search;
    }
  }, [role, location]);

  return role ? (
    <Desk
      role={role}
      logout={() => {
        sessionStorage.clear();
        store.dispatch(selection.actions.set([]));
        enter("");
      }}
    />
  ) : (
    <Login enter={enter} />
  );
}

createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <HashRouter>
      <App />
    </HashRouter>
  </Provider>,
);
