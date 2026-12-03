import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { DashboardIcon } from "./DashboardIcon";

type ProfileDraft = {
  ageBand: string;
  experience: string;
  goal: string;
  daysPerWeek: number | "";
};

const emptyProfile: ProfileDraft = { ageBand: "", experience: "", goal: "", daysPerWeek: "" };

export function Master50Onboarding({
  apiUrl,
  token,
  onBack,
}: {
  apiUrl: string;
  token: string;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const profileUrl = `${apiUrl}/api/master50/profile`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(profileUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data: { profile: ProfileDraft | null } = await response.json();
        if (!controller.signal.aborted) setDraft(data.profile ?? emptyProfile);
      } catch {
        if (!controller.signal.aborted) setLoadFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [profileUrl, token, attempt]);

  function change<K extends keyof ProfileDraft>(field: K, value: ProfileDraft[K]) {
    setDraft(previous => ({ ...previous, [field]: value }));
    setStatus("");
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatus("");
    setError("");

    try {
      const response = await fetch(profileUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(draft),
      });
      const data: { profile?: ProfileDraft; error?: string } = await response.json();
      if (!response.ok || !data.profile) {
        setError(data.error || "No se pudo guardar el perfil. Inténtalo de nuevo.");
        return;
      }
      setDraft(data.profile);
      setStatus("Perfil inicial guardado.");
    } catch {
      setError("No se pudo guardar el perfil. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card portal-view" aria-labelledby="master50-heading">
      <header className="portal-heading">
        <span className="dashboard-icon-tile"><DashboardIcon name="runner" /></span>
        <div>
          <h1 id="master50-heading">Master 50+</h1>
          <p>Completa tu perfil inicial para el programa de running de 50 años en adelante.</p>
        </div>
      </header>

      {loading && <p role="status">Cargando tu perfil…</p>}
      {loadFailed && (
        <div className="notice error" role="alert">
          <p>No se pudo cargar tu perfil Master 50+.</p>
          <button className="ghost-button" type="button" onClick={() => {
            setLoading(true);
            setLoadFailed(false);
            setAttempt(value => value + 1);
          }}>Reintentar</button>
        </div>
      )}

      {!loading && !loadFailed && (
        <form className="form onboarding-form" onSubmit={save}>
          <section className="onboarding-panel">
            <h2>Tu objetivo y disponibilidad</h2>
            <div className="two-col">
              <label className="field">
                <span>Rango de edad</span>
                <select required value={draft.ageBand} disabled={saving}
                  onChange={event => change("ageBand", event.target.value)}>
                  <option value="">Selecciona tu rango</option>
                  <option value="50-59">50–59 años</option>
                  <option value="60-69">60–69 años</option>
                  <option value="70-79">70–79 años</option>
                  <option value="80+">80 años o más</option>
                </select>
              </label>
              <label className="field">
                <span>Experiencia corriendo</span>
                <select required value={draft.experience} disabled={saving}
                  onChange={event => change("experience", event.target.value)}>
                  <option value="">Selecciona tu experiencia</option>
                  <option value="starting">Estoy empezando</option>
                  <option value="returning">Estoy retomando después de una pausa</option>
                  <option value="regular">Corro con regularidad</option>
                </select>
              </label>
              <label className="field">
                <span>Objetivo</span>
                <select required value={draft.goal} disabled={saving}
                  onChange={event => change("goal", event.target.value)}>
                  <option value="">Selecciona tu objetivo</option>
                  <option value="fitness">Mejorar mi condición física</option>
                  <option value="5k">5 km</option>
                  <option value="10k">10 km</option>
                  <option value="half">Medio maratón</option>
                  <option value="marathon">Maratón</option>
                </select>
              </label>
              <label className="field">
                <span>Días disponibles por semana</span>
                <select required value={draft.daysPerWeek} disabled={saving}
                  onChange={event => change("daysPerWeek", event.target.value ? Number(event.target.value) : "")}>
                  <option value="">Selecciona tu disponibilidad</option>
                  {[1, 2, 3, 4, 5, 6, 7].map(day => (
                    <option key={day} value={day}>{day}</option>
                  ))}
                </select>
              </label>
            </div>
            <p>La activación del plan especializado queda pendiente del consentimiento y de la validación de aptitud médica para tu objetivo.</p>
          </section>
          {status && <div className="notice" role="status">{status}</div>}
          {error && <div className="notice error" role="alert">{error}</div>}
          <div className="button-row onboarding-actions">
            <button className="ghost-button" type="button" onClick={onBack}>Volver a mi cuenta</button>
            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? "Guardando…" : "Guardar perfil inicial"}
            </button>
          </div>
        </form>
      )}
      {(loading || loadFailed) && (
        <button className="ghost-button" type="button" onClick={onBack}>Volver a mi cuenta</button>
      )}
    </section>
  );
}
