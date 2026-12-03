import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent, RefObject } from "react";
import { GoogleSignIn, type SignupTrial } from "./GoogleSignIn";
import { DashboardIcon, type DashboardIconName } from "./DashboardIcon";
import { Master50Onboarding } from "./Master50Onboarding";
import {
  getMaster50Entry, isMaster50Enabled, MASTER50_ONBOARDING_PATH, MASTER50_REGISTER_PATH,
} from "./master50-routing";
import "./AthleteDashboard.css";
import "./PortalViews.css";

const API_URL = import.meta.env.VITE_API_URL || "https://trainingapp-api.marco-cruz.workers.dev";

const PAYPAL_STARTER_PLAN_ID = "P-19H35231X9575980TNH5DTZA";
const PAYPAL_PERFORMANCE_PLAN_ID = "P-6GE16555S80643802NH5DTZA";
const PAYPAL_PRO_PLAN_ID = "P-7J192125FH642021ANH5DTZA";

const AUTH_TOKEN_KEY = "trainingapp_auth_token";
const TRIAL_DEVICE_ID_KEY = "trainingapp_trial_device_id";
const STRAVA_REVIEW_QUERY_PARAM = "strava_review";
const STRAVA_PUBLIC_VISIBLE = false;
const MASTER50_ENABLED = isMaster50Enabled(
  window.location.hostname,
  import.meta.env.VITE_MASTER50_ENABLED,
);

function getMaster50AuthTab() {
  return getMaster50Entry(window.location.pathname, MASTER50_ENABLED);
}

function replacePortalPath(pathname: string) {
  const url = new URL(window.location.href);
  url.pathname = pathname;
  window.history.replaceState(window.history.state, "", url);
}

type TabMode =
  | "home"
  | "onboarding"
  | "plan"
  | "metrics"
  | "membership"
  | "profile"
  | "master50"
  | "login"
  | "register";

type AthleteTab = Exclude<TabMode, "login" | "register">;

const ATHLETE_NAV_ITEMS: ReadonlyArray<{
  tab: AthleteTab;
  label: string;
  mobileLabel?: string;
  icon: DashboardIconName;
}> = [
  { tab: "home", label: "Inicio", icon: "home" },
  { tab: "onboarding", label: "Perfil de corredor", mobileLabel: "Corredor", icon: "runner" },
  { tab: "plan", label: "Entrenamiento", mobileLabel: "Plan", icon: "calendar" },
  { tab: "metrics", label: "Métricas", icon: "metrics" },
  { tab: "membership", label: "Membresía", icon: "membership" },
  { tab: "profile", label: "Mis datos", icon: "profile" },
];

type AuthUser = {
  id: string;
  email: string;
  name: string;
};

type Membership = {
  id?: string;
  plan_code?: string | null;
  status?: string | null;
  provider_subscription_id?: string | null;
  payer_email?: string | null;
  updated_at?: string | null;
};

type Entitlements = {
  has_active_membership?: number;
  can_generate_base_plan?: number;
  can_connect_strava?: number;
  can_use_strava_metrics?: number;
  can_generate_advanced_plan?: number;
  can_regenerate_with_history?: number;
  can_use_premium_planning?: number;
  source_plan_code?: string | null;
};

type TrialStatus = {
  status: "active" | "expired" | "converted" | "unavailable" | string;
  plan_code?: string | null;
  started_at?: string | null;
  expires_at?: string | null;
  expired_at?: string | null;
  converted_at?: string | null;
  duration_days?: number;
  reason?: string | null;
};

type StravaStatus = {
  connected: boolean;
  status?: string;
  scope?: string | null;
  athleteId?: string | null;
  lastSyncAt?: string | null;
};

type Session = {
  id?: string;
  day_of_week?: string;
  session_type?: string;
  title: string;
  objective?: string;
  distance_target?: number | null;
  duration_target?: number | null;
  intensity_zone?: string;
  warmup_text?: string;
  main_set_text?: string;
  cooldown_text?: string;
  estimated_load?: number;
  status?: string;
};


type TrainingPlan = {
  id?: string;
  created_at?: string;
  start_date?: string;
  target_distance?: string;
  distance?: string;
  goal_distance?: string;
  plan_summary?: string | null;
};

// TRAININGAPP_ADAPTIVE_ADJUSTMENT_TYPE_V1
type AdaptiveAdjustment = {
  source_week_number: number;
  target_week_number: number;
  status: string;
  action: "increase" | "maintain" | "reduce";
  risk_level: "low" | "medium" | "high";
  volume_factor: number;
  pace_delta_seconds: number;
  completion_rate: number;
  distance_completion_rate: number;
  planned_distance_km: number;
  actual_distance_km: number;
  average_pace_seconds_per_km?: number | null;
  average_effort_score?: number | null;
  fatigue_score: number;
  soreness_score: number;
  sleep_quality_score: number;
  reason: string;
  source?: string;
  scheduled_for?: string;
  applied_at?: string;
};

type Week = {
  id?: string;
  week_number: number;
  focus_label?: string;
  total_target_distance?: number;
  notes?: string | null;
  sessions: Session[];
};

type MetricsWindow = {
  windowDays: number;
  totalDistanceKm: number;
  totalMovingTimeSeconds: number;
  activityCount: number;
  avgDistanceKm: number;
  longRunKm: number;
  avgPaceSecondsPerKm: number;
  daysActive: number;
  consistencyScore: number;
  trainingLoadScore: number;
  snapshotDate?: string;
  createdAt?: string;
};

type MetricsResponse = {
  days7: MetricsWindow | null;
  days28: MetricsWindow | null;
  days56: MetricsWindow | null;
};

type ManualSessionEntry = {
  completed: boolean;
  pace: string;
  completedAt?: string;
  missed?: boolean;
  missedAt?: string;
};


type FeasibilityStatus =
  | "feasible"
  | "challenging"
  | "not_recommended"
  | "insufficient_data";

type FeasibilityAssessment = {
  status: FeasibilityStatus;
  confidence: "low" | "medium" | "high";
  evaluatedOn: string;
  athleteTimeZone: string;
  daysUntilEvent: number;
  fullWeeksRemaining: number;
  extraDaysRemaining: number;
  weeksAvailable: number;
  buildWeeks: number;
  taperWeeks: number;
  baselineLongRunKm: number | null;
  baselineWeeklyVolumeKm: number | null;
  adherencePct: number | null;
  projectedPeakLongRunKm: number | null;
  projectedPeakWeeklyVolumeKm: number | null;
  reasons: string[];
  message: string;
  requiresExplicitReview: boolean;
};

type OnboardingV2Form = {
  weeklyMileageKm: Array<number | null>;
  recentLongRunKm: number | null;
  lastLongRunDate: string;
  preferredLongRunDay: string;
  maxSessionMinutes: number | null;
  strengthDaysPerWeek: number;
  strengthEquipment: string;
  returningAfterBreak: boolean;
  discomfortStatus: "no_response" | "no" | "yes";
  recentPbDistance: string;
  recentPbMinutes: number | null;
  trainingNotes: string;
};

// TRAININGAPP_ONBOARDING_UI_HMS_V2_1
// Keep backend/API contract in decimal minutes. UI accepts separate HH:MM:SS.
type PbTimeParts = { hours: string; minutes: string; seconds: string };

function pbMinutesToParts(totalMinutes: number | null | undefined): PbTimeParts {
  if (typeof totalMinutes !== "number" || !Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return { hours: "", minutes: "", seconds: "" };
  }
  const totalSeconds = Math.round(totalMinutes * 60);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
  };
}

function pbPartsToMinutes(parts: PbTimeParts): number | null {
  if (![parts.hours, parts.minutes, parts.seconds].some((part) => part !== "")) return null;
  if (![parts.hours, parts.minutes, parts.seconds].every((part) => /^\d{0,2}$/.test(part))) return null;
  const hours = Number(parts.hours || "0");
  const minutes = Number(parts.minutes || "0");
  const seconds = Number(parts.seconds || "0");
  if (minutes >= 60 || seconds >= 60) return null;
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;
  // Existing backend accepts up to 1,500 decimal minutes.
  if (totalSeconds < 1 || totalSeconds > 1500 * 60) return null;
  return totalSeconds / 60;
}

type RunnerProfilePayload = {
  name: string;
  email: string;
  userId: string;
  goal: string;
  distance: string;
  daysPerWeek: number;
  preferredTrainingDays: string[];
  level: string;
  currentVolumeKm: number;
  eventName: string;
  eventDate: string;
  onboardingV2?: OnboardingV2Form;
};

type ManualMetrics = {
  totalSessions: number;
  completedSessions: number;
  plannedDistanceKm: number;
  completedDistanceKm: number;
  completionRate: number;
  avgPaceSecondsPerKm: number | null;
  totalEstimatedSeconds: number;
  longRunKm: number;
  sessionsWithPace: number;
  missingPace: number;
  trainingLoadScore: number;
};


type AiPlanReview = {
  summary: string;
  weekly_recommendation: string;
  risk_level: "low" | "medium" | "high";
  load_adjustment: "maintain" | "reduce" | "increase";
  alerts: string[];
  next_steps: string[];
  coach_note: string;
};



declare global {
  interface Window {
    paypal?: {
      Buttons: (config: {
        style?: Record<string, unknown>;
        createSubscription: (
          data: unknown,
          actions: {
            subscription: {
              create: (input: {
                plan_id: string;
                custom_id?: string;
              }) => Promise<string>;
            };
          }
        ) => Promise<string>;
        onApprove?: (data: { subscriptionID?: string }) => void | Promise<void>;
        onError?: (error: unknown) => void;
      }) => {
        render: (selector: string | HTMLElement) => Promise<void>;
      };
    };
  }
}

function loadPayPalSdk(clientId: string) {
  return new Promise<void>((resolve, reject) => {
    if (window.paypal) {
      resolve();
      return;
    }

    const existing = document.querySelector('script[data-paypal-sdk="true"]');
    if (existing) existing.remove();

    const script = document.createElement("script");
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      clientId
    )}&vault=true&intent=subscription&currency=MXN`;
    script.async = true;
    script.dataset.paypalSdk = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("No fue posible cargar PayPal"));
    document.body.appendChild(script);
  });
}

function formatPace(seconds?: number | null) {
  if (!seconds || seconds <= 0) return "--";
  const min = Math.floor(seconds / 60);
  const sec = Math.round(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${min}:${sec}/km`;
}

function formatTime(seconds?: number | null) {
  if (!seconds || seconds <= 0) return "--";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  if (hours <= 0) return `${minutes} min`;
  return `${hours}h ${minutes}m`;
}

function getPlanLabel(planCode?: string | null) {
  if (planCode === "starter") return "Starter";
  if (planCode === "performance") return "Performance";
  if (planCode === "pro_coach") return "Pro Coach";
  return "Sin plan";
}

function getStatusLabel(status?: string | null) {
  if (status === "active") return "Activa";
  if (status === "pending_activation") return "Pendiente";
  if (status === "cancelled") return "Cancelada";
  if (status === "suspended") return "Suspendida";
  if (status === "expired") return "Expirada";
  return status || "Sin estado";
}

function getAllowedDistances(planCode?: string | null) {
  if (planCode === "starter") return ["5K", "10K", "15K"];
  if (planCode === "performance" || planCode === "pro_coach") {
    return ["5K", "10K", "15K", "21K", "42K"];
  }
  return ["5K", "10K", "15K"];
}

function normalizeDistance(value?: string | number | null) {
  if (value === null || value === undefined) return null;

  const clean = String(value)
  .trim()
  .toUpperCase()
  .replace(/\s+/g, "");

  if (clean === "5" || clean === "5K" || clean === "5KM") return "5K";
  if (clean === "10" || clean === "10K" || clean === "10KM") return "10K";
  if (clean === "15" || clean === "15K" || clean === "15KM") return "15K";
  if (clean === "21" || clean === "21K" || clean === "21KM") return "21K";
  if (clean === "42" || clean === "42K" || clean === "42KM") return "42K";

  return clean;
}

function hasAnyMetric(metrics: MetricsResponse | null) {
  return Boolean(
    metrics?.days7?.activityCount ||
      metrics?.days28?.activityCount ||
      metrics?.days56?.activityCount
  );
}


function getProgressKey(weekNumber: number, sessionIndex: number) {
  return `week-${weekNumber}-session-${sessionIndex}`;
}

function paceInputToSeconds(value?: string | null) {
  if (!value) return null;

  const clean = String(value).trim();

  if (!clean) return null;

  const parts = clean.split(":");

  if (parts.length === 2) {
    const minutes = Number(parts[0]);
    const seconds = Number(parts[1]);

    if (!Number.isNaN(minutes) && !Number.isNaN(seconds)) {
      return Math.round(minutes * 60 + seconds);
    }
  }

  const asNumber = Number(clean.replace(",", "."));

  if (!Number.isNaN(asNumber) && asNumber > 0) {
    return Math.round(asNumber * 60);
  }

  return null;
}

function secondsToPaceInput(seconds?: number | null) {
  if (!seconds || seconds <= 0) return "";
  const minutes = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${secs}`;
}



// TRAINING_WEEK_CALENDAR_ROBUST_V4
const TRAINING_CALENDAR_DAY_INDEX: Record<string, number> = {
  lunes: 0,
  martes: 1,
  miercoles: 2,
  jueves: 3,
  viernes: 4,
  sabado: 5,
  domingo: 6,
};

function normalizeTrainingCalendarDay(value?: string | null) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function getMonterreyCalendarParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Monterrey",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const values: Record<string, string> = {};

  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function trainingCalendarPartsToDate(parts: {
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  second?: number;
}) {
  return new Date(
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour || 0,
      parts.minute || 0,
      parts.second || 0
    )
  );
}

function getTrainingMonday(date: Date) {
  const result = new Date(date);
  const weekDay = result.getUTCDay();
  const daysFromMonday = weekDay === 0 ? 6 : weekDay - 1;

  result.setUTCDate(result.getUTCDate() - daysFromMonday);
  result.setUTCHours(0, 0, 0, 0);

  return result;
}

function getOfficialTrainingMonday(now = new Date()) {
  const parts = getMonterreyCalendarParts(now);
  const localDate = trainingCalendarPartsToDate(parts);

  // El domingo a las 22:00 se libera la semana del lunes siguiente.
  if (localDate.getUTCDay() === 0 && parts.hour >= 22) {
    localDate.setUTCDate(localDate.getUTCDate() + 1);
  }

  return getTrainingMonday(localDate);
}

function getTrainingPlanStartMonday(plan: TrainingPlan | null) {
  const rawDate = plan?.start_date || plan?.created_at;

  if (!rawDate) {
    return getOfficialTrainingMonday();
  }

  // Trata YYYY-MM-DD como fecha de calendario, sin desfase horario.
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const [year, month, day] = rawDate.split("-").map(Number);

    return getTrainingMonday(
      new Date(Date.UTC(year, month - 1, day))
    );
  }

  const parsedDate = new Date(rawDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return getOfficialTrainingMonday();
  }

  const parts = getMonterreyCalendarParts(parsedDate);
  const localDate = trainingCalendarPartsToDate(parts);

  if (
    !plan?.start_date &&
    localDate.getUTCDay() === 0 &&
    parts.hour >= 22
  ) {
    localDate.setUTCDate(localDate.getUTCDate() + 1);
  }

  return getTrainingMonday(localDate);
}

function getTrainingWeekStartDate(
  plan: TrainingPlan | null,
  weekNumber: number
) {
  const result = getTrainingPlanStartMonday(plan);

  result.setUTCDate(
    result.getUTCDate() +
      Math.max(0, Number(weekNumber || 1) - 1) * 7
  );

  return result;
}

function formatTrainingCalendarDate(
  date: Date,
  includeWeekday = false
) {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: "UTC",
    ...(includeWeekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "short",
  })
    .format(date)
    .replace(/\./g, "");
}

function getTrainingWeekDateRange(
  plan: TrainingPlan | null,
  weekNumber: number
) {
  const start = getTrainingWeekStartDate(plan, weekNumber);
  const end = new Date(start);

  end.setUTCDate(end.getUTCDate() + 6);

  return `${formatTrainingCalendarDate(start)} – ${formatTrainingCalendarDate(end)}`;
}

function getTrainingSessionCalendarDate(
  plan: TrainingPlan | null,
  weekNumber: number,
  dayOfWeek?: string | null
) {
  const date = getTrainingWeekStartDate(plan, weekNumber);

  const dayIndex =
    TRAINING_CALENDAR_DAY_INDEX[
      normalizeTrainingCalendarDay(dayOfWeek)
    ] ?? 0;

  date.setUTCDate(date.getUTCDate() + dayIndex);

  return formatTrainingCalendarDate(date, true);
}


const RUNNER_DAY_ORDER = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

function normalizeRunnerTrainingDays(
  value: unknown,
  daysPerWeek: number
) {
  const target = Math.max(
    3,
    Math.min(6, Number(daysPerWeek || 4))
  );

  const defaults: Record<number, string[]> = {
    3: ["Martes", "Jueves", "Domingo"],
    4: ["Martes", "Jueves", "Sábado", "Domingo"],
    5: ["Martes", "Miércoles", "Jueves", "Sábado", "Domingo"],
    6: ["Lunes", "Martes", "Miércoles", "Jueves", "Sábado", "Domingo"],
  };

  const rawDays = Array.isArray(value)
    ? value
    : typeof value === "string"
    ? value.split(",")
    : [];

  const selected = rawDays
    .map((day) => String(day || "").trim())
    .filter((day) => RUNNER_DAY_ORDER.includes(day))
    .filter((day, index, arr) => arr.indexOf(day) === index);

  if (!selected.length) {
    return defaults[target] || defaults[4];
  }

  return RUNNER_DAY_ORDER.filter((day) =>
    selected.includes(day)
  ).slice(0, 6);
}


function getCurrentPlanWeekNumber(plan: TrainingPlan | null, weeks: Week[]) {
  if (!weeks.length) return null;

  const maximumWeek = Math.max(
    ...weeks.map((week) => Number(week.week_number || 1))
  );

  const planStartMonday = getTrainingPlanStartMonday(plan);
  const officialMonday = getOfficialTrainingMonday(new Date());

  const elapsedMilliseconds =
    officialMonday.getTime() - planStartMonday.getTime();

  const calculatedWeek =
    Math.floor(
      elapsedMilliseconds / (7 * 24 * 60 * 60 * 1000)
    ) + 1;

  return Math.min(
    Math.max(calculatedWeek, 1),
    maximumWeek
  );
}

function getWeekByNumber(weeks: Week[], weekNumber: number | null) {
  if (!weeks.length) return null;

  if (!weekNumber) return weeks[0];

  return (
    weeks.find((week) => Number(week.week_number) === Number(weekNumber)) ||
    weeks[0]
  );
}

function getVisiblePlanWeekNumber(
  weeks: Week[],
  activeWeekNumber: number | null,
  _completedSessions: Record<string, ManualSessionEntry>
) {
  if (!weeks.length) return null;

  const firstWeek = Math.min(
    ...weeks.map((week) => Number(week.week_number || 1))
  );

  const maximumWeek = Math.max(
    ...weeks.map((week) => Number(week.week_number || 1))
  );

  const officialWeek = Number(activeWeekNumber || firstWeek);

  // Completar, perder o dejar pendiente una sesión
  // no adelanta ni bloquea el cambio semanal.
  return Math.min(
    Math.max(officialWeek, firstWeek),
    maximumWeek
  );
}

function getSessionDistanceKm(session: Session) {
  return Number(session.distance_target || 0);
}

function parsePaceToSeconds(value?: string | null) {
  if (!value) return null;

  const clean = String(value).trim().replace("/km", "");
  const parts = clean.split(":");

  if (parts.length === 1) {
    const minutes = Number(parts[0]);
    if (!Number.isFinite(minutes) || minutes <= 0) return null;
    return Math.round(minutes * 60);
  }

  const minutes = Number(parts[0]);
  const seconds = Number(parts[1]);

  if (
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    minutes < 0 ||
    seconds < 0 ||
    seconds >= 60
  ) {
    return null;
  }

  return Math.round(minutes * 60 + seconds);
}

function normalizePaceInput(value: string) {
  return value.replace(/[^0-9:]/g, "").slice(0, 5);
}

function calculateManualMetrics(
  sessions: Session[],
  completedSessions: Record<string, ManualSessionEntry>,
  weekNumber: number
): ManualMetrics {
  let completedCount = 0;
  let completedDistanceKm = 0;
  let totalEstimatedSeconds = 0;
  let weightedPaceSeconds = 0;
  let weightedDistanceForPace = 0;
  let longRunKm = 0;
  let sessionsWithPace = 0;

  const plannedDistanceKm = sessions.reduce(
    (sum, session) => sum + getSessionDistanceKm(session),
    0
  );

  sessions.forEach((session, index) => {
    const key = getProgressKey(weekNumber, index);
    const entry = completedSessions[key];
    const distanceKm = getSessionDistanceKm(session);

    if (!entry?.completed) return;

    completedCount += 1;
    completedDistanceKm += distanceKm;
    longRunKm = Math.max(longRunKm, distanceKm);

    const paceSeconds = parsePaceToSeconds(entry.pace);
    if (paceSeconds && distanceKm > 0) {
      sessionsWithPace += 1;
      weightedPaceSeconds += paceSeconds * distanceKm;
      weightedDistanceForPace += distanceKm;
      totalEstimatedSeconds += paceSeconds * distanceKm;
    }
  });

  const avgPaceSecondsPerKm =
    weightedDistanceForPace > 0
      ? Math.round(weightedPaceSeconds / weightedDistanceForPace)
      : null;

  const completionRate = sessions.length
    ? Math.round((completedCount / sessions.length) * 100)
    : 0;

  const trainingLoadScore = Math.round(
    completedDistanceKm * 10 + completedCount * 4 + completionRate * 0.3
  );

  return {
    totalSessions: sessions.length,
    completedSessions: completedCount,
    plannedDistanceKm: Math.round(plannedDistanceKm * 10) / 10,
    completedDistanceKm: Math.round(completedDistanceKm * 10) / 10,
    completionRate,
    avgPaceSecondsPerKm,
    totalEstimatedSeconds: Math.round(totalEstimatedSeconds),
    longRunKm: Math.round(longRunKm * 10) / 10,
    sessionsWithPace,
    missingPace: Math.max(0, completedCount - sessionsWithPace),
    trainingLoadScore,
  };
}

function isStravaReviewEnabled() {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get(STRAVA_REVIEW_QUERY_PARAM) === "1";
}


const TRAINING_DAY_ORDER: Record<string, number> = {
  lunes: 1,
  martes: 2,
  miercoles: 3,
  jueves: 4,
  viernes: 5,
  sabado: 6,
  domingo: 7,
};

function getTrainingDayOrder(day?: string | null) {
  const normalized = String(day || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return TRAINING_DAY_ORDER[normalized] || 99;
}

function getOrderedTrainingSessions(sessions?: Session[] | null) {
  return [...(sessions || [])].sort((a, b) => {
    const dayDiff =
      getTrainingDayOrder(a.day_of_week) - getTrainingDayOrder(b.day_of_week);

    if (dayDiff !== 0) return dayDiff;

    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}


const TRAINING_DAY_OPTIONS = [

  "Lunes",

  "Martes",

  "Miércoles",

  "Jueves",

  "Viernes",

  "Sábado",

  "Domingo",

];

function getAiRiskLabel(value: AiPlanReview["risk_level"]) {
  if (value === "high") return "alto";
  if (value === "medium") return "medio";
  return "bajo";
}

function getOrCreateTrialDeviceId() {
  const existing = localStorage.getItem(TRIAL_DEVICE_ID_KEY);
  if (existing) return existing;

  const next =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  localStorage.setItem(TRIAL_DEVICE_ID_KEY, next);
  return next;
}

function getTrialDaysRemaining(expiresAt?: string | null) {
  if (!expiresAt) return 0;
  const remaining = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(remaining / (24 * 60 * 60 * 1000)));
}

function getAiAdjustmentLabel(value: AiPlanReview["load_adjustment"]) {
  if (value === "reduce") return "reducir carga";
  if (value === "increase") return "subir con cuidado";
  return "mantener";
}


function getFeasibilityStatusLabel(
  status: FeasibilityStatus
) {
  if (status === "feasible") return "Factible";
  if (status === "challenging") return "Exigente";
  if (status === "not_recommended") return "No recomendado";
  return "Datos insuficientes";
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabMode>(() => getMaster50AuthTab() ?? "login");
  const [authLoading, setAuthLoading] = useState(true);
  const [authToken, setAuthToken] = useState("");
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [trial, setTrial] = useState<TrialStatus | null>(null);
  const [strava, setStrava] = useState<StravaStatus>({
    connected: false,
    status: "not_connected",
  });

  const [loginForm, setLoginForm] = useState({
    email: "",
    password: "",
  });

  const [registerForm, setRegisterForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [onboardingStep, setOnboardingStep] = useState(1);
  const [pbTimeParts, setPbTimeParts] = useState<PbTimeParts>({
    hours: "", minutes: "", seconds: "",
  });
  const [onboardingContext, setOnboardingContext] = useState<OnboardingV2Form>({
    weeklyMileageKm: [null, null, null, null],
    recentLongRunKm: null,
    lastLongRunDate: "",
    preferredLongRunDay: "Domingo",
    maxSessionMinutes: null,
    strengthDaysPerWeek: 0,
    strengthEquipment: "Ninguno",
    returningAfterBreak: false,
    discomfortStatus: "no_response",
    recentPbDistance: "",
    recentPbMinutes: null,
    trainingNotes: "",
  });
  const [form, setForm] = useState({
    name: "",
    email: "",
    goal: "Completar una carrera",
    distance: "10K",
    daysPerWeek: 4,
    preferredTrainingDays: ["Lunes", "Martes", "Jueves", "Domingo"],
    level: "Principiante",
    currentVolumeKm: 10,
    eventName: "",
    eventDate: "",
  });

  // ONBOARDING_V2_CONTEXT_LOAD — restores own optional details after authentication.
  useEffect(() => {
    if (authToken) void fetchOnboardingContextSilently();
  }, [authToken]);

  // RECOVER_FITNESS_UX_RESET_V1
  useEffect(() => {
    if (
      form.goal === "Recuperar condición" &&
      (form.distance || form.eventDate)
    ) {
      setForm((previous) => ({
        ...previous,
        distance: "",
        eventDate: "",
      }));
    }
  }, [form.goal]);

  

  // PREFERRED_TRAINING_DAYS_SYNC_FINAL

  useEffect(() => {

    setForm((previous) => {

      const targetCount = Math.max(3, Math.min(6, Number(previous.daysPerWeek || 4)));

      const currentDays = Array.isArray(previous.preferredTrainingDays)

        ? previous.preferredTrainingDays.filter((day) => TRAINING_DAY_OPTIONS.includes(day))

        : [];

      let nextDays = currentDays.slice(0, targetCount);

      for (const day of TRAINING_DAY_OPTIONS) {

        if (nextDays.length >= targetCount) break;

        if (!nextDays.includes(day)) nextDays.push(day);

      }

      if (

        nextDays.length === currentDays.length &&

        nextDays.every((day, index) => day === currentDays[index])

      ) {

        return previous;

      }

      return {

        ...previous,

        preferredTrainingDays: nextDays,

      };

    });

  }, [form.daysPerWeek]);


  const [runnerProfileDraftTouched, setRunnerProfileDraftTouched] = useState(false);

  const [trainingPlan, setTrainingPlan] = useState<TrainingPlan | null>(null);
  const [weeks, setWeeks] = useState<Week[]>([]);
  const [trainingCalendarClock, setTrainingCalendarClock] = useState(() => Date.now());
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [completedSessions, setCompletedSessions] = useState<Record<string, ManualSessionEntry>>({});
  const [weeklyCheckin, setWeeklyCheckin] = useState({
    feeling: "normal",
    completion: "all",
    fatigue: 2,
    soreness: "none",
    sleep: 4,
    notes: "",
  });
  // TRAININGAPP_CHECKIN_FEEDBACK_V1
  const [checkinFeedback, setCheckinFeedback] = useState("");

  // TRAININGAPP_ADAPTIVE_COACH_UI_V1
  const [adaptiveAdjustment, setAdaptiveAdjustment] =
    useState<AdaptiveAdjustment | null>(null);

  const [aiReview, setAiReview] = useState<AiPlanReview | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [result, setResult] = useState("");
  const [feasibilityPreview, setFeasibilityPreview] =
    useState<FeasibilityAssessment | null>(null);
  const [pendingGoalPayload, setPendingGoalPayload] =
    useState<RunnerProfilePayload | null>(null);
  const [feasibilityLoading, setFeasibilityLoading] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [stravaLoading, setStravaLoading] = useState(false);
  const [paypalReady, setPaypalReady] = useState(false);
  const [paypalLoading, setPaypalLoading] = useState(false);
  const [paypalError, setPaypalError] = useState("");

  const starterRef = useRef<HTMLDivElement | null>(null);
  const performanceRef = useRef<HTMLDivElement | null>(null);
  const proRef = useRef<HTMLDivElement | null>(null);
  const authSectionRef = useRef<HTMLDivElement | null>(null);

  const planCode =
    entitlements?.source_plan_code || membership?.plan_code || null;
  const hasActiveMembership = Boolean(entitlements?.has_active_membership);
  const hasPaidMembership = membership?.status === "active";
  const trialExpired = !hasPaidMembership && trial?.status === "expired";
  const trialActive = !hasPaidMembership && trial?.status === "active";
  const trialDaysRemaining = getTrialDaysRemaining(trial?.expires_at);
  const canConnectStrava = Boolean(entitlements?.can_connect_strava);
  const stravaReviewMode = isStravaReviewEnabled();
  const showStravaIntegration = STRAVA_PUBLIC_VISIBLE || stravaReviewMode;
  const canShowStravaActions = canConnectStrava && showStravaIntegration;
  const isProCoach = planCode === "pro_coach";
  const allowedDistances = getAllowedDistances(planCode);

  // TRAINING_WEEK_CLOCK_ROBUST_V4
  useEffect(() => {
    const refreshTrainingCalendar = () => {
      setTrainingCalendarClock(Date.now());
    };

    const interval = window.setInterval(
      refreshTrainingCalendar,
      60_000
    );

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshTrainingCalendar();
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener(
      "focus",
      refreshTrainingCalendar
    );

    return () => {
      window.clearInterval(interval);

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener(
        "focus",
        refreshTrainingCalendar
      );
    };
  }, []);

  // TRAININGAPP_LOAD_ADAPTIVE_ADJUSTMENT_V1
  useEffect(() => {
    let cancelled = false;

    async function loadAdaptiveAdjustment() {
      if (!authUser || !authToken) {
        if (!cancelled) {
          setAdaptiveAdjustment(null);
        }
        return;
      }

      try {
        const res = await fetch(
          `${API_URL}/api/adaptive/me`,
          {
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
          }
        );

        if (!res.ok) {
          if (!cancelled) {
            setAdaptiveAdjustment(null);
          }
          return;
        }

        const data = await res.json();

        if (!cancelled) {
          setAdaptiveAdjustment(
            data?.adjustment || null
          );
        }
      } catch {
        if (!cancelled) {
          setAdaptiveAdjustment(null);
        }
      }
    }

    loadAdaptiveAdjustment();

    return () => {
      cancelled = true;
    };
  }, [authUser, authToken]);

  const activeWeekNumber = useMemo(
    () => getCurrentPlanWeekNumber(trainingPlan, weeks),
    [trainingPlan, weeks, trainingCalendarClock]
  );

  const visibleWeekNumber = useMemo(
    () => getVisiblePlanWeekNumber(weeks, activeWeekNumber, completedSessions),
    [weeks, activeWeekNumber, completedSessions]
  );

  const currentWeek = useMemo(
    () => getWeekByNumber(weeks, visibleWeekNumber),
    [weeks, visibleWeekNumber]
  );

  // TRAININGAPP_CURRENT_ADAPTIVE_ADJUSTMENT_V1
  const currentAdaptiveAdjustment =
    adaptiveAdjustment &&
    currentWeek &&
    Number(adaptiveAdjustment.target_week_number) ===
      Number(currentWeek.week_number)
      ? adaptiveAdjustment
      : null;

  const currentSessions = getOrderedTrainingSessions(currentWeek?.sessions || []);
  const highlightedSession =
    currentSessions.find((_, index) => {
      const key = getProgressKey(currentWeek?.week_number || 1, index);
      return !completedSessions[key]?.completed;
    }) ||
    currentSessions[0] ||
    null;
  const mainMetric = metrics?.days28 || metrics?.days7 || null;
  const completedThisWeek = currentSessions.filter((_, index) =>
    completedSessions[getProgressKey(currentWeek?.week_number || 1, index)]?.completed
  ).length;

  // TRAININGAPP_COACH_EXPERIENCE_V1
  const coachWeekSummary = useMemo(() => {
    if (!currentWeek) return null;

    const sessions = getOrderedTrainingSessions(
      currentWeek.sessions || []
    );

    const totalSessions = sessions.length;

    const completed = sessions.filter((_, index) => {
      const key = getProgressKey(
        currentWeek.week_number,
        index
      );

      return Boolean(
        completedSessions[key]?.completed
      );
    }).length;

    const missed = sessions.filter((_, index) => {
      const key = getProgressKey(
        currentWeek.week_number,
        index
      );

      return Boolean(
        completedSessions[key]?.missed
      );
    }).length;

    const consistency =
      totalSessions > 0
        ? Math.round(
            (completed / totalSessions) * 100
          )
        : 0;

    const focus =
      String(
        currentWeek.focus_label || ""
      ).toLowerCase();

    let weeklyObjective =
      "Mantener continuidad y completar la carga planificada con buena recuperación.";

    if (focus.includes("base")) {
      weeklyObjective =
        "Construir resistencia aeróbica y consolidar una rutina constante sin acumular fatiga innecesaria.";
    } else if (
      focus.includes("construcción") ||
      focus.includes("construccion")
    ) {
      weeklyObjective =
        "Aumentar progresivamente la capacidad de entrenamiento manteniendo control sobre la fatiga.";
    } else if (
      focus.includes("específica") ||
      focus.includes("especifica")
    ) {
      weeklyObjective =
        "Acercar el entrenamiento a las exigencias de tu objetivo y consolidar el ritmo específico de carrera.";
    } else if (
      focus.includes("descarga")
    ) {
      weeklyObjective =
        "Reducir temporalmente la carga para absorber el entrenamiento acumulado y llegar fresco al siguiente bloque.";
    } else if (
      focus.includes("carrera") ||
      focus.includes("ajuste final")
    ) {
      weeklyObjective =
        "Llegar fresco al objetivo, manteniendo activación sin generar fatiga adicional.";
    } else if (
      focus.includes("continuidad")
    ) {
      weeklyObjective =
        "Mantener continuidad mientras estabilizamos la carga antes del siguiente bloque de progresión.";
    }

    let statusLabel = "EN CURSO";
    let statusTone = "cyan";
    let statusDescription =
      "Tu semana está activa y el plan sigue su progresión.";

    if (missed > 0) {
      statusLabel = "REVISAR CARGA";
      statusTone = "warning";
      statusDescription =
        `${missed} sesión${missed === 1 ? "" : "es"} marcada${missed === 1 ? "" : "s"} como no realizada.`;
    } else if (
      totalSessions > 0 &&
      completed === totalSessions
    ) {
      statusLabel = "SEMANA COMPLETADA";
      statusTone = "success";
      statusDescription =
        "Completaste todas las sesiones programadas para esta semana.";
    } else if (completed > 0) {
      statusLabel = "VAS CONFORME AL PLAN";
      statusTone = "success";
      statusDescription =
        "Ya comenzaste la carga semanal y no hay sesiones marcadas como perdidas.";
    }

    const currentDistance =
      Number(
        currentWeek.total_target_distance || 0
      );

    const previousWeek = weeks.find(
      (week) =>
        Number(week.week_number) ===
        Number(currentWeek.week_number) - 1
    );

    const previousDistance =
      Number(
        previousWeek?.total_target_distance || 0
      );

    let loadLabel = "Planificada";

    if (
      previousDistance > 0 &&
      currentDistance > 0
    ) {
      const ratio =
        currentDistance /
        previousDistance;

      if (ratio < 0.92) {
        loadLabel = "Descarga";
      } else if (ratio > 1.08) {
        loadLabel = "Progresiva";
      } else {
        loadLabel = "Estable";
      }
    }

    const planText =
      String(
        trainingPlan?.plan_summary || ""
      );

    const distanceMatch =
      planText.match(
        /\b(5K|10K|15K|21K|42K)\b/i
      );

    const goalParts =
      planText.split(" - ");

    const goalLabel =
      goalParts.length >= 2
        ? goalParts[1]
        : "Objetivo activo";

    const priority = [
      "interval",
      "intervals",
      "tempo",
      "threshold",
      "race_pace",
      "long_run",
    ];

    let keySession =
      sessions.find((session) =>
        priority.some((type) =>
          String(
            session.session_type || ""
          )
            .toLowerCase()
            .includes(type)
        )
      );

    if (!keySession && sessions.length > 0) {
      keySession = [...sessions].sort(
        (a, b) =>
          Number(b.distance_target || 0) -
          Number(a.distance_target || 0)
      )[0];
    }

    return {
      consistency,
      completed,
      totalSessions,
      missed,
      weeklyObjective,
      statusLabel,
      statusTone,
      statusDescription,
      loadLabel,
      volumeKm: currentDistance,
      distanceLabel:
        distanceMatch?.[1]?.toUpperCase() ||
        "—",
      goalLabel,
      keySession,
    };
  }, [
    currentWeek,
    completedSessions,
    weeks,
    trainingPlan?.plan_summary,
  ]);

  const manualMetrics = useMemo(
    () =>
      calculateManualMetrics(
        currentSessions,
        completedSessions,
        currentWeek?.week_number || 1
      ),
    [currentSessions, completedSessions, currentWeek?.week_number]
  );

  useEffect(() => {
    setAiReview(null);
    setAiError("");
  }, [currentWeek?.week_number]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stravaStatus = params.get("strava");

    if (stravaStatus) {
      if (stravaStatus === "connected") {
        setResult(
          "Strava conectado correctamente. Ya puedes sincronizar tus actividades."
        );
        setActiveTab("metrics");
      } else {
        setResult(`Resultado de Strava: ${stravaStatus}`);
      }

      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(AUTH_TOKEN_KEY) || "";
    if (stored) {
      setAuthToken(stored);
    } else {
      setAuthLoading(false);
      setActiveTab(getMaster50AuthTab() ?? "login");
    }
  }, []);

  // TRAININGAPP_PROGRESS_PLAN_ISOLATION_FRONT_V1
  // El progreso solo se carga cuando conocemos el plan actual.
  // Esto evita que una semana nueva herede estados/ritmos de planes anteriores.
  useEffect(() => {
    if (!authUser?.id || !authToken || !trainingPlan?.id) return;
    fetchSessionProgressSilently(trainingPlan.id);
  }, [authUser?.id, authToken, trainingPlan?.id]);

  useEffect(() => {
    async function boot() {
      if (!authToken) return;

      try {
        setAuthLoading(true);
        await refreshMe(authToken);
        setActiveTab((previous) => {
          if (previous !== "login" && previous !== "register") return previous;
          return getMaster50AuthTab() ? "master50" : "home";
        });
      } catch {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        setAuthToken("");
        setAuthUser(null);
        setMembership(null);
        setEntitlements(null);
        setStrava({ connected: false, status: "not_connected" });
        setActiveTab(getMaster50AuthTab() ?? "login");
      } finally {
        setAuthLoading(false);
      }
    }

    boot();
  }, [authToken]);

  useEffect(() => {
    if (!authUser || !authToken) return;
    fetchPlanSilently();
    fetchMetricsSilently();
  }, [authUser?.id, authToken]);

  useEffect(() => {
    setForm((prev) => {
      const normalized = normalizeDistance(prev.distance) || prev.distance;

      if (allowedDistances.includes(normalized)) {
        return {
          ...prev,
          distance: normalized,
        };
      }

      return {
        ...prev,
        distance: allowedDistances[0] || "5K",
      };
    });
  }, [planCode, allowedDistances.join(",")]);

  useEffect(() => {
    async function initPayPal() {
      if (activeTab !== "membership") return;
      if (paypalReady) return;

      try {
        setPaypalLoading(true);
        setPaypalError("");
        const res = await fetch(`${API_URL}/api/paypal/config`);
        const data = await res.json();

        if (!res.ok || !data.clientId) {
          throw new Error("No fue posible cargar configuración de PayPal");
        }

        await loadPayPalSdk(data.clientId);
        setPaypalReady(true);
      } catch (error) {
        setPaypalError(
          error instanceof Error ? error.message : "Error al cargar PayPal"
        );
      } finally {
        setPaypalLoading(false);
      }
    }

    initPayPal();
  }, [activeTab, paypalReady]);

  useEffect(() => {
    if (activeTab !== "membership" || !paypalReady || !window.paypal || !authUser) {
      return;
    }

    renderPayPalButton(starterRef, PAYPAL_STARTER_PLAN_ID, "Starter");
    renderPayPalButton(performanceRef, PAYPAL_PERFORMANCE_PLAN_ID, "Performance");
    renderPayPalButton(proRef, PAYPAL_PRO_PLAN_ID, "Pro Coach");
  }, [activeTab, paypalReady, authUser?.id]);

  useEffect(() => {
    if (
      authUser &&
      trialExpired &&
      activeTab !== "membership" &&
      activeTab !== "profile" &&
      activeTab !== "master50"
    ) {
      setActiveTab("membership");
      setResult("Tu prueba gratuita terminó. Suscríbete a Performance para continuar.");
    }
  }, [authUser?.id, trialExpired, activeTab]);

  function goToAthleteTab(tab: AthleteTab) {
    if (tab === "master50") {
      replacePortalPath(MASTER50_ONBOARDING_PATH);
    } else if (getMaster50AuthTab()) {
      replacePortalPath("/");
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function goToOnboardingStep(step: number) {
    setOnboardingStep(step);
    window.requestAnimationFrame(() => {
      document.getElementById("onboarding-steps")?.scrollIntoView({ block: "start" });
    });
  }

  function goToAuthTab(tab: "login" | "register") {
    if (getMaster50AuthTab()) {
      replacePortalPath(tab === "register" ? MASTER50_REGISTER_PATH : MASTER50_ONBOARDING_PATH);
    }
    setActiveTab(tab);

    window.setTimeout(() => {
      authSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  }

  async function refreshMe(token: string) {
    const res = await fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error || "No fue posible consultar la sesión");
    }

    setAuthUser(data.user || null);
    setMembership(data.membership || null);
    setEntitlements(data.entitlements || null);
    setTrial(data.trial || null);
    setStrava(
      data.strava || {
        connected: false,
        status: "not_connected",
      }
    );

    setForm((prev) => ({
      ...prev,
      name: data.user?.name || prev.name,
      email: data.user?.email || prev.email,
    }));
  }

  async function fetchSessionProgressSilently(
    requestedTrainingPlanId?: string | null
  ) {
    if (!authToken) return;

    const effectiveTrainingPlanId =
      requestedTrainingPlanId || trainingPlan?.id || null;

    if (!effectiveTrainingPlanId) {
      setCompletedSessions({});
      return;
    }

    try {
      const progressUrl =
        `${API_URL}/api/session-progress/me?trainingPlanId=` +
        encodeURIComponent(effectiveTrainingPlanId);

      const res = await fetch(progressUrl, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const data = await res.json();

      if (!res.ok) return;

      const rows = data.progress || [];
      const next: Record<string, ManualSessionEntry> = {};

      rows.forEach((row: any) => {
        if (
          row.training_plan_id &&
          String(row.training_plan_id) !== String(effectiveTrainingPlanId)
        ) {
          return;
        }

        const key = getProgressKey(
          Number(row.week_number),
          Number(row.session_index)
        );

        next[key] = {
          completed: Boolean(row.is_completed),
          completedAt: row.completed_at || undefined,
          pace: secondsToPaceInput(row.actual_pace_seconds_per_km),
          missed:
            !Boolean(row.is_completed) &&
            (row.source === "manual_missed" ||
              String(row.notes || "").includes("Entrenamiento no realizado")),
          missedAt:
            !Boolean(row.is_completed) &&
            (row.source === "manual_missed" ||
              String(row.notes || "").includes("Entrenamiento no realizado"))
              ? row.updated_at || row.completed_at || undefined
              : undefined,
        };
      });

      setCompletedSessions(next);
    } catch {
      // Sin bloquear UI
    }
  }

async function fetchPlanSilently() {
    if (!authUser?.id) return;

    try {
      const res = await fetch(`${API_URL}/api/plan/${authUser.id}`);
      const data = await res.json();

      if (res.ok) {
        setTrainingPlan(data.plan || null);
        setWeeks(data.weeks || []);
        await fetchSessionProgressSilently(data.plan?.id || null);
        if (onboardingStep === 1) await fetchOnboardingContextSilently();

        const savedDistance =
          normalizeDistance(data.runnerGoal?.target_distance) ||
          normalizeDistance(data.plan?.target_distance) ||
          normalizeDistance(data.plan?.distance) ||
          normalizeDistance(data.plan?.goal_distance);

        if (data.runnerProfile || data.runnerGoal || savedDistance) {
          setForm((prev) => ({
            ...prev,
            goal:
              data.runnerGoal?.goal_type ||
              data.runnerProfile?.preferred_goal_type ||
              prev.goal,
            distance: runnerProfileDraftTouched
              ? prev.distance
              : savedDistance || prev.distance,
            daysPerWeek: Number(
              data.runnerProfile?.weekly_days_available || prev.daysPerWeek
            ),
            preferredTrainingDays: normalizeRunnerTrainingDays(
              data.runnerProfile?.preferred_training_days ??
                prev.preferredTrainingDays,
              Number(
                data.runnerProfile?.weekly_days_available ||
                  prev.daysPerWeek
              )
            ),
            level: data.runnerProfile?.experience_level || prev.level,
            currentVolumeKm: Number(
              data.runnerProfile?.current_weekly_volume ?? prev.currentVolumeKm
            ),
            eventName: data.runnerGoal?.target_event_name || prev.eventName,
            eventDate: data.runnerGoal?.target_event_date || prev.eventDate,
          }));
        }
      }
    } catch {
      // Sin bloquear UI
    }
  }

  // ONBOARDING_V2_LOAD — optional legacy users have no context row.
  async function fetchOnboardingContextSilently() {
    if (!authToken) return;
    try {
      const response = await fetch(`${API_URL}/api/onboarding/context`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      if (response.ok && data.context) {
        setOnboardingContext((previous) => ({ ...previous, ...data.context }));
        // Display previously saved decimal minutes as HH:MM:SS without losing seconds.
        setPbTimeParts(pbMinutesToParts(data.context.recentPbMinutes ?? null));
      }
    } catch {
      // Remain compatible with users who have not yet filled out V2.
    }
  }

  async function fetchMetricsSilently() {
    if (!authToken) return;

    try {
      const res = await fetch(`${API_URL}/api/metrics/me`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const data = await res.json();

      if (res.ok) {
        setMetrics(data.metrics || null);
      }
    } catch {
      // Sin bloquear UI
    }
  }

  async function renderPayPalButton(
    ref: RefObject<HTMLDivElement | null>,
    paypalPlanId: string,
    label: string
  ) {
    if (!ref.current || !authUser || !window.paypal) return;

    ref.current.innerHTML = "";

    await window.paypal
      .Buttons({
        style: {
          shape: "pill",
          color: "gold",
          layout: "vertical",
          label: "subscribe",
        },
        createSubscription: (_data, actions) => {
          return actions.subscription.create({
            plan_id: paypalPlanId,
            custom_id: authUser.id,
          });
        },
        onApprove: async (data) => {
          try {
            const subscriptionId = data.subscriptionID || "";
            if (!subscriptionId) {
              throw new Error("PayPal no devolvió subscriptionID");
            }

            const res = await fetch(`${API_URL}/api/paypal/link-subscription`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                userId: authUser.id,
                subscriptionId,
              }),
            });

            const linkData = await res.json();

            if (!res.ok) {
              throw new Error(
                linkData?.error || "No fue posible enlazar la suscripción"
              );
            }

            if (authToken) {
              await refreshMe(authToken);
              await fetchPlanSilently();
              await fetchMetricsSilently();
            }

            setResult(`Membresía ${label} activada correctamente.`);
            goToAthleteTab("home");
          } catch (error) {
            setResult(
              error instanceof Error
                ? error.message
                : "Error al activar suscripción"
            );
          }
        },
        onError: () => {
          setResult(`Ocurrió un error al iniciar ${label}.`);
        },
      })
      .render(ref.current);
  }

  async function finishLogin(token: string, trial?: SignupTrial | null) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    setAuthToken(token);
    await refreshMe(token);
    if (getMaster50AuthTab()) {
      goToAthleteTab("master50");
      setResult("");
    } else if (trial?.status === "active") {
      goToAthleteTab("onboarding");
      setResult(`Prueba Performance activa por ${trial.duration_days || 14} días. Completa tu perfil para generar tu plan.`);
    } else if (trial) {
      goToAthleteTab("membership");
      setResult("Cuenta creada. La promoción de prueba no está disponible para este dispositivo o ya agotó sus cupos.");
    } else {
      goToAthleteTab("home");
      setResult("Sesión iniciada correctamente.");
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    setResult("");

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(loginForm),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible iniciar sesión");
      }

      await finishLogin(data.token);
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Error inesperado");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setRegisterLoading(true);
    setResult("");

    try {
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...registerForm,
          ...(getMaster50AuthTab()
            ? { registrationSource: "master50" }
            : { deviceId: getOrCreateTrialDeviceId() }),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible crear la cuenta");
      }

      await finishLogin(data.token, data.trial);
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Error inesperado");
    } finally {
      setRegisterLoading(false);
    }
  }

  async function handleLogout() {
    try {
      if (authToken) {
        await fetch(`${API_URL}/api/auth/logout`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
      }
    } catch {
      // Sin bloquear logout
    } finally {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setAuthToken("");
      setAuthUser(null);
      setMembership(null);
      setEntitlements(null);
      setTrial(null);
      setStrava({ connected: false, status: "not_connected" });
      setWeeks([]);
      setMetrics(null);
      if (getMaster50AuthTab()) replacePortalPath(MASTER50_ONBOARDING_PATH);
      setActiveTab("login");
      window.scrollTo({ top: 0, behavior: "instant" });
      setResult("Sesión cerrada.");
    }
  }

  async function saveRunnerProfileAndGoal(
    payload: RunnerProfilePayload,
    feasibilityConfirmed = false
  ) {
    const res = await fetch(
      `${API_URL}/api/onboarding`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ...payload,
          feasibilityConfirmed,
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      if (
        res.status === 409 &&
        data?.assessment
      ) {
        setFeasibilityPreview(
          data.assessment as FeasibilityAssessment
        );
        setPendingGoalPayload(payload);
        return false;
      }

      throw new Error(
        data?.error ||
          "No fue posible guardar el perfil"
      );
    }

    /*
     * Si ya tiene un plan:
     * actualizar EL MISMO PLAN desde
     * la semana actual.
     */
    if (
      hasActiveMembership &&
      trainingPlan?.id
    ) {
      const refreshRes = await fetch(
        `${API_URL}/api/plan/refresh-profile`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        }
      );

      const refreshData =
        await refreshRes.json();

      if (!refreshRes.ok) {
        throw new Error(
          refreshData?.error ||
            "El perfil se guardó, pero no fue posible actualizar el plan."
        );
      }

      await fetchPlanSilently();

      goToAthleteTab("plan");

      setResult(
        `Objetivo actualizado. Tu plan continúa en la semana ${
          refreshData.currentWeekNumber || ""
        } y las semanas anteriores se conservaron.`
      );

      return true;
    }

    if (hasActiveMembership) {
      setResult(
        "Perfil guardado. Ahora puedes generar tu primer plan."
      );
      return true;
    }

    goToAthleteTab("membership");

    setResult(
      "Perfil guardado. Activa una membresía para generar tu plan."
    );

    return true;
  }

  async function requestGoalFeasibility(
    payload: RunnerProfilePayload
  ) {
    const previewRes = await fetch(
      `${API_URL}/api/plan/feasibility-preview`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      }
    );

    const previewData =
      await previewRes.json();

    if (!previewRes.ok) {
      throw new Error(
        previewData?.error ||
          "No fue posible evaluar la factibilidad del objetivo."
      );
    }

    return previewData as {
      required: boolean;
      blocked: boolean;
      requiresConfirmation: boolean;
      assessment: FeasibilityAssessment | null;
    };
  }

  async function handleOnboarding(e: FormEvent) {
    e.preventDefault();

    if (!authUser || !authToken) return;
    if (onboardingStep !== 3) {
      goToOnboardingStep(Math.min(3, onboardingStep + 1));
      return;
    }
    if (onboardingContext.preferredLongRunDay &&
        !form.preferredTrainingDays.includes(onboardingContext.preferredLongRunDay)) {
      setResult("Selecciona el día de tirada larga entre tus días de entrenamiento.");
      goToOnboardingStep(1);
      return;
    }
    const pbHasInput = Object.values(pbTimeParts).some((part) => part !== "");
    if (pbHasInput && pbPartsToMinutes(pbTimeParts) === null) {
      setResult("Comprueba tu marca: horas de 0 a 25, minutos y segundos de 0 a 59.");
      goToOnboardingStep(2);
      return;
    }
    if (pbHasInput && !onboardingContext.recentPbDistance) {
      setResult("Selecciona la distancia de tu marca personal o deja el tiempo vacío.");
      goToOnboardingStep(2);
      return;
    }
    setLoading(true);
    setFeasibilityLoading(false);
    setResult("");

    try {
      const preferredTrainingDays =
        normalizeRunnerTrainingDays(
          form.preferredTrainingDays,
          form.daysPerWeek
        );

      const payload: RunnerProfilePayload = {
        ...form,
        daysPerWeek:
          preferredTrainingDays.length,
        preferredTrainingDays,
        name: authUser.name,
        email: authUser.email,
        userId: authUser.id,
        onboardingV2: onboardingContext,
      };

      /*
       * Factibilidad sólo cuando ya existe un plan
       * y hay una fecha de carrera que evaluar.
       * El endpoint es de solo lectura.
       */
      if (
        hasActiveMembership &&
        trainingPlan?.id &&
        form.goal !== "Recuperar condición" &&
        Boolean(form.eventDate)
      ) {
        setFeasibilityLoading(true);

        const preview =
          await requestGoalFeasibility(
            payload
          );

        setFeasibilityLoading(false);

        if (
          preview.required &&
          preview.assessment
        ) {
          setFeasibilityPreview(
            preview.assessment
          );
          setPendingGoalPayload(
            payload
          );
          return;
        }
      }

      await saveRunnerProfileAndGoal(
        payload,
        false
      );
    } catch (error) {
      setResult(
        error instanceof Error
          ? error.message
          : "Error inesperado"
      );
    } finally {
      setLoading(false);
      setFeasibilityLoading(false);
    }
  }

  async function confirmFeasibilityGoal() {
    if (
      !pendingGoalPayload ||
      !authToken
    ) {
      return;
    }

    setLoading(true);
    setResult("");

    try {
      const saved =
        await saveRunnerProfileAndGoal(
          pendingGoalPayload,
          true
        );

      if (saved) {
        setFeasibilityPreview(null);
        setPendingGoalPayload(null);
      }
    } catch (error) {
      setResult(
        error instanceof Error
          ? error.message
          : "No fue posible guardar el objetivo"
      );
    } finally {
      setLoading(false);
    }
  }

  async function generatePlan() {
    if (!authUser) return;

    if (

      !Array.isArray(form.preferredTrainingDays) ||

      form.preferredTrainingDays.length !== Number(form.daysPerWeek)

    ) {

      setResult(`Selecciona ${form.daysPerWeek} días de entrenamiento.`);

      return;

    }

    setPlanLoading(true);
    setResult("");

    try {
      const payload = {
        ...form,
        onboardingV2: onboardingContext,
        name: authUser.name,
        email: authUser.email,
        userId: authUser.id,
      };

      const res = await fetch(`${API_URL}/api/plan/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible generar el plan");
      }

      await fetchPlanSilently();
      setRunnerProfileDraftTouched(false);
      setResult("Plan generado correctamente.");
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Error inesperado");
    } finally {
      setPlanLoading(false);
    }
  }

  async function connectStrava() {
    if (!authToken) return;

    setStravaLoading(true);
    setResult("");

    try {
      const res = await fetch(`${API_URL}/api/strava/connect-url`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible conectar Strava");
      }

      window.location.href = data.url;
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Error inesperado");
    } finally {
      setStravaLoading(false);
    }
  }

  async function syncStrava() {
    if (!authToken) return;

    setStravaLoading(true);
    setResult("");

    try {
      const res = await fetch(`${API_URL}/api/strava/sync`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible sincronizar Strava");
      }

      setMetrics(data.metrics || null);
      await refreshMe(authToken);
      await fetchMetricsSilently();

      setResult(
        `Strava sincronizado. Actividades consultadas: ${
          data.fetched || 0
        }. Actividades guardadas/actualizadas: ${data.stored || 0}.`
      );
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Error inesperado");
    } finally {
      setStravaLoading(false);
    }
  }

  async function toggleSessionCompleted(session: Session, weekNumber: number, index: number) {
    if (!authUser?.id || !authToken) return;

    const key = getProgressKey(weekNumber, index);
    const current = completedSessions[key] || { completed: false, pace: "" };
    const nextCompleted = !current.completed;

    const nextEntry: ManualSessionEntry = {
      ...current,
      completed: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : current.completedAt,
      missed: false,
      missedAt: undefined,
    };

    const next = {
      ...completedSessions,
      [key]: nextEntry,
    };

    setCompletedSessions(next);

    try {
      const res = await fetch(`${API_URL}/api/session-progress`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          trainingPlanId: trainingPlan?.id || null,
          trainingWeekId: currentWeek?.id || null,
          trainingSessionId: session.id || null,
          weekNumber,
          sessionIndex: index,
          sessionTitle: session.title,
          isCompleted: nextCompleted,
          actualDistanceKm: session.distance_target || null,
          actualDurationMinutes: session.duration_target || null,
          actualPaceSecondsPerKm: paceInputToSeconds(nextEntry.pace),
          notes: null,
          source: nextCompleted ? "manual_completed" : "manual",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible guardar progreso");
      }

      await fetchSessionProgressSilently();

      const week = weeks.find((item) => Number(item.week_number) === Number(weekNumber));
      const weekSessions = week?.sessions || [];

      const completedCount = weekSessions.filter((_, itemIndex) => {
        const itemKey = getProgressKey(weekNumber, itemIndex);
        return Boolean(next[itemKey]?.completed);
      }).length;

      if (
        nextCompleted &&
        weekSessions.length > 0 &&
        completedCount === weekSessions.length &&
        weekNumber < weeks.length
      ) {
        window.setTimeout(() => {
          setResult(
            `Semana ${weekNumber} completada. Ya puedes ver la semana ${weekNumber + 1}.`
          );
        }, 250);
      }
    } catch (error) {
      setResult(
        error instanceof Error
          ? error.message
          : "No fue posible guardar progreso"
      );

      await fetchSessionProgressSilently();
    }
  }

  async function markSessionMissed(
    session: Session,
    weekNumber: number,
    index: number
  ) {
    if (!authUser?.id || !authToken) return;

    const key = getProgressKey(weekNumber, index);
    const current = completedSessions[key] || { completed: false, pace: "" };
    const nextMissed = !current.missed;

    const nextEntry: ManualSessionEntry = {
      ...current,
      completed: false,
      completedAt: undefined,
      missed: nextMissed,
      missedAt: nextMissed ? new Date().toISOString() : undefined,
      pace: nextMissed ? "" : current.pace,
    };

    const next = {
      ...completedSessions,
      [key]: nextEntry,
    };

    setCompletedSessions(next);

    try {
      const res = await fetch(`${API_URL}/api/session-progress`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          trainingPlanId: trainingPlan?.id || null,
          trainingWeekId: currentWeek?.id || null,
          trainingSessionId: session.id || null,
          weekNumber,
          sessionIndex: index,
          sessionTitle: session.title,
          isCompleted: false,
          actualDistanceKm: null,
          actualDurationMinutes: null,
          actualPaceSecondsPerKm: null,
          notes: nextMissed ? "Entrenamiento no realizado" : null,
          source: nextMissed ? "manual_missed" : "manual",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible guardar el entrenamiento perdido");
      }

      await fetchSessionProgressSilently();

      setResult(
        nextMissed
          ? "Entrenamiento marcado como no realizado."
          : "Marca de entrenamiento no realizado eliminada."
      );
    } catch (error) {
      setResult(
        error instanceof Error
          ? error.message
          : "No fue posible guardar el entrenamiento perdido"
      );

      await fetchSessionProgressSilently();
    }
  }

  async function updateSessionPace(
    session: Session,
    weekNumber: number,
    index: number,
    value: string
  ) {
    if (!authUser?.id || !authToken) return;

    const key = getProgressKey(weekNumber, index);
    const current = completedSessions[key] || { completed: false, pace: "" };

    const nextEntry: ManualSessionEntry = {
      ...current,
      pace: normalizePaceInput(value),
      missed: false,
      missedAt: undefined,
    };

    const next = {
      ...completedSessions,
      [key]: nextEntry,
    };

    setCompletedSessions(next);

    try {
      const res = await fetch(`${API_URL}/api/session-progress`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          trainingPlanId: trainingPlan?.id || null,
          trainingWeekId: currentWeek?.id || null,
          trainingSessionId: session.id || null,
          weekNumber,
          sessionIndex: index,
          sessionTitle: session.title,
          isCompleted: nextEntry.completed,
          actualDistanceKm: session.distance_target || null,
          actualDurationMinutes: session.duration_target || null,
          actualPaceSecondsPerKm: paceInputToSeconds(nextEntry.pace),
          notes: null,
          source: "manual",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible guardar ritmo");
      }
    } catch (error) {
      setResult(
        error instanceof Error ? error.message : "No fue posible guardar ritmo"
      );
    }
  }


  async function analyzeWeeklyPlan() {
    if (!authToken || !currentWeek) return;

    setAiLoading(true);
    setAiError("");
    setResult("");

    try {
      const res = await fetch(`${API_URL}/api/ai/plan-review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          weekNumber: currentWeek.week_number,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible analizar tu semana");
      }

      setAiReview(data.review || null);
      setResult(
        data.usedFallback
          ? "Análisis generado con reglas temporales. Revisa configuración de IA si esperabas respuesta del modelo."
          : "Análisis inteligente generado correctamente."
      );
    } catch (error) {
      setAiError(
        error instanceof Error ? error.message : "No fue posible analizar tu semana"
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function saveQuickCheckin() {
    if (!authToken) return;

    setLoading(true);
    setResult("");

    const feelingLabels: Record<string, string> = {
      great: "Muy bien",
      good: "Bien",
      normal: "Normal",
      tired: "Cansado",
      exhausted: "Muy cansado",
    };

    const sorenessLabels: Record<string, string> = {
      none: "Sin molestias",
      light: "Molestia leve",
      moderate: "Molestia moderada",
      strong: "Molestia fuerte",
    };

    const energyScoreByFeeling: Record<string, number> = {
      great: 5,
      good: 4,
      normal: 3,
      tired: 2,
      exhausted: 1,
    };

    const sorenessScoreByLevel: Record<string, number> = {
      none: 1,
      light: 2,
      moderate: 4,
      strong: 5,
    };

    const completionText =
      currentSessions.length === 0
        ? "Sin sesiones programadas"
        : completedThisWeek >= currentSessions.length
        ? `Completó ${completedThisWeek} de ${currentSessions.length} sesiones`
        : `Completó ${completedThisWeek} de ${currentSessions.length} sesiones`;

    const notes = [
      `Estado: ${feelingLabels[weeklyCheckin.feeling] || weeklyCheckin.feeling}`,
      `Entrenamientos: ${completionText}`,
      `Molestias: ${sorenessLabels[weeklyCheckin.soreness] || weeklyCheckin.soreness}`,
      weeklyCheckin.notes.trim() ? `Comentario: ${weeklyCheckin.notes.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    try {
      const res = await fetch(`${API_URL}/api/checkins/weekly`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          trainingPlanId: trainingPlan?.id || null,
          weekNumber: currentWeek?.week_number || 1,
          energyScore: energyScoreByFeeling[weeklyCheckin.feeling] || 3,
          fatigueScore: Number(weeklyCheckin.fatigue || 3),
          sorenessScore: sorenessScoreByLevel[weeklyCheckin.soreness] || 1,
          sleepQualityScore: Number(weeklyCheckin.sleep || 3),
          notes,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "No fue posible guardar check-in");
      }

      setCheckinFeedback(
        String(data.recommendation || "Mantén el plan de la semana.")
      );

      setResult("Check-in semanal guardado correctamente.");
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Error inesperado");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!feasibilityPreview && !selectedSession) return;

    const previousFocus = document.activeElement;
    const dialog = document.querySelector<HTMLElement>(".portal-dialog");
    dialog?.focus({ preventScroll: true });

    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [feasibilityPreview, selectedSession]);

  function closeFeasibilityPreview() {
    if (loading) return;

    setFeasibilityPreview(null);
    setPendingGoalPayload(null);
  }

  if (authLoading) {
    return (
      <div className="training-portal loading-screen">
        <style>{styles}</style>
        <div className="loading-card">
          <BrandMark />
          <p>Cargando sesión...</p>
        </div>
      </div>
    );
  }

  const isMaster50Entry = getMaster50AuthTab() !== null;
  const navTab = activeTab === "master50" ? "profile" : activeTab;

  return (
    <div className={`page training-portal ${authUser ? "portal-authenticated" : "portal-public"}`}>
      <style>{styles}</style>

      <div className={authUser ? "layout" : "public-layout"}>
        {authUser && (
          <aside className="sidebar">
            <div>
              <BrandMark />

              <div className="profile-card">
                <strong>{authUser.name}</strong>
                <span>{authUser.email}</span>
                <em>{getPlanLabel(planCode)}</em>
                <button className="mobile-logout-inline" onClick={handleLogout} aria-label="Cerrar sesión">
                  <DashboardIcon name="logout" />
                </button>
              </div>

              <nav className="nav" aria-label="Navegación principal">
                {ATHLETE_NAV_ITEMS.map(({ tab, label, icon }) => (
                  <NavButton key={tab} active={navTab === tab} onClick={() => goToAthleteTab(tab)}>
                    <DashboardIcon name={icon} />
                    {label}
                  </NavButton>
                ))}
              </nav>
            </div>

            <SupportNotice compact />

            <button className="logout-button" onClick={handleLogout}>
              <DashboardIcon name="logout" />
              Cerrar sesión
            </button>
          </aside>
        )}

        <main className="main">
          {!authUser && (
            <PublicLandingIntro
              onLogin={() => goToAuthTab("login")}
              onCreateAccount={() => goToAuthTab("register")}
            />
          )}

          {!authUser && activeTab === "login" && (
            <AuthCard
              anchorRef={authSectionRef}
              title={isMaster50Entry ? "Accede a Master 50+" : "Iniciar sesión"}
              subtitle={isMaster50Entry
                ? "Inicia sesión con tu cuenta de trAIning para continuar con tu perfil Master 50+."
                : "Consulta tu plan, tus métricas y tu membresía."}
            >
              {!loginLoading && (
                <GoogleSignIn
                  apiUrl={API_URL}
                  registrationSource={isMaster50Entry ? "master50" : undefined}
                  getDeviceId={getOrCreateTrialDeviceId}
                  onLogin={finishLogin}
                />
              )}
              <form className="form" onSubmit={handleLogin}>
                <Field label="Correo">
                  <input
                    type="email"
                    value={loginForm.email}
                    onChange={(e) =>
                      setLoginForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    required
                    placeholder="tucorreo@email.com"
                  />
                </Field>

                <Field label="Contraseña">
                  <input
                    type="password"
                    value={loginForm.password}
                    onChange={(e) =>
                      setLoginForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    required
                    placeholder="********"
                  />
                </Field>

                <button className="primary-button" disabled={loginLoading}>
                  {loginLoading ? "Entrando..." : "Iniciar sesión"}
                </button>

                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => goToAuthTab("register")}
                >
                  Crear cuenta
                </button>
              </form>
            </AuthCard>
          )}

          {!authUser && activeTab === "register" && (
            <AuthCard
              anchorRef={authSectionRef}
              title={isMaster50Entry ? "Crea tu cuenta para Master 50+" : "Crear cuenta"}
              subtitle={isMaster50Entry
                ? "Usa Google o tu correo para comenzar el perfil Master 50+."
                : "Crea tu usuario para generar tu plan y activar tu membresía."}
            >
              {!registerLoading && (
                <GoogleSignIn
                  apiUrl={API_URL}
                  signUp
                  registrationSource={isMaster50Entry ? "master50" : undefined}
                  getDeviceId={getOrCreateTrialDeviceId}
                  onLogin={finishLogin}
                />
              )}
              <form className="form" onSubmit={handleRegister}>
                <Field label="Nombre">
                  <input
                    value={registerForm.name}
                    onChange={(e) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    required
                    placeholder="Tu nombre"
                  />
                </Field>

                <Field label="Correo">
                  <input
                    type="email"
                    value={registerForm.email}
                    onChange={(e) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    required
                    placeholder="tucorreo@email.com"
                  />
                </Field>

                <Field label="Contraseña">
                  <input
                    type="password"
                    value={registerForm.password}
                    onChange={(e) =>
                      setRegisterForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    required
                    minLength={8}
                    placeholder="Mínimo 8 caracteres"
                  />
                </Field>

                <button className="primary-button" disabled={registerLoading}>
                  {registerLoading ? "Creando..." : "Crear cuenta"}
                </button>

                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => goToAuthTab("login")}
                >
                  Ya tengo cuenta
                </button>
              </form>
            </AuthCard>
          )}

          {!authUser && (
            <>
              {result && <div className="notice portal-result" role="status">{result}</div>}
              <PublicPlans onCreateAccount={() => goToAuthTab("register")} />
            </>
          )}

          {authUser && activeTab === "home" && (
            <div className="athlete-dashboard">
              <header className="dashboard-header">
                <div>
                  <p className="dashboard-label">Tu entrenamiento</p>
                  <h1>Hola, {authUser.name.trim().split(/\s+/)[0] || "atleta"}</h1>
                </div>
                <button className="dashboard-secondary" onClick={() => goToAthleteTab("plan")}>
                  <DashboardIcon name="calendar" />
                  Ver mi plan
                </button>
              </header>

              <div className="dashboard-overview">
                <section className="dashboard-panel dashboard-featured" aria-labelledby="dashboard-featured">
                  <div className="dashboard-featured-content">
                    <p className="dashboard-label">
                      {highlightedSession ? "Sesión destacada" : "Plan de entrenamiento"}
                    </p>
                    <h2 id="dashboard-featured">{highlightedSession?.title || "Configura tu plan"}</h2>
                    {highlightedSession && (
                      <ul className="dashboard-session-meta">
                        {highlightedSession.distance_target != null && (
                          <li><DashboardIcon name="distance" /> {highlightedSession.distance_target} km</li>
                        )}
                        {highlightedSession.duration_target != null && (
                          <li><DashboardIcon name="timer" /> {highlightedSession.duration_target} min</li>
                        )}
                        {highlightedSession.intensity_zone && (
                          <li><DashboardIcon name="target" /> {highlightedSession.intensity_zone}</li>
                        )}
                      </ul>
                    )}
                    <p className="dashboard-featured-description">
                      {highlightedSession
                        ? highlightedSession.objective
                        : "Completa tu perfil de corredor y activa tu membresía para iniciar."}
                    </p>
                    <button
                      className="dashboard-primary"
                      onClick={() => highlightedSession
                        ? setSelectedSession(highlightedSession)
                        : goToAthleteTab("onboarding")}
                    >
                      {highlightedSession ? "Ver sesión" : "Perfil de corredor"}
                      <DashboardIcon name="arrow" />
                    </button>
                  </div>
                </section>

                <section className="dashboard-panel dashboard-week" aria-labelledby="dashboard-week">
                  <div className="dashboard-panel-heading">
                    <span className="dashboard-icon-tile"><DashboardIcon name="calendar" /></span>
                    <h2 id="dashboard-week">Progreso semanal</h2>
                  </div>
                  {currentWeek ? (
                    <>
                      <div>
                        <p className="dashboard-week-title">Semana {currentWeek.week_number}</p>
                        <p className="dashboard-muted">
                          {getTrainingWeekDateRange(trainingPlan, currentWeek.week_number)}
                          {currentWeek.focus_label && ` · ${currentWeek.focus_label}`}
                        </p>
                      </div>
                      {currentSessions.length ? (
                        <div className="dashboard-progress">
                          <div className="dashboard-progress-label">
                            <span>Sesiones completadas</span>
                            <strong>{completedThisWeek}/{currentSessions.length}</strong>
                          </div>
                          <progress
                            aria-label="Sesiones completadas de la semana visible"
                            value={completedThisWeek}
                            max={currentSessions.length}
                          />
                        </div>
                      ) : <p className="dashboard-muted">Sin sesiones esta semana.</p>}
                    </>
                  ) : <p className="dashboard-muted">Tu semana aparecerá al generar un plan.</p>}
                </section>
              </div>

              <section className="dashboard-summary" aria-labelledby="dashboard-summary">
                <div className="dashboard-section-heading">
                  <h2 id="dashboard-summary">Resumen de entrenamiento</h2>
                  <button className="dashboard-link" onClick={() => goToAthleteTab("metrics")}>
                    Ver métricas <DashboardIcon name="chevron" />
                  </button>
                </div>
                <div className="dashboard-metrics">
                  <DashboardStat
                    icon="target"
                    label="Km planeados"
                    value={currentWeek?.total_target_distance != null ? `${currentWeek.total_target_distance} km` : "—"}
                    hint={currentWeek ? "Semana visible" : "Sin plan cargado"}
                  />
                  <DashboardStat
                    icon="distance"
                    label="Distancia registrada"
                    value={mainMetric ? `${mainMetric.totalDistanceKm} km` : "—"}
                    hint={mainMetric ? `Últimos ${mainMetric.windowDays} días` : "Sin métricas disponibles"}
                  />
                  <DashboardStat
                    icon="timer"
                    label="Ritmo promedio"
                    value={mainMetric?.avgPaceSecondsPerKm ? formatPace(mainMetric.avgPaceSecondsPerKm) : "—"}
                    hint={mainMetric ? `Últimos ${mainMetric.windowDays} días` : "Sin métricas disponibles"}
                  />
                  <DashboardStat
                    icon="membership"
                    label="Membresía"
                    value={getPlanLabel(planCode)}
                    hint={trialActive
                      ? `Prueba · ${trialDaysRemaining} días restantes`
                      : trialExpired ? "Prueba finalizada" : getStatusLabel(membership?.status)}
                  />
                </div>
              </section>

              {currentWeek && currentSessions.length > 0 && (
                <section className="dashboard-panel dashboard-sessions" aria-labelledby="dashboard-sessions">
                  <div className="dashboard-section-heading">
                    <h2 id="dashboard-sessions">Sesiones de la semana</h2>
                    <button className="dashboard-link" onClick={() => goToAthleteTab("plan")}>
                      Ver semana <DashboardIcon name="chevron" />
                    </button>
                  </div>
                  <ul>
                    {currentSessions.slice(0, 3).map((session, index) => {
                      const progressKey = getProgressKey(currentWeek.week_number, index);
                      const sessionProgress = completedSessions[progressKey];
                      const status = sessionProgress?.completed ? "Completada" : sessionProgress?.missed ? "Omitida" : "Pendiente";

                      return (
                        <li key={session.id || progressKey}>
                          <button type="button" onClick={() => setSelectedSession(session)}>
                            <span className="dashboard-icon-tile">
                              <DashboardIcon name={sessionProgress?.completed ? "check" : "runner"} />
                            </span>
                            <span className="dashboard-session-name">
                              <strong>{session.title}</strong>
                              {session.day_of_week && <small>{getTrainingSessionCalendarDate(
                                trainingPlan, currentWeek.week_number, session.day_of_week
                              )}</small>}
                            </span>
                            <span className="dashboard-session-status">{status}</span>
                            <DashboardIcon name="chevron" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {showStravaIntegration && (
                <section className="dashboard-panel dashboard-strava" aria-labelledby="dashboard-strava">
                  <h2 id="dashboard-strava">{strava.connected ? "Strava conectado" : "Compatible with Strava"}</h2>
                  <p className="dashboard-muted">
                    {strava.connected && mainMetric
                      ? `${mainMetric.totalDistanceKm} km en ${mainMetric.windowDays} días · ${mainMetric.activityCount} actividades · ${formatPace(mainMetric.avgPaceSecondsPerKm)}`
                      : strava.connected
                      ? "Ya conectaste Strava. Sincroniza para actualizar tus datos."
                      : "Performance y Pro Coach son compatibles con Strava para guardar historial y preparar futuros ajustes inteligentes."}
                  </p>
                  {!canConnectStrava && (
                    <button
                      className="ghost-button"
                      onClick={() => goToAthleteTab("membership")}
                    >
                      Actualizar plan
                    </button>
                  )}

                  {canShowStravaActions && !strava.connected && (
                    <button
                      className="ghost-button"
                      disabled={stravaLoading}
                      onClick={connectStrava}
                    >
                      {stravaLoading ? "Conectando..." : "Connect with Strava"}
                    </button>
                  )}

                  {canShowStravaActions && strava.connected && (
                    <button
                      className="ghost-button"
                      disabled={stravaLoading}
                      onClick={syncStrava}
                    >
                      {stravaLoading ? "Sincronizando..." : "Sincronizar"}
                    </button>
                  )}
                </section>
              )}

            </div>
          )}

          {authUser && activeTab === "onboarding" && (
            <section className="card portal-view portal-onboarding">
              <Header
                icon="runner"
                title="Configura tu perfil de corredor"
                subtitle={
                  planCode === "starter"
                    ? "Starter permite planes 5K, 10K y 15K. Para 21K o 42K cambia a Performance."
                    : "Performance y Pro Coach permiten planes desde 5K hasta 42K."
                }
              />

              <form className="form onboarding-form" onSubmit={handleOnboarding}>
                <ol id="onboarding-steps" className="onboarding-steps" aria-label="Progreso de configuración">
                  {["Objetivo", "Tu base", "Tu rutina"].map((label, index) => {
                    const step = index + 1;
                    return (
                      <li key={label}>
                        <button type="button" onClick={() => goToOnboardingStep(step)}
                          aria-current={onboardingStep === step ? "step" : undefined}>
                          <span aria-hidden="true">{step}</span> {label}
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <section className="onboarding-panel" hidden={onboardingStep !== 1}>
                  <h2>Tu objetivo de carrera</h2>
                  <div className="two-col">
                    <Field label="Nombre"><input value={authUser.name} disabled /></Field>
                    <Field label="Correo"><input value={authUser.email} disabled /></Field>
                  </div>
                  <div className="two-col">
                    <Field label="Objetivo">
                      <select value={form.goal} onChange={(e) => setForm((p) => ({...p,goal:e.target.value}))}>
                        <option>Completar una carrera</option><option>Mejorar tiempo</option>
                        <option>Retomar constancia</option><option>Recuperar condición</option>
                      </select>
                    </Field>
                    <Field label="Distancia">
                      <select value={form.distance || ""} disabled={form.goal === "Recuperar condición"}
                        onChange={(e) => {setRunnerProfileDraftTouched(true);setForm((p)=>({...p,distance:e.target.value}));}}>
                        <option value="">{form.goal === "Recuperar condición" ? "No aplica" : "Selecciona distancia"}</option>
                        {form.goal !== "Recuperar condición" && allowedDistances.map((distance) =>
                          <option key={distance} value={distance}>{distance}</option>)}
                      </select>
                    </Field>
                  </div>
                  <div className="two-col">
                    <Field label="Días de entrenamiento">
                      <select value={form.daysPerWeek} onChange={(e)=>setForm((p)=>({...p,daysPerWeek:Number(e.target.value)}))}>
                        {[3,4,5,6].map((n)=><option key={n} value={n}>{n} días</option>)}
                      </select>
                    </Field>
                    <Field label="Día de tirada larga">
                      <select value={onboardingContext.preferredLongRunDay}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,preferredLongRunDay:e.target.value}))}>
                        <option value="">Sin preferencia</option>
                        {form.preferredTrainingDays.map((day)=><option key={day} value={day}>{day}</option>)}
                      </select>
                    </Field>
                  </div>
                  {/* Full-width row below both selects keeps their labels and controls aligned. */}
                  <div className="training-day-picker" style={{marginTop:12}}>
                    {TRAINING_DAY_OPTIONS.map((day) => {
                      const selected = form.preferredTrainingDays.includes(day);
                      const full = form.preferredTrainingDays.length >= form.daysPerWeek;
                      return <button key={day} type="button"
                        className={selected ? "training-day-pill active":"training-day-pill"}
                        aria-pressed={selected}
                        disabled={!selected && full}
                        onClick={()=>setForm((p)=>({...p, preferredTrainingDays: selected
                          ? p.preferredTrainingDays.filter((item)=>item!==day)
                          : [...p.preferredTrainingDays,day]}))}>{day.slice(0,3)}</button>;
                    })}
                  </div>
                  <small style={{display:"block",marginTop:8,marginBottom:14}}>
                    Selecciona {form.daysPerWeek} días; la tirada larga debe estar entre ellos.
                  </small>
                  <div className="two-col">
                    <Field label="Fecha de carrera">
                      <input type="date" disabled={form.goal === "Recuperar condición"} value={form.eventDate}
                        onChange={(e)=>setForm((p)=>({...p,eventDate:e.target.value}))}/>
                    </Field>
                    <Field label="Nombre del evento (opcional)">
                      <input value={form.eventName} onChange={(e)=>setForm((p)=>({...p,eventName:e.target.value}))}
                        placeholder="Ej. Medio Maratón Monterrey" />
                    </Field>
                  </div>
                </section>

                <section className="onboarding-panel" hidden={onboardingStep !== 2}>
                  <h2>Tu punto de partida</h2>
                  <p style={{opacity:0.85,marginTop:0}}>La información es declarada por ti. Cuando conectes actividades, usaremos primero los registros reales.</p>
                  <div className="two-col">
                    <Field label="Nivel percibido">
                      <select value={form.level} onChange={(e)=>setForm((p)=>({...p,level:e.target.value}))}>
                        <option>Principiante</option><option>Intermedio</option><option>Avanzado</option>
                      </select>
                    </Field>
                    <Field label="Km semanales actuales (estimación)">
                      <input type="number" min={0} max={250} value={form.currentVolumeKm}
                        onChange={(e)=>setForm((p)=>({...p,currentVolumeKm:Number(e.target.value)}))} />
                    </Field>
                  </div>
                  <p style={{marginBottom:8}}><strong>Km corridos por semana (últimas cuatro semanas completas)</strong> · opcional</p>
                  <div className="two-col">
                    {[0,1,2,3].map((index)=><Field key={index} label={`Hace ${4-index} semana(s)`}>
                      <input type="number" min={0} max={250} step="0.5" placeholder="Sin dato"
                        value={onboardingContext.weeklyMileageKm[index] ?? ""}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,weeklyMileageKm:p.weeklyMileageKm.map((v,i)=>i===index ? (e.target.value==="" ? null : Number(e.target.value)) : v)}))}/>
                    </Field>)}
                  </div>
                  <small>Introduce 0 sólo si no corriste. Dejar vacío significa que no tienes el dato. Si llenas las cuatro semanas, usaremos su mediana como volumen declarado.</small>
                  <div className="two-col">
                    <Field label="Tirada larga más reciente (km)">
                      <input type="number" min={0} max={100} step="0.5" placeholder="Opcional"
                        value={onboardingContext.recentLongRunKm ?? ""}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,recentLongRunKm:e.target.value===""?null:Number(e.target.value)}))}/>
                    </Field>
                    <Field label="Fecha de esa tirada">
                      <input type="date" value={onboardingContext.lastLongRunDate}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,lastLongRunDate:e.target.value}))}/>
                    </Field>
                  </div>
                  <div className="two-col">
                    <Field label="Última marca (opcional)">
                      <select value={onboardingContext.recentPbDistance}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,recentPbDistance:e.target.value}))}>
                        <option value="">Sin marca</option>
                        {["5K","10K","15K","21K","42K"].map((d)=><option key={d}>{d}</option>)}
                      </select>
                    </Field>
                    <div className="field">
                      <span>Tiempo de esa marca (hh:mm:ss)</span>
                      <div role="group" aria-label="Tiempo de tu marca personal" style={{
                        display:"grid", gridTemplateColumns:"repeat(3, minmax(0, 1fr))", gap:10
                      }}>
                        {(["hours", "minutes", "seconds"] as const).map((part, index) => (
                          <div key={part} style={{minWidth:0}}>
                            <input type="text" inputMode="numeric" maxLength={2}
                              autoComplete="off"
                              style={{width:"100%", minWidth:0, boxSizing:"border-box", textAlign:"center"}}
                              placeholder={["HH", "MM", "SS"][index]}
                              aria-label={["Horas", "Minutos", "Segundos"][index] + " de tu marca"}
                              value={pbTimeParts[part]}
                              onChange={(e)=>{
                                const nextValue = e.target.value.replace(/\D/g, "").slice(0, 2);
                                const nextParts = {...pbTimeParts, [part]: nextValue};
                                setPbTimeParts(nextParts);
                                setOnboardingContext((previous)=>({
                                  ...previous, recentPbMinutes:pbPartsToMinutes(nextParts)
                                }));
                              }} />
                          </div>
                        ))}
                      </div>
                      <small>Ej. 01:45:30 (21K) · 04:12:15 (42K). Los campos vacíos equivalen a 00.</small>
                    </div>
                  </div>
                </section>

                <section className="onboarding-panel" hidden={onboardingStep !== 3}>
                  <h2>Tu rutina de entrenamiento</h2>
                  <p style={{opacity:0.85,marginTop:0}}>Un par de detalles para acomodar mejor tu entrenamiento.</p>
                  <div className="two-col">
                    <Field label="Tiempo máximo habitual por sesión (min)">
                      <input type="number" min={0} max={360} placeholder="Ej. 60 (opcional)"
                        value={onboardingContext.maxSessionMinutes ?? ""}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,maxSessionMinutes:e.target.value===""?null:Number(e.target.value)}))}/>
                    </Field>
                    <Field label="Días de fuerza por semana">
                      <select value={onboardingContext.strengthDaysPerWeek}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,strengthDaysPerWeek:Number(e.target.value)}))}>
                        {[0,1,2,3,4,5,6,7].map((n)=><option value={n} key={n}>{n}</option>)}
                      </select>
                    </Field>
                  </div>
                  <div className="two-col">
                    <Field label="Equipamiento para fuerza">
                      <select value={onboardingContext.strengthEquipment}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,strengthEquipment:e.target.value}))}>
                        <option>Ninguno</option><option>Casa</option><option>Gimnasio</option>
                      </select>
                    </Field>
                    <Field label="¿Estás retomando tras una pausa?">
                      <select value={onboardingContext.returningAfterBreak ? "yes" : "no"}
                        onChange={(e)=>setOnboardingContext((p)=>({...p,returningAfterBreak:e.target.value==="yes"}))}>
                        <option value="no">No</option><option value="yes">Sí</option>
                      </select>
                    </Field>
                  </div>
                  <Field label="¿Hay molestias actuales que limiten correr? (opcional)">
                    <select value={onboardingContext.discomfortStatus}
                      onChange={(e)=>setOnboardingContext((p)=>({...p,discomfortStatus:e.target.value as OnboardingV2Form["discomfortStatus"]}))}>
                      <option value="no_response">Prefiero no responder</option>
                      <option value="no">No</option>
                      <option value="yes">Sí</option>
                    </select>
                    <small>Opcional. No pedimos diagnósticos ni detalles médicos; se usa solamente para mostrar precauciones al evaluar la carga.</small>
                  </Field>
                  <Field label="Otras preferencias de disponibilidad (opcional)">
                    <textarea maxLength={300} rows={3} value={onboardingContext.trainingNotes}
                      placeholder="Ej. Sólo dispongo de 45 min entre semana. No incluyas información médica."
                      onChange={(e)=>setOnboardingContext((p)=>({...p,trainingNotes:e.target.value}))}/>
                  </Field>
                  <small>Los datos declarados ayudan a personalizar. Nunca sustituyen las actividades efectivamente completadas para validar objetivos.</small>
                </section>

                <div className="button-row onboarding-actions">
                  {onboardingStep > 1 && <button type="button" className="ghost-button"
                    onClick={() => goToOnboardingStep(onboardingStep - 1)}>Anterior</button>}
                  {onboardingStep < 3 ?
                    <button type="button" className="primary-button" onClick={()=>{
                      if (onboardingStep===1 && !form.preferredTrainingDays.includes(onboardingContext.preferredLongRunDay) && onboardingContext.preferredLongRunDay) {
                        setResult("Selecciona el día de tirada larga dentro de tus días de entrenamiento.");return;
                      }
                      if (onboardingStep===1 && form.goal!=="Recuperar condición" && !form.distance) {
                        setResult("Selecciona la distancia antes de continuar.");return;
                      }
                      if (onboardingStep===2) {
                        const entered = Object.values(pbTimeParts).some((part)=>part!=="");
                        if (entered && pbPartsToMinutes(pbTimeParts) === null) {
                          setResult("Marca personal inválida: comprueba las horas, minutos y segundos.");return;
                        }
                        if (entered && !onboardingContext.recentPbDistance) {
                          setResult("Selecciona la distancia de esa marca o borra el tiempo.");return;
                        }
                      }
                      setResult("");
                      goToOnboardingStep(onboardingStep + 1);
                    }}>Continuar</button>
                  : <button type="submit" className="primary-button" disabled={loading}>
                      {feasibilityLoading ? "Evaluando objetivo...": loading ? "Guardando...":"Guardar perfil y objetivo"}
                    </button>}
                  {hasActiveMembership && !trainingPlan && onboardingStep===3 && (
                    <button type="button" className="ghost-button" disabled={planLoading}
                      onClick={generatePlan}>{planLoading?"Generando...":"Generar plan"}</button>
                  )}
                </div>
              </form>
            </section>
          )}

          {authUser && activeTab === "plan" && (
            <section className="card portal-view portal-plan">
              <Header
                icon="calendar"
                title="Mi plan de entrenamiento"
                subtitle="Tu plan estándar se genera según objetivo, distancia, nivel, disponibilidad y fecha."
              />

              {!currentWeek && (
                <EmptyState
                  title="Aún no tienes plan"
                  text="Completa tu perfil de corredor y activa tu membresía para generar el plan."
                  button="Perfil de corredor"
                  onClick={() => goToAthleteTab("onboarding")}
                />
              )}

              {currentWeek && (
                <>
                  <section className="week-header" aria-labelledby="active-week-heading">
                    <div className="week-overview-copy">
                      <span className="dashboard-icon-tile"><DashboardIcon name="calendar" /></span>
                      <div>
                        <p className="week-overview-dates" data-training-week-range="true">
                          {getTrainingWeekDateRange(trainingPlan, currentWeek.week_number)}
                        </p>
                        <h2 id="active-week-heading">Semana {currentWeek.week_number}</h2>
                        {currentWeek.focus_label && <p>{currentWeek.focus_label}</p>}
                      </div>
                    </div>
                    <div className="week-overview-stats">
                      <div>
                        <strong>{currentWeek.total_target_distance ?? "—"}</strong>
                        <span>km planeados</span>
                      </div>
                      <div className="dashboard-progress">
                        <div className="dashboard-progress-label">
                          <span>Sesiones realizadas</span>
                          <strong>{completedThisWeek}/{currentSessions.length}</strong>
                        </div>
                        {currentSessions.length > 0 && (
                          <progress aria-label="Sesiones realizadas de la semana" value={completedThisWeek} max={currentSessions.length} />
                        )}
                      </div>
                    </div>
                  </section>

                  <div className="plan-content-grid">
                    <section className="plan-session-section" aria-labelledby="plan-sessions-heading">
                      <h2 id="plan-sessions-heading" className="portal-subheading">Sesiones de la semana</h2>
                      <div className="session-list">
                        {getOrderedTrainingSessions(currentSessions).map((session, index) => {
                          const sessionKey = getProgressKey(currentWeek.week_number, index);
                          const sessionEntry = completedSessions[sessionKey];
                          const isCompleted = Boolean(sessionEntry?.completed);
                          const isMissed = Boolean(sessionEntry?.missed);

                          return (
                            <div
                              className={isCompleted ? "session-card completed" : isMissed ? "session-card missed" : "session-card"}
                              key={session.id || index}
                            >
                              <button
                                className="session-content-button"
                                onClick={() => setSelectedSession(session)}
                              >
                                <div className="session-top">
                                  <span>
                                    {session.day_of_week || "Sesión"}

                                    <small
                                      data-session-calendar-date="true"
                                      style={{
                                        display: "block",
                                        marginTop: 3,
                                        color: "rgba(255,255,255,0.52)",
                                        fontSize: 11,
                                        fontWeight: 750,
                                        textTransform: "capitalize",
                                      }}
                                    >
                                      {getTrainingSessionCalendarDate(
                                        trainingPlan,
                                        currentWeek.week_number,
                                        session.day_of_week
                                      )}
                                    </small>
                                  </span>
                                  <em>{isCompleted ? "Realizada" : isMissed ? "No realizado" : session.intensity_zone || "General"}</em>
                                </div>
                                <h3>{session.title} <DashboardIcon name="chevron" /></h3>
                                <p>
                                  {session.distance_target
                                    ? `${session.distance_target} km`
                                    : "Complementario"}
                                  {session.duration_target
                                    ? ` · ${session.duration_target} min`
                                    : ""}
                                </p>
                              </button>

                              <div className="session-tracking-row">
                                <label className="pace-field">
                                  <span>Ritmo por km</span>
                                  <input
                                    type="text"
                                    inputMode="text"
                                    autoComplete="off"
                                    placeholder="5:45"
                                    value={sessionEntry?.pace || ""}
                                    disabled={isMissed}
                                    onChange={(e) =>
                                      updateSessionPace(
                                        session,
                                        currentWeek.week_number,
                                        index,
                                        e.target.value
                                      )
                                    }
                                  />
                                </label>

                                <button
                                  className={isCompleted ? "done-button active" : "done-button"}
                                  onClick={() =>
                                    toggleSessionCompleted(
                                      session,
                                      currentWeek.week_number,
                                      index
                                    )
                                  }
                                >
                                  {isCompleted ? "Realizada ✓" : "Marcar realizada"}
                                </button>

                                <button
                                  className={isMissed ? "missed-button active" : "missed-button"}
                                  onClick={() =>
                                    markSessionMissed(
                                      session,
                                      currentWeek.week_number,
                                      index
                                    )
                                  }
                                >
                                  {isMissed ? "No realizado ✓" : "No realizado"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                    <section className="plan-coach-stack" aria-labelledby="plan-coach-heading">
                      <h2 id="plan-coach-heading" className="portal-subheading">Coach y análisis</h2>
              {coachWeekSummary && (
                <div
                  className="ai-review-card"
                  data-coach-experience="true"
                  style={{
                    marginBottom: 18,
                  }}
                >
                  <div>
                    <span className="chip cyan">
                      Tu semana
                    </span>

                    <h2
                      style={{
                        marginBottom: 4,
                      }}
                    >
                      Semana {currentWeek.week_number} ·{" "}
                      {currentWeek.focus_label || "Entrenamiento"}
                    </h2>

                    <p
                      style={{
                        marginTop: 0,
                        opacity: 0.68,
                      }}
                    >
                      {getTrainingWeekDateRange(
                        trainingPlan,
                        currentWeek.week_number
                      )}
                    </p>
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      padding: "14px 16px",
                      borderRadius: 14,
                      background:
                        "rgba(255,255,255,0.045)",
                      border:
                        "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <strong
                      style={{
                        display: "block",
                        fontSize: 13,
                        letterSpacing: "0.04em",
                      }}
                    >
                      {coachWeekSummary.statusLabel}
                    </strong>

                    <p
                      style={{
                        margin:
                          "5px 0 0 0",
                        fontSize: 13,
                        opacity: 0.7,
                      }}
                    >
                      {coachWeekSummary.statusDescription}
                    </p>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(2, minmax(0, 1fr))",
                      gap: 10,
                      marginTop: 14,
                    }}
                  >
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background:
                          "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          opacity: 0.55,
                          marginBottom: 5,
                          textTransform: "uppercase",
                          letterSpacing: ".05em",
                        }}
                      >
                        Consistencia
                      </span>

                      <strong>
                        {coachWeekSummary.consistency}%
                      </strong>

                      <small
                        style={{
                          display: "block",
                          marginTop: 4,
                          opacity: 0.55,
                        }}
                      >
                        {coachWeekSummary.completed}/
                        {coachWeekSummary.totalSessions} sesiones
                      </small>
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background:
                          "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          opacity: 0.55,
                          marginBottom: 5,
                          textTransform: "uppercase",
                          letterSpacing: ".05em",
                        }}
                      >
                        Carga
                      </span>

                      <strong>
                        {coachWeekSummary.loadLabel}
                      </strong>
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background:
                          "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          opacity: 0.55,
                          marginBottom: 5,
                          textTransform: "uppercase",
                          letterSpacing: ".05em",
                        }}
                      >
                        Volumen
                      </span>

                      <strong>
                        {coachWeekSummary.volumeKm || "—"}
                        {coachWeekSummary.volumeKm
                          ? " km"
                          : ""}
                      </strong>
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background:
                          "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          opacity: 0.55,
                          marginBottom: 5,
                          textTransform: "uppercase",
                          letterSpacing: ".05em",
                        }}
                      >
                        Objetivo
                      </span>

                      <strong>
                        {coachWeekSummary.distanceLabel}
                      </strong>

                      <small
                        style={{
                          display: "block",
                          marginTop: 4,
                          opacity: 0.55,
                        }}
                      >
                        {coachWeekSummary.goalLabel}
                      </small>
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: 16,
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 800,
                        opacity: 0.55,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                        marginBottom: 6,
                      }}
                    >
                      Objetivo de esta semana
                    </span>

                    <p
                      style={{
                        margin: 0,
                        lineHeight: 1.55,
                      }}
                    >
                      {coachWeekSummary.weeklyObjective}
                    </p>
                  </div>

                  {coachWeekSummary.keySession && (
                    <div
                      style={{
                        marginTop: 16,
                        padding: "14px 16px",
                        borderRadius: 14,
                        background:
                          "rgba(255,255,255,0.045)",
                        border:
                          "1px solid rgba(255,255,255,0.08)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          fontWeight: 800,
                          opacity: 0.55,
                          textTransform: "uppercase",
                          letterSpacing: ".06em",
                          marginBottom: 6,
                        }}
                      >
                        ⭐ Sesión clave
                      </span>

                      <strong>
                        {coachWeekSummary.keySession.title}
                      </strong>

                      <p
                        style={{
                          margin:
                            "5px 0 0 0",
                          fontSize: 13,
                          opacity: 0.7,
                        }}
                      >
                        {coachWeekSummary.keySession.day_of_week}
                        {coachWeekSummary.keySession.distance_target
                          ? ` · ${coachWeekSummary.keySession.distance_target} km`
                          : ""}
                        {coachWeekSummary.keySession.intensity_zone
                          ? ` · ${coachWeekSummary.keySession.intensity_zone}`
                          : ""}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {currentAdaptiveAdjustment && (
                <div
                  className="pro-card"
                  data-adaptive-coach-card="true"
                  style={{
                    marginBottom: 18,
                  }}
                >
                  <span className="chip cyan">
                    Adaptive Coach
                  </span>

                  <h2>
                    {currentAdaptiveAdjustment.action === "increase"
                      ? "Plan progresado"
                      : currentAdaptiveAdjustment.action === "reduce"
                      ? "Carga ajustada"
                      : "Plan mantenido"}
                  </h2>

                  <p>
                    trAIning analizó tu respuesta a la semana anterior
                    antes de preparar esta semana.
                  </p>

                  <div
                    style={{
                      marginTop: 14,
                      padding: "15px 16px",
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.045)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        fontSize: 11,
                        fontWeight: 850,
                        letterSpacing: ".06em",
                        textTransform: "uppercase",
                        opacity: 0.55,
                        marginBottom: 6,
                      }}
                    >
                      Decisión del Coach
                    </span>

                    <strong
                      style={{
                        display: "block",
                        fontSize: 18,
                      }}
                    >
                      {currentAdaptiveAdjustment.action === "increase"
                        ? "Progresión conservadora"
                        : currentAdaptiveAdjustment.action === "reduce"
                        ? "Reducción de carga"
                        : "Mantener carga"}
                    </strong>

                    <p
                      style={{
                        margin: "7px 0 0 0",
                        lineHeight: 1.55,
                        opacity: 0.72,
                      }}
                    >
                      {currentAdaptiveAdjustment.reason}
                    </p>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(2, minmax(0, 1fr))",
                      gap: 10,
                      marginTop: 14,
                    }}
                  >
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background: "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 10,
                          opacity: 0.55,
                          textTransform: "uppercase",
                          marginBottom: 5,
                        }}
                      >
                        Adherencia
                      </span>

                      <strong>
                        {Math.round(
                          Number(
                            currentAdaptiveAdjustment.completion_rate || 0
                          ) * 100
                        )}
                        %
                      </strong>
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background: "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 10,
                          opacity: 0.55,
                          textTransform: "uppercase",
                          marginBottom: 5,
                        }}
                      >
                        Distancia realizada
                      </span>

                      <strong>
                        {currentAdaptiveAdjustment.actual_distance_km} km
                      </strong>

                      <small
                        style={{
                          display: "block",
                          marginTop: 4,
                          opacity: 0.5,
                        }}
                      >
                        de {currentAdaptiveAdjustment.planned_distance_km} km
                      </small>
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background: "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 10,
                          opacity: 0.55,
                          textTransform: "uppercase",
                          marginBottom: 5,
                        }}
                      >
                        Ajuste de volumen
                      </span>

                      <strong>
                        {currentAdaptiveAdjustment.action === "increase"
                          ? `+${Math.round(
                              (Number(
                                currentAdaptiveAdjustment.volume_factor
                              ) -
                                1) *
                                100
                            )}%`
                          : currentAdaptiveAdjustment.action === "reduce"
                          ? `${Math.round(
                              (Number(
                                currentAdaptiveAdjustment.volume_factor
                              ) -
                                1) *
                                100
                            )}%`
                          : "Sin cambio"}
                      </strong>
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 14,
                        background: "rgba(255,255,255,0.035)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          fontSize: 10,
                          opacity: 0.55,
                          textTransform: "uppercase",
                          marginBottom: 5,
                        }}
                      >
                        Semana actual
                      </span>

                      <strong>
                        {currentWeek.total_target_distance} km
                      </strong>
                    </div>
                  </div>

                  {(currentAdaptiveAdjustment.fatigue_score > 0 ||
                    currentAdaptiveAdjustment.sleep_quality_score > 0 ||
                    currentAdaptiveAdjustment.soreness_score > 0) && (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        marginTop: 14,
                      }}
                    >
                      {currentAdaptiveAdjustment.fatigue_score > 0 && (
                        <span className="chip">
                          Fatiga {currentAdaptiveAdjustment.fatigue_score}/5
                        </span>
                      )}

                      {currentAdaptiveAdjustment.sleep_quality_score > 0 && (
                        <span className="chip">
                          Sueño{" "}
                          {currentAdaptiveAdjustment.sleep_quality_score}/5
                        </span>
                      )}

                      {currentAdaptiveAdjustment.soreness_score > 0 && (
                        <span className="chip">
                          Molestias{" "}
                          {currentAdaptiveAdjustment.soreness_score}/5
                        </span>
                      )}
                    </div>
                  )}

                  <p
                    style={{
                      marginTop: 14,
                      marginBottom: 0,
                      fontSize: 12,
                      opacity: 0.55,
                    }}
                  >
                    Ajuste aplicado automáticamente antes de iniciar
                    la semana {currentAdaptiveAdjustment.target_week_number}.
                  </p>
                </div>
              )}

{isProCoach && (
                <div className="pro-card" data-coach-checkin="true">
                  <span className="chip cyan">Pro Coach</span>
                  <h2>Check-in de recuperación</h2>
                  <p>
                    Cuéntale a trAIning cómo estás llegando a esta semana.
                    Tu recuperación se utiliza para interpretar la carga y proteger
                    los ritmos cuando sea necesario.
                  </p>

                  <div className="checkin-form">
                    <label className="checkin-field">
                      <span>¿Cómo te sentiste?</span>
                      <select
                        value={weeklyCheckin.feeling}
                        onChange={(e) =>
                          setWeeklyCheckin((prev) => ({ ...prev, feeling: e.target.value }))
                        }
                      >
                        <option value="great">Muy bien</option>
                        <option value="good">Bien</option>
                        <option value="normal">Normal</option>
                        <option value="tired">Cansado</option>
                        <option value="exhausted">Muy cansado</option>
                      </select>
                    </label>

                    <label className="checkin-field">
                      <span>Entrenamientos completados</span>
                      <select
                        value={weeklyCheckin.completion}
                        onChange={(e) =>
                          setWeeklyCheckin((prev) => ({ ...prev, completion: e.target.value }))
                        }
                      >
                        <option value="all">Todos</option>
                        <option value="some">Algunos</option>
                        <option value="none">Ninguno</option>
                      </select>
                    </label>

                    <label className="checkin-field">
                      <span>Fatiga</span>
                      <select
                        value={weeklyCheckin.fatigue}
                        onChange={(e) =>
                          setWeeklyCheckin((prev) => ({ ...prev, fatigue: Number(e.target.value) }))
                        }
                      >
                        <option value={1}>1 · Muy baja</option>
                        <option value={2}>2 · Baja</option>
                        <option value={3}>3 · Media</option>
                        <option value={4}>4 · Alta</option>
                        <option value={5}>5 · Muy alta</option>
                      </select>
                    </label>

                    <label className="checkin-field">
                      <span>Molestias</span>
                      <select
                        value={weeklyCheckin.soreness}
                        onChange={(e) =>
                          setWeeklyCheckin((prev) => ({ ...prev, soreness: e.target.value }))
                        }
                      >
                        <option value="none">No</option>
                        <option value="light">Sí, leve</option>
                        <option value="moderate">Sí, moderada</option>
                        <option value="strong">Sí, fuerte</option>
                      </select>
                    </label>

                    <label className="checkin-field">
                      <span>Sueño / recuperación</span>
                      <select
                        value={weeklyCheckin.sleep}
                        onChange={(e) =>
                          setWeeklyCheckin((prev) => ({ ...prev, sleep: Number(e.target.value) }))
                        }
                      >
                        <option value={1}>1 · Muy mal</option>
                        <option value={2}>2 · Mal</option>
                        <option value={3}>3 · Regular</option>
                        <option value={4}>4 · Bien</option>
                        <option value={5}>5 · Muy bien</option>
                      </select>
                    </label>

                    <label className="checkin-field checkin-field-full">
                      <span>Comentario opcional</span>
                      <textarea
                        rows={3}
                        placeholder="Ej. Me sentí pesado en la tirada larga o tuve molestia en rodilla."
                        value={weeklyCheckin.notes}
                        onChange={(e) =>
                          setWeeklyCheckin((prev) => ({ ...prev, notes: e.target.value }))
                        }
                      />
                    </label>
                  </div>

                  <button
                    className="primary-button"
                    disabled={loading}
                    onClick={saveQuickCheckin}
                  >
                    {loading ? "Guardando..." : "Guardar check-in semanal"}
                  </button>

                  {checkinFeedback && (
                    <div
                      data-checkin-coach-response="true"
                      style={{
                        marginTop: 16,
                        padding: "15px 16px",
                        borderRadius: 14,
                        background: "rgba(255,255,255,0.045)",
                        border: "1px solid rgba(255,255,255,0.08)",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          marginBottom: 6,
                          fontSize: 11,
                          fontWeight: 850,
                          letterSpacing: ".06em",
                          textTransform: "uppercase",
                          color: "rgba(255,255,255,0.55)",
                        }}
                      >
                        Respuesta de tu Coach
                      </span>

                      <strong
                        style={{
                          display: "block",
                          lineHeight: 1.5,
                        }}
                      >
                        {checkinFeedback}
                      </strong>
                    </div>
                  )}
                </div>
              )}

<div className="ai-review-card">
                    <div>
                      <span className="chip cyan">IA entrenamiento</span>
                      <h2>Análisis inteligente de la semana</h2>
                      <p>
                        Revisa tu semana actual con base en el plan, sesiones realizadas,
                        ritmo registrado y check-in semanal.
                      </p>
                    </div>

                    <button
                      className="ghost-button"
                      disabled={aiLoading}
                      onClick={analyzeWeeklyPlan}
                    >
                      {aiLoading ? "Analizando..." : "Analizar mi semana"}
                    </button>

                    {aiError && <div className="ai-error">{aiError}</div>}

                    {aiReview && (
                      <div className="ai-review-result">
                        <strong>{aiReview.summary}</strong>
                        <p>{aiReview.weekly_recommendation}</p>

                        <div className="ai-review-tags">
                          <span>Riesgo: {getAiRiskLabel(aiReview.risk_level)}</span>
                          <span>Ajuste: {getAiAdjustmentLabel(aiReview.load_adjustment)}</span>
                        </div>

                        {aiReview.alerts.length > 0 && (
                          <div>
                            <b>Alertas</b>
                            <ul>
                              {aiReview.alerts.map((alert, index) => (
                                <li key={`alert-${index}`}>{alert}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {aiReview.next_steps.length > 0 && (
                          <div>
                            <b>Siguientes pasos</b>
                            <ul>
                              {aiReview.next_steps.map((step, index) => (
                                <li key={`step-${index}`}>{step}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <em>{aiReview.coach_note}</em>
                      </div>
                    )}
                  </div>

                  </section>
                </div>
                </>
              )}
            </section>
          )}

          {authUser && activeTab === "metrics" && (
            <section className="card portal-view portal-metrics">
              <Header
                icon="metrics"
                title="Progreso"
                subtitle="Consulta el avance de tus entrenamientos marcados manualmente. Las métricas se ajustan según tu plan."
              />

              <ManualMetricsDashboard
                planCode={planCode}
                metrics={manualMetrics}
              />

              {showStravaIntegration && !canConnectStrava && (
                <EmptyState
                  title="Compatible with Strava no está incluido en Starter"
                  text="Cambia a Performance para conectar tu cuenta autorizada y medir actividades reales."
                  button="Ver planes"
                  onClick={() => goToAthleteTab("membership")}
                />
              )}

              {canShowStravaActions && !strava.connected && (
                <EmptyState
                  title="Compatible with Strava"
                  text="Autoriza tu cuenta para sincronizar actividades. Esta integración está disponible solo para revisión y usuarios autorizados."
                  button={stravaLoading ? "Conectando..." : "Connect with Strava"}
                  onClick={connectStrava}
                />
              )}

              {canShowStravaActions && strava.connected && (
                <>
                  <div className="connected-panel">
                    <div>
                      <span className="chip cyan">Compatible with Strava</span>
                      <h2>Historial autorizado activo</h2>
                      <p>
                        {hasAnyMetric(metrics)
                          ? "Tus métricas de Strava ya están disponibles."
                          : "Conexión lista. Sincroniza actividades para actualizar el dashboard."}
                      </p>
                    </div>

                    <button
                      className="primary-button"
                      disabled={stravaLoading}
                      onClick={syncStrava}
                    >
                      {stravaLoading ? "Sincronizando..." : "Sincronizar"}
                    </button>
                  </div>

                  <div className="metrics-grid">
                    <MetricCard title="Últimos 7 días" data={metrics?.days7 || null} />
                    <MetricCard title="Últimos 28 días" data={metrics?.days28 || null} />
                    <MetricCard title="Últimos 56 días" data={metrics?.days56 || null} />
                  </div>
                </>
              )}
            </section>
          )}

          {authUser && activeTab === "membership" && (
            <section className="card portal-view portal-membership">
              <Header
                icon="membership"
                title="Elige tu plan"
                subtitle="Starter para comenzar, Performance como plan principal y Pro Coach para seguimiento avanzado."
              />

              {trialActive && (
                <div className="notice trial-notice">
                  Prueba Performance activa. Te quedan {trialDaysRemaining} días.
                </div>
              )}

              {trialExpired && (
                <div className="trial-expired-card">
                  <span className="chip lime">Prueba finalizada</span>
                  <h2>Tu prueba gratuita de 14 días terminó</h2>
                  <p>
                    Tu perfil, plan y progreso siguen guardados. Suscríbete a
                    Performance para continuar exactamente donde te quedaste.
                  </p>
                </div>
              )}

              {showStravaIntegration && <StravaReviewNotice />}

              {paypalLoading && <div className="notice">Cargando PayPal...</div>}
              {paypalError && <div className="notice error">{paypalError}</div>}

              <div className="pricing-grid">
                {!trialExpired && (
                <PlanCard
                  title="Starter"
                  price="$149 MXN"
                  tag="Hasta 15K"
                  description="Empieza con un plan claro para 5K, 10K o 15K."
                  features={[
                    "Planes 5K, 10K y 15K",
                    "Plan estándar por objetivo",
                    "Dashboard básico",
                    "Métricas del plan",
                    "Métricas manuales",
                  ]}
                  paypalRef={starterRef}
                />

                )}

                <PlanCard
                  title="Performance"
                  price="$249 MXN"
                  tag="Recomendado"
                  description={
                    showStravaIntegration
                      ? "Entrena con plan completo, integración compatible con Strava y métricas reales hasta maratón."
                      : "Entrena con plan completo, dashboard avanzado y métricas progresivas hasta maratón."
                  }
                  featured
                  features={[
                    "Planes 5K a 42K",
                    showStravaIntegration
                      ? "Compatible with Strava en revisión"
                      : "Métricas avanzadas próximamente",
                    "Métricas reales",
                    "Dashboard completo",
                    "Historial para futura IA",
                  ]}
                  paypalRef={performanceRef}
                />

                {!trialExpired && (
                <PlanCard
                  title="Pro Coach"
                  price="$449 MXN"
                  tag="Premium"
                  description="Todo Performance más check-in semanal y guía extra."
                  features={[
                    "Todo Performance",
                    "Check-in semanal",
                    "Recomendación semanal",
                    "Fuerza y movilidad",
                    "Acceso prioritario a IA",
                  ]}
                  paypalRef={proRef}
                />
                )}
              </div>
            </section>
          )}

          {MASTER50_ENABLED && authUser && authToken && activeTab === "master50" && (
            <Master50Onboarding
              key={authUser.id}
              apiUrl={API_URL}
              token={authToken}
              onBack={() => goToAthleteTab("profile")}
            />
          )}

          {authUser && activeTab === "profile" && (
            <section className="card portal-view portal-profile">
              <Header
                icon="profile"
                title="Cuenta y acceso"
                subtitle="Consulta tus datos, tu membresía y tus métodos de acceso."
              />

              <div className="account-grid">
                <section className="account-panel" aria-labelledby="account-details">
                  <div className="portal-panel-heading">
                    <span className="dashboard-icon-tile"><DashboardIcon name="profile" /></span>
                    <h2 id="account-details">Datos de cuenta</h2>
                  </div>
                  <dl className="account-details">
                    <div><dt>Nombre</dt><dd>{authUser.name}</dd></div>
                    <div><dt>Correo</dt><dd>{authUser.email}</dd></div>
                    <div><dt>Plan</dt><dd>{getPlanLabel(planCode)}</dd></div>
                    <div>
                      <dt>Estado</dt>
                      <dd>{trialActive
                        ? `Prueba · ${trialDaysRemaining} días`
                        : trialExpired
                        ? "Prueba finalizada"
                        : getStatusLabel(membership?.status)}</dd>
                    </div>
                    {showStravaIntegration && (
                      <div><dt>Compatible with Strava</dt><dd>{strava.connected ? "Conectado" : "No conectado"}</dd></div>
                    )}
                    <div><dt>Premium</dt><dd>{isProCoach ? "Activo" : "No activo"}</dd></div>
                  </dl>
                  <div className="button-row">
                    <button className="ghost-button" type="button" onClick={() => goToAthleteTab("membership")}>
                      Ver membresía
                    </button>
                    {MASTER50_ENABLED && (
                      <button className="ghost-button" type="button" onClick={() => goToAthleteTab("master50")}>
                        Mi perfil Master 50+
                      </button>
                    )}
                  </div>
                </section>
                <section className="account-panel" aria-labelledby="account-sign-in">
                  <div className="portal-panel-heading">
                    <span className="dashboard-icon-tile"><DashboardIcon name="key" /></span>
                    <h2 id="account-sign-in">Acceso con Google</h2>
                  </div>
                  <p>Administra la vinculación de Google con tu cuenta de trAIning.</p>
                  {authToken && <GoogleSignIn apiUrl={API_URL} sessionToken={authToken} />}
                </section>
              </div>
            </section>
          )}

          {authUser && result && <div className="notice portal-result" role="status">{result}</div>}
          {authUser && (
            <footer className="portal-mobile-support"><SupportNotice compact /></footer>
          )}
        </main>
      </div>

      {authUser && (
        <nav className="mobile-nav" aria-label="Navegación principal">
          {ATHLETE_NAV_ITEMS.map(({ tab, label, mobileLabel, icon }) => (
            <button
              key={tab}
              type="button"
              onClick={() => goToAthleteTab(tab)}
              className={navTab === tab ? "active" : ""}
              aria-current={navTab === tab ? "page" : undefined}
            >
              <DashboardIcon name={icon} />
              <span>{mobileLabel || label}</span>
            </button>
          ))}
        </nav>
      )}

      {feasibilityPreview && (
        <div
          className="modal-overlay"
          onClick={closeFeasibilityPreview}
        >
          <div
            className="modal portal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="feasibility-modal-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(event) => handleDialogKeys(event, closeFeasibilityPreview)}
          >
            <div className="modal-header">
              <div>
                <span className="chip cyan">
                  Factibilidad del objetivo
                </span>
                <h2 id="feasibility-modal-title">
                  {getFeasibilityStatusLabel(
                    feasibilityPreview.status
                  )}
                </h2>
              </div>
              <button
                aria-label="Cerrar evaluación"
                disabled={loading}
                onClick={closeFeasibilityPreview}
              >
                ✕
              </button>
            </div>

            <p className="modal-meta">
              Evaluado el {feasibilityPreview.evaluatedOn}
              {` · ${feasibilityPreview.daysUntilEvent} días para el evento`}
            </p>

            <p>{feasibilityPreview.message}</p>

            <div className="metrics-grid">
              <StatCard
                label="Semanas completas"
                value={String(
                  feasibilityPreview.fullWeeksRemaining
                )}
              />
              <StatCard
                label="Construcción"
                value={`${feasibilityPreview.buildWeeks} sem`}
              />
              <StatCard
                label="Taper"
                value={`${feasibilityPreview.taperWeeks} sem`}
              />
              <StatCard
                label="Tirada reciente"
                value={
                  feasibilityPreview.baselineLongRunKm === null
                    ? "Sin datos"
                    : `${feasibilityPreview.baselineLongRunKm} km`
                }
              />
              <StatCard
                label="Volumen reciente"
                value={
                  feasibilityPreview.baselineWeeklyVolumeKm === null
                    ? "Sin datos"
                    : `${feasibilityPreview.baselineWeeklyVolumeKm} km/sem`
                }
              />
              <StatCard
                label="Pico proyectado"
                value={
                  feasibilityPreview.projectedPeakLongRunKm === null
                    ? "Sin datos"
                    : `${feasibilityPreview.projectedPeakLongRunKm} km`
                }
              />
            </div>

            {feasibilityPreview.reasons.length > 0 && (
              <div className="notice">
                <strong>Qué detectamos</strong>
                <ul>
                  {feasibilityPreview.reasons.map(
                    (reason, index) => (
                      <li key={`${index}-${reason}`}>
                        {reason}
                      </li>
                    )
                  )}
                </ul>
              </div>
            )}

            <div className="button-row">
              <button
                type="button"
                className="ghost-button"
                disabled={loading}
                onClick={closeFeasibilityPreview}
              >
                Ajustar objetivo
              </button>

              {feasibilityPreview.status !==
                "not_recommended" && (
                <button
                  type="button"
                  className="primary-button"
                  disabled={loading}
                  onClick={confirmFeasibilityGoal}
                >
                  {loading
                    ? "Guardando..."
                    : feasibilityPreview.status === "feasible"
                    ? "Continuar con objetivo"
                    : "Entiendo y continuar"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedSession && (
        <div className="modal-overlay" onClick={() => setSelectedSession(null)}>
          <div className="modal portal-dialog" role="dialog" aria-modal="true"
            aria-labelledby="session-modal-title" tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(event) => handleDialogKeys(event, () => setSelectedSession(null))}>
            <div className="modal-header">
              <div>
                <span className="chip cyan">{selectedSession.day_of_week || "Sesión"}</span>
                <h2 id="session-modal-title">{selectedSession.title}</h2>
              </div>
              <button aria-label="Cerrar sesión de entrenamiento" onClick={() => setSelectedSession(null)}>✕</button>
            </div>

            <p className="modal-meta">
              {selectedSession.distance_target
                ? `${selectedSession.distance_target} km`
                : "Complementario"}
              {selectedSession.duration_target
                ? ` · ${selectedSession.duration_target} min`
                : ""}
              {selectedSession.intensity_zone
                ? ` · ${selectedSession.intensity_zone}`
                : ""}
            </p>

            <Detail title="Objetivo" text={selectedSession.objective} />
            <Detail title="Calentamiento" text={selectedSession.warmup_text} />
            <Detail title="Bloque principal" text={selectedSession.main_set_text} />
            <Detail title="Enfriamiento" text={selectedSession.cooldown_text} />
          </div>
        </div>
      )}
    </div>
  );
}

function handleDialogKeys(event: KeyboardEvent<HTMLDivElement>, onClose: () => void) {
  if (event.key === "Escape") {
    event.preventDefault();
    onClose();
    return;
  }

  if (event.key !== "Tab") return;

  const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
  const first = buttons.item(0);
  const last = buttons.item(buttons.length - 1);
  if (!first || !last) {
    event.preventDefault();
  } else if (event.shiftKey && (event.target === first || event.target === event.currentTarget)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && event.target === last) {
    event.preventDefault();
    first.focus();
  }
}

function BrandMark() {
  return (
    <div className="brand-logo-only">
      <img className="brand-logo-image" src="/logo.png" alt="trAIning" />
    </div>
  );
}


function SupportNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "support-notice compact" : "support-notice"}>
      <span>¿Necesitas soporte?</span>
      <a href="mailto:hola@trainingapp.run">hola@trainingapp.run</a>
    </div>
  );
}

function NavButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={active ? "nav-button active" : "nav-button"}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function AuthCard({
  title,
  subtitle,
  children,
  anchorRef,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  anchorRef?: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <section ref={anchorRef} className="auth-card" aria-labelledby="auth-heading">
      <div className="portal-panel-heading">
        <span className="dashboard-icon-tile"><DashboardIcon name="key" /></span>
        <h2 id="auth-heading">{title}</h2>
      </div>
      <p>{subtitle}</p>
      {children}
    </section>
  );
}

function PublicLandingIntro({
  onLogin,
  onCreateAccount,
}: {
  onLogin: () => void;
  onCreateAccount: () => void;
}) {
  return (
    <>
      <header className="public-masthead">
        <BrandMark />
        <button className="dashboard-secondary" onClick={onLogin}>
          <DashboardIcon name="profile" /> Iniciar sesión
        </button>
      </header>

      <section className="public-hero" aria-labelledby="public-training-heading">
        <div className="public-hero-copy">
          <h1 id="public-training-heading">Tu próximo objetivo empieza aquí</h1>
          <p className="public-lead">
            Planes de running según tu distancia, nivel y disponibilidad.
          </p>
          <button className="dashboard-primary" onClick={onCreateAccount}>
            Crear cuenta <DashboardIcon name="arrow" />
          </button>
        </div>
      </section>
    </>
  );
}

function PublicPlans({ onCreateAccount }: { onCreateAccount: () => void }) {
  return (
    <>
      <section className="public-offers" aria-labelledby="public-plans-heading">
        <h2 id="public-plans-heading">Planes de entrenamiento</h2>
        <div className="public-feature-grid">
          <article className="public-offer-card">
            <div className="portal-panel-heading">
              <span className="dashboard-icon-tile"><DashboardIcon name="runner" /></span>
              <h3>Starter</h3>
            </div>
            <p>Planes de 5K, 10K y 15K.</p>
            <strong>$149 MXN <small>/ mes</small></strong>
            <button className="public-plan-button" onClick={onCreateAccount}>Comprar Starter</button>
          </article>
          <article className="public-offer-card public-featured-plan">
            <div className="portal-panel-heading">
              <span className="dashboard-icon-tile"><DashboardIcon name="target" /></span>
              <h3>Performance</h3>
            </div>
            <p>Planes hasta maratón y métricas avanzadas.</p>
            <strong>$249 MXN <small>/ mes</small></strong>
            <button className="public-plan-button" onClick={onCreateAccount}>Comprar Performance</button>
          </article>
          <article className="public-offer-card">
            <div className="portal-panel-heading">
              <span className="dashboard-icon-tile"><DashboardIcon name="metrics" /></span>
              <h3>Pro Coach</h3>
            </div>
            <p>Todo Performance, con check-in semanal y guía extra.</p>
            <strong>$449 MXN <small>/ mes</small></strong>
            <button className="public-plan-button" onClick={onCreateAccount}>Comprar Pro Coach</button>
          </article>
        </div>
      </section>
      <footer className="public-footer"><SupportNotice /></footer>
    </>
  );
}

function Header({
  icon,
  title,
  subtitle,
}: {
  icon: DashboardIconName;
  title: string;
  subtitle: string;
}) {
  return (
    <header className="portal-heading">
      <span className="dashboard-icon-tile"><DashboardIcon name={icon} /></span>
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </header>
  );
}

function StravaReviewNotice() {
  return (
    <div className="strava-review-notice">
      <strong>Compatible with Strava</strong>
      <p>
        trAIning is compatible with Strava. trAIning is not developed, sponsored,
        endorsed, or approved by Strava. This integration is shown only for
        review and authorized access while connected athlete capacity is pending.
      </p>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function DashboardStat({ icon, label, value, hint }: {
  icon: DashboardIconName;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="dashboard-panel dashboard-stat">
      <span className="dashboard-icon-tile"><DashboardIcon name={icon} /></span>
      <div className="dashboard-stat-copy">
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{hint}</small>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <em>{hint}</em>}
    </div>
  );
}

function EmptyState({
  title,
  text,
  button,
  onClick,
}: {
  title: string;
  text: string;
  button: string;
  onClick: () => void;
}) {
  return (
    <div className="empty-state">
      <span className="dashboard-icon-tile"><DashboardIcon name="target" /></span>
      <h2>{title}</h2>
      <p>{text}</p>
      <button className="primary-button" onClick={onClick}>
        {button}
      </button>
    </div>
  );
}

function ManualMetricsDashboard({
  planCode,
  metrics,
}: {
  planCode?: string | null;
  metrics: ManualMetrics;
}) {
  const plan = planCode || "starter";
  const isPerformance = plan === "performance" || plan === "pro_coach";
  const isPro = plan === "pro_coach";
  const avgPace = metrics.avgPaceSecondsPerKm
    ? formatPace(metrics.avgPaceSecondsPerKm)
    : "Agrega ritmo";

  return (
    <div className="manual-metrics-panel">
      <div className="manual-metrics-head">
        <div className="portal-panel-heading">
          <span className="dashboard-icon-tile"><DashboardIcon name="metrics" /></span>
          <h2>Registro manual</h2>
        </div>
        <p>Marca tus sesiones como realizadas y registra tu ritmo por km para ver tu avance.</p>
        <div className="dashboard-progress">
          <div className="dashboard-progress-label">
            <span>Cumplimiento del plan</span>
            <strong>{metrics.completionRate}%</strong>
          </div>
          <progress aria-label="Cumplimiento del plan" value={metrics.completionRate} max={100} />
        </div>
      </div>

      <div className="metrics-grid">
        <StatCard
          label="Sesiones realizadas"
          value={`${metrics.completedSessions}/${metrics.totalSessions}`}
          hint={`${metrics.completionRate}% de avance`}
        />
        <StatCard
          label="Km completados"
          value={`${metrics.completedDistanceKm} km`}
          hint={`${metrics.plannedDistanceKm} km planeados`}
        />
        <StatCard
          label="Ritmo promedio"
          value={avgPace}
          hint={`${metrics.sessionsWithPace} sesiones con ritmo`}
        />
      </div>

      {isPerformance && (
        <div className="metrics-grid advanced-metrics-grid">
          <StatCard
            label="Tiempo estimado"
            value={formatTime(metrics.totalEstimatedSeconds)}
            hint="Calculado con ritmo x distancia"
          />
          <StatCard
            label="Tirada más larga"
            value={`${metrics.longRunKm} km`}
            hint="Sesión realizada de mayor distancia"
          />
          <StatCard
            label="Carga estimada"
            value={`${metrics.trainingLoadScore}`}
            hint="Distancia + cumplimiento"
          />
        </div>
      )}

      {isPro && (
        <div className="pro-insight-card">
          <span className="chip cyan">Pro Coach</span>
          <h3>Lectura rápida</h3>
          <p>
            {metrics.completedSessions === 0
              ? "Aún no hay sesiones realizadas. Marca tu primer entrenamiento para iniciar el análisis."
              : metrics.missingPace > 0
              ? `Llevas ${metrics.completedSessions} sesiones realizadas. Agrega el ritmo en ${metrics.missingPace} sesión(es) para mejorar la lectura del progreso.`
              : metrics.completionRate >= 80
              ? "Excelente consistencia. Mantén el control del ritmo y evita subir la carga demasiado rápido."
              : "Buen inicio. Prioriza completar sesiones clave antes de aumentar volumen o intensidad."}
          </p>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  title,
  data,
}: {
  title: string;
  data: MetricsWindow | null;
}) {
  return (
    <div className="metric-card">
      <span>{title}</span>
      <strong>{data ? `${data.totalDistanceKm} km` : "--"}</strong>
      <em>
        {data
          ? `${data.activityCount} actividades · ${formatTime(
              data.totalMovingTimeSeconds
            )}`
          : "Sin datos"}
      </em>

      <div className="mini-metrics">
        <p>Ritmo: {data ? formatPace(data.avgPaceSecondsPerKm) : "--"}</p>
        <p>Tirada: {data ? `${data.longRunKm} km` : "--"}</p>
        <p>Activo: {data ? `${data.daysActive} días` : "--"}</p>
        <p>Consistencia: {data ? `${data.consistencyScore}%` : "--"}</p>
      </div>
    </div>
  );
}

function PlanCard({
  title,
  price,
  tag,
  description,
  features,
  paypalRef,
  featured,
}: {
  title: string;
  price: string;
  tag: string;
  description: string;
  features: string[];
  paypalRef: RefObject<HTMLDivElement | null>;
  featured?: boolean;
}) {
  return (
    <div className={featured ? "price-card featured" : "price-card"}>
      <span className="chip lime">{tag}</span>
      <h2>{title}</h2>
      <strong>{price}</strong>
      <em>mensual</em>
      <p className="plan-description">{description}</p>

      <ul>
        {features.map((feature) => (
          <li key={feature}><DashboardIcon name="check" /><span>{feature}</span></li>
        ))}
      </ul>

      <div className="paypal-box">
        <div ref={paypalRef} />
      </div>
    </div>
  );
}

function Detail({ title, text }: { title: string; text?: string | null }) {
  if (!text) return null;

  return (
    <div className="detail">
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

const styles = `
* {
  box-sizing: border-box;
}

html, body, #root {
  min-height: 100%;
}

body {
  margin: 0;
  background: #070B10;
}

button,
input,
select {
  font: inherit;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.page {
  min-height: 100vh;
  background:
    radial-gradient(circle at top left, rgba(0, 230, 255, 0.12), transparent 28%),
    radial-gradient(circle at top right, rgba(214, 255, 77, 0.12), transparent 30%),
    linear-gradient(180deg, #070B10 0%, #0B0F14 100%);
  color: white;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  padding: 20px;
  position: relative;
  overflow-x: hidden;
}

.glow {
  position: fixed;
  width: 360px;
  height: 360px;
  border-radius: 999px;
  filter: blur(90px);
  pointer-events: none;
  z-index: 0;
}

.glow-one {
  top: -120px;
  right: -80px;
  background: rgba(214, 255, 77, 0.08);
}

.glow-two {
  bottom: -120px;
  left: -80px;
  background: rgba(0, 230, 255, 0.08);
}

.layout {
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 300px 1fr;
  gap: 20px;
  position: relative;
  z-index: 1;
}

.public-layout {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  min-height: calc(100vh - 40px);
  display: grid;
  position: relative;
  z-index: 1;
}

.public-layout .main {
  grid-template-columns: minmax(0, 1.05fr) minmax(360px, 0.95fr);
  align-items: center;
  min-height: calc(100vh - 40px);
}

.sidebar {
  min-height: calc(100vh - 40px);
  border-radius: 30px;
  background: rgba(255,255,255,0.045);
  border: 1px solid rgba(255,255,255,0.09);
  padding: 22px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  backdrop-filter: blur(14px);
  box-shadow: 0 24px 70px rgba(0,0,0,0.28);
}

.brand-lockup {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  width: fit-content;
}

.brand-icon-wrap {
  width: 52px;
  height: 52px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, rgba(214,255,77,0.16), rgba(0,230,255,0.10));
  border: 1px solid rgba(214,255,77,0.18);
  box-shadow: 0 16px 36px rgba(214,255,77,0.08);
  overflow: hidden;
}

.brand-logo {
  width: 38px;
  height: 38px;
  object-fit: contain;
  display: block;
}

.brand-logo[src="/logo.png"] {
  color: transparent;
}

.brand-lockup strong {
  display: block;
  color: #D6FF4D;
  font-size: 18px;
  font-weight: 950;
  letter-spacing: -0.02em;
}

.brand-lockup span {
  display: block;
  margin-top: 4px;
  color: #00E6FF;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-weight: 900;
}

.brand-subtitle {
  display: none;
}

.profile-card {
  margin-top: 24px;
  border-radius: 22px;
  padding: 16px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  display: grid;
  gap: 8px;
}

.profile-card strong {
  font-size: 18px;
}

.profile-card span {
  color: rgba(255,255,255,0.62);
  font-size: 13px;
  word-break: break-word;
}

.profile-card em {
  width: fit-content;
  margin-top: 6px;
  border-radius: 999px;
  padding: 8px 12px;
  background: rgba(0,230,255,0.1);
  color: #00E6FF;
  font-size: 12px;
  font-style: normal;
  font-weight: 900;
}

.mobile-logout-inline {
  display: none;
  width: 100%;
  margin-top: 12px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.05);
  color: #fff;
  border-radius: 14px;
  padding: 12px 14px;
  font-weight: 900;
  cursor: pointer;
}

.nav {
  margin-top: 22px;
  display: grid;
  gap: 8px;
}

.nav-button,
.logout-button {
  width: 100%;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.03);
  color: rgba(255,255,255,0.76);
  border-radius: 16px;
  padding: 13px 14px;
  font-weight: 900;
  text-align: left;
  cursor: pointer;
}

.nav-button.active {
  background: rgba(214,255,77,0.12);
  color: #D6FF4D;
}

.logout-button {
  text-align: center;
}

.main {
  display: grid;
  gap: 18px;
  align-content: start;
}

.card,
.auth-card,
.loading-card {
  background:
    linear-gradient(180deg, rgba(17,22,29,0.98), rgba(11,15,20,0.96)),
    radial-gradient(circle at top right, rgba(214,255,77,0.08), transparent 35%);
  border: 1px solid rgba(255,255,255,0.09);
  border-radius: 34px;
  padding: 28px;
  box-shadow: 0 28px 80px rgba(0,0,0,0.38);
}

.auth-card {
  width: 100%;
}

.public-hero {
  background:
    radial-gradient(circle at top left, rgba(214,255,77,0.16), transparent 32%),
    radial-gradient(circle at bottom right, rgba(0,230,255,0.10), transparent 34%),
    linear-gradient(135deg, rgba(17,22,29,0.98), rgba(9,13,18,0.94));
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 38px;
  padding: 38px;
  box-shadow: 0 30px 90px rgba(0,0,0,0.42);
  position: relative;
  overflow: hidden;
}

.public-hero::after {
  content: "";
  position: absolute;
  inset: auto -80px -120px auto;
  width: 300px;
  height: 300px;
  border-radius: 999px;
  background: rgba(214,255,77,0.08);
  filter: blur(70px);
  pointer-events: none;
}

.public-hero h1 {
  font-size: clamp(42px, 6vw, 78px);
  line-height: 0.96;
  margin: 24px 0 0;
  letter-spacing: -0.06em;
  max-width: 780px;
}

.public-lead {
  color: rgba(255,255,255,0.72);
  font-size: 18px;
  line-height: 1.6;
  margin: 18px 0 0;
  max-width: 720px;
}

.public-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 26px;
}

.public-feature-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 28px;
}

.public-feature-grid div {
  border-radius: 24px;
  padding: 18px;
  background: rgba(255,255,255,0.052);
  border: 1px solid rgba(255,255,255,0.09);
  backdrop-filter: blur(10px);
}

.public-feature-grid .public-featured-plan {
  background: linear-gradient(135deg, rgba(214,255,77,0.13), rgba(0,230,255,0.08));
  border-color: rgba(214,255,77,0.22);
  box-shadow: 0 18px 40px rgba(214,255,77,0.06);
}

.public-feature-grid strong {
  display: block;
  color: #D6FF4D;
  font-weight: 950;
  font-size: 18px;
}

.public-feature-grid b {
  display: block;
  margin-top: 8px;
  color: #fff;
  font-size: 20px;
  font-weight: 950;
}

.plan-tag {
  display: inline-flex !important;
  width: fit-content;
  border-radius: 999px;
  padding: 7px 10px;
  margin-bottom: 12px;
  background: rgba(0,230,255,0.10);
  color: #00E6FF !important;
  font-size: 11px !important;
  font-weight: 950;
}

.public-plan-button {
  width: 100%;
  margin-top: 16px;
  border: 1px solid rgba(214,255,77,0.26);
  background: rgba(214,255,77,0.12);
  color: #D6FF4D;
  border-radius: 15px;
  padding: 12px 14px;
  font-weight: 950;
  cursor: pointer;
}

.public-feature-grid span {
  display: block;
  color: rgba(255,255,255,0.68);
  line-height: 1.5;
  margin-top: 8px;
  font-size: 14px;
}

.loading-screen {
  min-height: 100vh;
  background: #070B10;
  color: white;
  display: grid;
  place-items: center;
  padding: 24px;
}

.loading-card {
  text-align: center;
}

.chip {
  display: inline-flex;
  width: fit-content;
  border-radius: 999px;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 950;
}

.chip.cyan {
  background: rgba(0,230,255,0.10);
  color: #00E6FF;
}

.chip.lime {
  background: rgba(214,255,77,0.10);
  color: #D6FF4D;
}

.header {
  margin-bottom: 20px;
}

.header h1,
.auth-card h1 {
  font-size: clamp(34px, 5vw, 58px);
  line-height: 1.02;
  margin: 16px 0 0;
}

.header p,
.auth-card p,
.hero-card p,
.empty-state p,
.connected-panel p,
.pro-card p {
  margin: 12px 0 0;
  color: rgba(255,255,255,0.68);
  line-height: 1.6;
}

.strava-review-notice {
  border-radius: 18px;
  padding: 14px 16px;
  margin: 14px 0;
  background: rgba(255,255,255,0.035);
  border: 1px solid rgba(255,255,255,0.08);
}

.strava-review-notice strong {
  display: block;
  color: #FC4C02;
  font-size: 13px;
  font-weight: 950;
}

.strava-review-notice p {
  margin: 6px 0 0;
  color: rgba(255,255,255,0.62);
  font-size: 12px;
  line-height: 1.45;
}

.form {
  display: grid;
  gap: 14px;
  margin-top: 22px;
}

.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.field {
  display: grid;
  gap: 8px;
}

.field span {
  color: rgba(255,255,255,0.74);
  font-size: 13px;
  font-weight: 900;
}

.field input,
.field select {
  width: 100%;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.08);
  background: #0B0F14;
  color: white;
  padding: 14px;
  outline: none;
}

.field input[type="date"] {
  color-scheme: dark;
}

.button-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.primary-button,
.ghost-button {
  border-radius: 16px;
  padding: 14px 18px;
  font-weight: 950;
  cursor: pointer;
  min-width: 170px;
}

.primary-button {
  border: none;
  background: linear-gradient(135deg, #D6FF4D, #B9F934);
  color: #050505;
  box-shadow: 0 14px 30px rgba(214,255,77,0.16);
}

.primary-button:hover {
  transform: translateY(-1px);
}

.ghost-button {
  border: 1px solid rgba(0,230,255,0.22);
  background: rgba(0,230,255,0.12);
  color: #00E6FF;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);
}

.ghost-button:hover {
  transform: translateY(-1px);
}

.notice {
  border-radius: 18px;
  border: 1px solid rgba(0,230,255,0.18);
  background: rgba(0,230,255,0.08);
  color: #00E6FF;
  padding: 16px;
  line-height: 1.5;
}

.notice.error {
  border-color: rgba(255,80,80,0.25);
  background: rgba(255,80,80,0.09);
  color: #ff9999;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
  margin-top: 20px;
}

.stat-card,
.metric-card {
  border-radius: 24px;
  padding: 20px;
  background: linear-gradient(180deg, rgba(255,255,255,0.052), rgba(255,255,255,0.032));
  border: 1px solid rgba(255,255,255,0.09);
  min-width: 0;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);
}

.stat-card span,
.metric-card span {
  color: rgba(255,255,255,0.55);
  font-size: 12px;
  font-weight: 900;
}

.stat-card strong,
.metric-card strong {
  display: block;
  margin-top: 8px;
  color: #D6FF4D;
  font-size: clamp(24px, 4vw, 34px);
  font-weight: 950;
  word-break: break-word;
}

.stat-card em,
.metric-card em {
  display: block;
  margin-top: 6px;
  color: rgba(255,255,255,0.68);
  font-style: normal;
  font-size: 13px;
}

.mini-metrics {
  display: grid;
  gap: 6px;
  margin-top: 14px;
}

.mini-metrics p {
  margin: 0;
  color: rgba(255,255,255,0.65);
  font-size: 13px;
}

.split-grid {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 16px;
  margin-top: 18px;
}

.hero-card,
.pro-card,
.connected-panel,
.empty-state {
  border-radius: 26px;
  padding: 22px;
  border: 1px solid rgba(255,255,255,0.08);
}

.hero-card,
.connected-panel {
  background:
    linear-gradient(135deg, rgba(214,255,77,0.13), rgba(0,230,255,0.08), rgba(255,255,255,0.035));
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
}

.pro-card {
  margin-top: 18px;
  background: rgba(214,255,77,0.08);
  border-color: rgba(214,255,77,0.15);
}

.empty-state {
  margin-top: 20px;
  background: rgba(255,255,255,0.035);
}

.hero-card h2,
.pro-card h2,
.connected-panel h2,
.empty-state h2,
.week-header h2 {
  font-size: clamp(26px, 4vw, 36px);
  line-height: 1.08;
  margin: 16px 0 0;
}

.hero-card .primary-button,
.hero-card .ghost-button,
.empty-state .primary-button,
.connected-panel .primary-button,
.pro-card .primary-button {
  margin-top: 18px;
}

.connected-panel {
  margin-top: 18px;
  display: flex;
  gap: 18px;
  align-items: center;
  justify-content: space-between;
}

.week-header {
  margin-top: 20px;
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: center;
  flex-wrap: wrap;
}

.week-header p {
  color: rgba(255,255,255,0.68);
  margin: 8px 0 0;
}

.week-header strong {
  color: #D6FF4D;
  font-size: 34px;
  font-weight: 950;
}

.session-list {
  display: grid;
  gap: 12px;
  margin-top: 18px;
}

.session-card {
  border: 1px solid rgba(255,255,255,0.08);
  background: #0B0F14;
  color: white;
  border-radius: 18px;
  padding: 16px;
  text-align: left;
  display: grid;
  gap: 12px;
}

.session-card.completed {
  border-color: rgba(214,255,77,0.22);
  background: rgba(214,255,77,0.065);
}

.session-content-button {
  width: 100%;
  border: 0;
  background: transparent;
  color: white;
  padding: 0;
  text-align: left;
  cursor: pointer;
}

.session-card h3,
.session-content-button h3 {
  margin: 8px 0 0;
  font-size: 18px;
}

.session-card p,
.session-content-button p {
  color: rgba(255,255,255,0.64);
  font-size: 13px;
  margin: 7px 0 0;
}

.done-button {
  width: fit-content;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.05);
  color: rgba(255,255,255,0.78);
  border-radius: 14px;
  padding: 10px 12px;
  font-size: 12px;
  font-weight: 950;
  cursor: pointer;
}

.done-button.active {
  border-color: rgba(214,255,77,0.28);
  background: rgba(214,255,77,0.14);
  color: #D6FF4D;
}

.completion-summary {
  display: inline-flex;
  margin-top: 10px;
  border-radius: 999px;
  padding: 8px 11px;
  background: rgba(214,255,77,0.10);
  color: #D6FF4D;
  font-size: 12px;
  font-weight: 950;
}

.session-tracking-row {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.pace-field {
  display: grid;
  gap: 6px;
  min-width: 150px;
}

.pace-field span {
  color: rgba(255,255,255,0.58);
  font-size: 11px;
  font-weight: 950;
}

.pace-field input {
  width: 130px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.045);
  color: white;
  padding: 10px 12px;
  outline: none;
  font-weight: 900;
}

.manual-metrics-panel {
  display: grid;
  gap: 18px;
}

.manual-metrics-head {
  border-radius: 26px;
  padding: 22px;
  background: linear-gradient(135deg, rgba(214,255,77,0.10), rgba(0,230,255,0.06));
  border: 1px solid rgba(255,255,255,0.08);
}

.manual-metrics-head h2 {
  font-size: clamp(26px, 4vw, 38px);
  margin: 14px 0 0;
  line-height: 1.08;
}

.manual-metrics-head p {
  color: rgba(255,255,255,0.68);
  line-height: 1.6;
  margin: 10px 0 0;
}

.advanced-metrics-grid {
  margin-top: 0;
}

.pro-insight-card {
  border-radius: 24px;
  padding: 20px;
  background: rgba(0,230,255,0.07);
  border: 1px solid rgba(0,230,255,0.14);
}

.pro-insight-card h3 {
  font-size: 24px;
  margin: 14px 0 0;
}

.pro-insight-card p {
  color: rgba(255,255,255,0.72);
  line-height: 1.6;
  margin: 10px 0 0;
}

.session-top {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.session-top span {
  color: #D6FF4D;
  font-size: 12px;
  font-weight: 950;
}

.session-top em {
  color: #00E6FF;
  font-size: 12px;
  font-style: normal;
  font-weight: 950;
}

.pricing-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-top: 22px;
}

.price-card {
  border-radius: 28px;
  padding: 22px;
  background: linear-gradient(180deg, rgba(255,255,255,0.055), rgba(255,255,255,0.032));
  border: 1px solid rgba(255,255,255,0.09);
  display: flex;
  flex-direction: column;
  min-height: 590px;
  overflow: hidden;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);
}

.price-card.featured {
  background: linear-gradient(180deg, rgba(214,255,77,0.09), rgba(255,255,255,0.035));
  border-color: rgba(214,255,77,0.24);
  box-shadow: 0 0 0 1px rgba(214,255,77,0.16), 0 22px 50px rgba(214,255,77,0.08);
}

.price-card h2 {
  font-size: 26px;
  margin: 14px 0 0;
}

.price-card > strong {
  color: #D6FF4D;
  font-size: 34px;
  font-weight: 950;
  margin-top: 12px;
}

.price-card > em {
  color: rgba(255,255,255,0.62);
  font-size: 13px;
  font-style: normal;
  margin-top: 4px;
}

.plan-description {
  color: rgba(255,255,255,0.68);
  line-height: 1.5;
  font-size: 14px;
  margin: 14px 0 0;
}

.price-card ul {
  display: grid;
  gap: 12px;
  margin: 24px 0 0;
  padding-left: 18px;
  color: rgba(255,255,255,0.78);
  line-height: 1.45;
}

.paypal-box {
  margin-top: auto;
  width: 100%;
  max-width: 100%;
  overflow: hidden;
  padding-top: 20px;
}

.paypal-box > div {
  transform: scale(0.94);
  transform-origin: center bottom;
}

.mobile-nav {
  display: none;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(4,7,10,0.76);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 18px;
  z-index: 100;
}

.modal {
  width: 100%;
  max-width: 680px;
  max-height: 88vh;
  overflow-y: auto;
  background: linear-gradient(180deg, #11161D 0%, #0B0F14 100%);
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 28px;
  padding: 24px;
  box-shadow: 0 24px 80px rgba(0,0,0,0.55);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  align-items: flex-start;
}

.modal-header h2 {
  font-size: 30px;
  margin: 14px 0 0;
}

.modal-header button {
  width: 40px;
  height: 40px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.06);
  color: white;
  cursor: pointer;
  font-weight: 950;
}

.modal-meta {
  color: rgba(255,255,255,0.68);
}

.detail {
  border-radius: 18px;
  padding: 15px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  margin-top: 12px;
}

.detail strong {
  color: #D6FF4D;
  font-size: 12px;
  font-weight: 950;
}

.detail p {
  color: rgba(255,255,255,0.78);
  line-height: 1.55;
  margin: 8px 0 0;
}

@media (max-width: 920px) {
  .brand-lockup {
    width: 100%;
  }

  .brand-icon-wrap {
    width: 48px;
    height: 48px;
  }

  .brand-logo {
    width: 35px;
    height: 35px;
  }

  .public-layout .main {
    grid-template-columns: 1fr;
    min-height: auto;
  }

  .public-hero {
    padding: 24px;
    border-radius: 28px;
  }

  .public-hero h1 {
    font-size: clamp(38px, 12vw, 54px);
  }

  .public-feature-grid {
    grid-template-columns: 1fr;
  }

  .page {
    padding: 12px 12px 138px;
  }

  .layout {
    display: block;
  }

  .sidebar {
    min-height: auto;
    margin-bottom: 14px;
    padding: 18px;
  }

  .sidebar .nav,
  .sidebar .logout-button {
    display: none;
  }

  .mobile-logout-inline {
    display: block;
  }

  .profile-card {
    margin-top: 16px;
  }

  .main {
    gap: 14px;
  }

  .card,
  .auth-card {
    border-radius: 26px;
    padding: 22px;
  }

  .two-col,
  .split-grid,
  .pricing-grid {
    grid-template-columns: 1fr;
  }

  .connected-panel {
    display: grid;
  }

  .primary-button,
  .ghost-button {
    width: 100%;
  }

  .mobile-nav {
    position: fixed;
    left: 12px;
    right: 12px;
    bottom: 12px;
    z-index: 80;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    padding: 10px;
    border-radius: 24px;
    background: rgba(8,13,18,0.92);
    border: 1px solid rgba(255,255,255,0.10);
    backdrop-filter: blur(16px);
    box-shadow: 0 18px 50px rgba(0,0,0,0.45);
  }

  .mobile-nav button {
    border: 0;
    border-radius: 16px;
    padding: 11px 6px;
    background: transparent;
    color: rgba(255,255,255,0.65);
    font-size: 11px;
    font-weight: 950;
    line-height: 1.15;
    min-height: 44px;
  }

  .mobile-nav button.active {
    background: rgba(214,255,77,0.12);
    color: #D6FF4D;
  }

  .price-card {
    min-height: auto;
  }
}

/* FINAL BRAND LOGO OVERRIDE - do not remove */
.brand-logo-only,
.brand-lockup,
.brand-icon-wrap {
  width: auto !important;
  height: auto !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: none !important;
  max-height: none !important;
  display: flex !important;
  align-items: center !important;
  justify-content: flex-start !important;
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  border-radius: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  overflow: visible !important;
  gap: 0 !important;
}

.brand-logo-image,
.brand-logo {
  width: 340px !important;
  height: auto !important;
  max-width: 100% !important;
  max-height: none !important;
  object-fit: contain !important;
  display: block !important;
  transform: scale(1.28);
  transform-origin: left center;
}

.brand-lockup strong,
.brand-lockup span,
.brand-subtitle {
  display: none !important;
}

.public-hero .brand-logo-only,
.public-hero .brand-lockup,
.public-hero .brand-icon-wrap {
  margin-bottom: 28px !important;
}

.public-hero .brand-logo-image,
.public-hero .brand-logo {
  width: 390px !important;
  transform: scale(1.35);
  transform-origin: left center;
}

.sidebar .brand-logo-only,
.sidebar .brand-lockup,
.sidebar .brand-icon-wrap {
  margin-bottom: 18px !important;
}

.sidebar .brand-logo-image,
.sidebar .brand-logo {
  width: 280px !important;
  transform: scale(1.25);
  transform-origin: left center;
}

/* Weekly plan controls */
.week-actions {
  display: grid;
  gap: 12px;
  justify-items: end;
}

.week-switcher {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.week-switcher button {
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.05);
  color: rgba(255,255,255,0.82);
  border-radius: 14px;
  padding: 10px 12px;
  font-size: 12px;
  font-weight: 950;
  cursor: pointer;
}

.week-switcher button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.active-week-note {
  display: inline-flex;
  margin-top: 8px;
  margin-left: 8px;
  border-radius: 999px;
  padding: 8px 11px;
  background: rgba(0,230,255,0.08);
  color: #00E6FF;
  font-size: 12px;
  font-weight: 950;
}

@media (max-width: 920px) {
  .brand-logo-image,
  .brand-logo {
    width: 300px !important;
    transform: scale(1.25);
    transform-origin: left center;
  }

  .public-hero .brand-logo-image,
  .public-hero .brand-logo {
    width: 330px !important;
    transform: scale(1.28);
  }

  .sidebar .brand-logo-image,
  .sidebar .brand-logo {
    width: 260px !important;
    transform: scale(1.2);
  }

  .week-actions {
    justify-items: start;
    width: 100%;
  }

  .week-switcher {
    width: 100%;
  }

  .week-switcher button {
    flex: 1;
  }

  .active-week-note {
    margin-left: 0;
    display: flex;
    width: fit-content;
  }
}


/* Support and weekly check-in */
.support-notice {
  margin-top: 18px;
  border-radius: 20px;
  padding: 14px 16px;
  background: rgba(255,255,255,0.045);
  border: 1px solid rgba(255,255,255,0.08);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.support-notice span {
  color: rgba(255,255,255,0.66);
  font-size: 13px;
  font-weight: 800;
}

.support-notice a {
  color: #D6FF4D;
  font-size: 13px;
  font-weight: 950;
  text-decoration: none;
}

.support-notice a:hover {
  text-decoration: underline;
}

.support-notice.compact {
  margin-top: auto;
  display: grid;
  justify-content: stretch;
  gap: 6px;
}

.support-notice.compact span,
.support-notice.compact a {
  font-size: 12px;
}

.checkin-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 18px 0;
}

.checkin-field {
  display: grid;
  gap: 8px;
}

.checkin-field-full {
  grid-column: 1 / -1;
}

.checkin-field span {
  color: rgba(255,255,255,0.72);
  font-size: 12px;
  font-weight: 900;
}

.checkin-field select,
.checkin-field textarea {
  width: 100%;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(5,8,12,0.72);
  color: #fff;
  padding: 13px 14px;
  font: inherit;
  outline: none;
}

.checkin-field textarea {
  resize: vertical;
  min-height: 86px;
}

@media (max-width: 920px) {
  .support-notice {
    align-items: flex-start;
    flex-direction: column;
  }

  .support-notice.compact {
    margin-top: 14px;
  }

  .checkin-form {
    grid-template-columns: 1fr;
  }
}


/* AI weekly review */
.ai-review-card {
  display: grid;
  gap: 16px;
  margin: 18px 0 20px;
  padding: 20px;
  border-radius: 26px;
  background:
    radial-gradient(circle at top left, rgba(0,230,255,0.12), transparent 32%),
    linear-gradient(135deg, rgba(255,255,255,0.055), rgba(255,255,255,0.032));
  border: 1px solid rgba(0,230,255,0.14);
}

.ai-review-card h2 {
  margin: 12px 0 0;
  font-size: 22px;
}

.ai-review-card p {
  margin: 8px 0 0;
  color: rgba(255,255,255,0.68);
  line-height: 1.55;
}

.ai-review-result {
  display: grid;
  gap: 12px;
  border-top: 1px solid rgba(255,255,255,0.08);
  padding-top: 16px;
}

.ai-review-result strong {
  color: #fff;
  font-size: 17px;
}

.ai-review-result b {
  display: block;
  color: #D6FF4D;
  font-size: 13px;
  margin-bottom: 6px;
}

.ai-review-result ul {
  margin: 0;
  padding-left: 18px;
  color: rgba(255,255,255,0.72);
  line-height: 1.55;
  font-size: 13px;
}

.ai-review-result em {
  color: rgba(255,255,255,0.56);
  font-size: 12px;
  line-height: 1.5;
}

.ai-review-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ai-review-tags span,
.ai-error {
  border-radius: 999px;
  padding: 8px 11px;
  background: rgba(214,255,77,0.10);
  color: #D6FF4D;
  font-size: 12px;
  font-weight: 900;
}

.ai-error {
  border-radius: 16px;
  background: rgba(255,89,89,0.12);
  color: #ff9f9f;
}


/* Missed training state */
.session-card.missed {
  border-color: rgba(255,184,77,0.24);
  background: rgba(255,184,77,0.07);
}

.missed-button {
  width: fit-content;
  border: 1px solid rgba(255,184,77,0.18);
  background: rgba(255,184,77,0.08);
  color: rgba(255,220,170,0.92);
  border-radius: 14px;
  padding: 10px 12px;
  font-size: 12px;
  font-weight: 950;
  cursor: pointer;
}

.missed-button.active {
  border-color: rgba(255,184,77,0.34);
  background: rgba(255,184,77,0.16);
  color: #FFB84D;
}

.pace-field input:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}



/* Preferred training days */

.training-day-picker {

  display: flex;

  flex-wrap: wrap;

  gap: 8px;

  margin-top: 4px;

}

.training-day-pill {

  border: 1px solid rgba(255,255,255,0.12);

  background: rgba(255,255,255,0.05);

  color: rgba(255,255,255,0.78);

  border-radius: 999px;

  padding: 9px 11px;

  font-size: 12px;

  font-weight: 900;

  cursor: pointer;

}

.training-day-pill.active {

  border-color: rgba(255,122,0,0.55);

  background: rgba(255,122,0,0.16);

  color: #fff;

}

.training-day-pill:disabled {

  opacity: 0.35;

  cursor: not-allowed;

}

.training-day-helper {

  display: block;

  margin-top: 8px;

  color: rgba(255,255,255,0.55);

  font-size: 12px;

}



.trial-notice {
  border-color: rgba(188, 255, 43, 0.28);
  background: rgba(188, 255, 43, 0.08);
}

.trial-expired-card {
  margin: 18px 0;
  padding: 24px;
  border: 1px solid rgba(188, 255, 43, 0.22);
  border-radius: 24px;
  background: rgba(188, 255, 43, 0.06);
}

.trial-expired-card h2 {
  margin: 16px 0 10px;
}

.trial-expired-card p {
  margin: 0;
  color: rgba(255, 255, 255, 0.72);
  line-height: 1.65;
}

/* =========================================================
   TRAININGAPP_IOS_COMPLETE_MOBILE_V2
   FULL APP iOS-style presentation layer for PHONES ONLY.
   Desktop remains untouched, even if the browser window is narrow.
   Business logic, React state, API, D1, payments and training data unchanged.
   ========================================================= */

@media (max-width: 820px) and (hover: none) and (pointer: coarse) {
  :root {
    color-scheme: dark;
    --ios-bg: #050706;
    --ios-surface: rgba(27, 31, 29, 0.82);
    --ios-surface-2: rgba(255, 255, 255, 0.050);
    --ios-surface-3: rgba(255, 255, 255, 0.075);
    --ios-border: rgba(255, 255, 255, 0.075);
    --ios-border-soft: rgba(255, 255, 255, 0.050);
    --ios-text: rgba(255, 255, 255, 0.94);
    --ios-secondary: rgba(255, 255, 255, 0.58);
    --ios-tertiary: rgba(255, 255, 255, 0.39);
    --ios-lime: #D6FF4D;
    --ios-cyan: #59E7FF;
    --ios-danger: #FF6B6B;
    --ios-warning: #FFBE5C;
    --ios-radius-xl: 26px;
    --ios-radius-lg: 21px;
    --ios-radius-md: 16px;
    --ios-radius-sm: 13px;
    --ios-tabbar-height: 72px;
  }

  html,
  body,
  #root {
    min-width: 0 !important;
    width: 100% !important;
    max-width: 100% !important;
    min-height: 100%;
    margin: 0;
    background: var(--ios-bg) !important;
    overflow-x: hidden !important;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }

  body {
    overscroll-behavior-y: none;
    color: var(--ios-text);
    font-family:
      -apple-system,
      BlinkMacSystemFont,
      "SF Pro Display",
      "SF Pro Text",
      Inter,
      system-ui,
      sans-serif !important;
  }

  * {
    box-sizing: border-box;
  }

  button,
  input,
  textarea,
  select {
    font-family:
      -apple-system,
      BlinkMacSystemFont,
      "SF Pro Text",
      Inter,
      system-ui,
      sans-serif !important;
    -webkit-tap-highlight-color: transparent;
  }

  input,
  textarea,
  select {
    font-size: 16px !important;
  }

  button,
  .session-content-button,
  .training-day-pill,
  .nav-button,
  .public-plan-button {
    touch-action: manipulation;
  }

  .page {
    width: 100% !important;
    max-width: 100% !important;
    min-height: 100dvh !important;
    padding:
      max(10px, env(safe-area-inset-top))
      10px
      calc(var(--ios-tabbar-height) + 24px + env(safe-area-inset-bottom)) !important;
    background:
      radial-gradient(circle at 12% -8%, rgba(214,255,77,0.095), transparent 28%),
      radial-gradient(circle at 95% 8%, rgba(89,231,255,0.055), transparent 24%),
      var(--ios-bg) !important;
  }

  .glow {
    opacity: 0.32 !important;
    filter: blur(62px) !important;
    pointer-events: none !important;
  }

  .glow-one {
    top: -110px !important;
    left: -130px !important;
  }

  .glow-two {
    right: -130px !important;
    bottom: 8% !important;
  }

  .layout,
  .public-layout {
    display: block !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .main {
    display: grid !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    gap: 11px !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .sidebar {
    position: relative !important;
    inset: auto !important;
    display: block !important;
    width: 100% !important;
    max-width: 100% !important;
    min-height: 0 !important;
    height: auto !important;
    margin: 0 0 11px !important;
    padding: 13px !important;
    border: 1px solid var(--ios-border) !important;
    border-radius: var(--ios-radius-xl) !important;
    background: rgba(22, 26, 24, 0.76) !important;
    box-shadow:
      0 16px 44px rgba(0,0,0,0.22),
      inset 0 1px 0 rgba(255,255,255,0.035) !important;
    backdrop-filter: blur(28px) saturate(145%) !important;
    -webkit-backdrop-filter: blur(28px) saturate(145%) !important;
    overflow: visible !important;
  }

  .brand-logo-only {
    display: flex !important;
    align-items: center !important;
    min-height: 34px !important;
    margin: 0 !important;
  }

  .brand-logo-image {
    display: block !important;
    width: 154px !important;
    max-width: 54vw !important;
    height: auto !important;
    margin: 0 !important;
    transform: none !important;
  }

  .brand-subtitle {
    margin: 3px 0 11px !important;
    font-size: 9px !important;
    font-weight: 750 !important;
    letter-spacing: 0.11em !important;
    text-transform: uppercase !important;
    color: var(--ios-tertiary) !important;
  }

  .profile-card {
    position: relative !important;
    display: grid !important;
    gap: 3px !important;
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 12px 106px 12px 13px !important;
    border: 1px solid var(--ios-border-soft) !important;
    border-radius: 18px !important;
    background: var(--ios-surface-2) !important;
    box-shadow: none !important;
  }

  .profile-card strong {
    min-width: 0 !important;
    margin: 0 !important;
    font-size: 16px !important;
    line-height: 1.15 !important;
    letter-spacing: -0.025em !important;
    color: var(--ios-text) !important;
  }

  .profile-card span {
    display: block !important;
    min-width: 0 !important;
    max-width: 100% !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
    font-size: 10px !important;
    color: var(--ios-tertiary) !important;
  }

  .profile-card em {
    justify-self: start !important;
    margin: 4px 0 0 !important;
    padding: 4px 8px !important;
    border: 1px solid rgba(214,255,77,0.12) !important;
    border-radius: 999px !important;
    background: rgba(214,255,77,0.075) !important;
    color: var(--ios-lime) !important;
    font-size: 9px !important;
    font-style: normal !important;
    font-weight: 800 !important;
  }

  .mobile-logout-inline {
    position: absolute !important;
    top: 12px !important;
    right: 12px !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: auto !important;
    min-width: 76px !important;
    min-height: 35px !important;
    margin: 0 !important;
    padding: 7px 10px !important;
    border: 1px solid var(--ios-border) !important;
    border-radius: 12px !important;
    background: var(--ios-surface-2) !important;
    color: rgba(255,255,255,0.66) !important;
    font-size: 10px !important;
    font-weight: 750 !important;
  }

  .nav,
  .logout-button {
    display: none !important;
  }

  .support-notice {
    display: grid !important;
    gap: 2px !important;
    margin: 9px 0 0 !important;
    padding: 9px 11px !important;
    border: 1px solid var(--ios-border-soft) !important;
    border-radius: 15px !important;
    background: rgba(255,255,255,0.025) !important;
  }

  .support-notice.compact {
    margin-top: 8px !important;
  }

  .support-notice span,
  .support-notice a {
    font-size: 9px !important;
    line-height: 1.25 !important;
  }

  .support-notice span {
    color: var(--ios-tertiary) !important;
  }

  .support-notice a {
    color: rgba(255,255,255,0.68) !important;
  }

  .card,
  .auth-card,
  .hero-card,
  .ai-review-card,
  .pro-card,
  .pro-insight-card,
  .manual-metrics-panel,
  .connected-panel,
  .notice,
  .empty-state,
  .trial-expired-card,
  .loading-card,
  .strava-review-notice,
  .price-card {
    width: 100% !important;
    min-width: 0 !important;
    max-width: 100% !important;
    border: 1px solid var(--ios-border) !important;
    border-radius: var(--ios-radius-lg) !important;
    background:
      linear-gradient(180deg, rgba(28,32,30,0.89), rgba(15,18,17,0.93)) !important;
    box-shadow:
      0 14px 40px rgba(0,0,0,0.18),
      inset 0 1px 0 rgba(255,255,255,0.026) !important;
    backdrop-filter: blur(22px) saturate(135%) !important;
    -webkit-backdrop-filter: blur(22px) saturate(135%) !important;
  }

  .card,
  .auth-card {
    padding: 17px !important;
  }

  .hero-card,
  .ai-review-card,
  .pro-card,
  .pro-insight-card,
  .manual-metrics-panel,
  .connected-panel,
  .trial-expired-card,
  .loading-card {
    padding: 16px !important;
  }

  .notice,
  .strava-review-notice {
    padding: 12px 13px !important;
  }

  .notice.error,
  .error,
  .ai-error {
    border-color: rgba(255,107,107,0.20) !important;
    background: rgba(255,107,107,0.065) !important;
    color: #FF9A9A !important;
  }

  .trial-notice {
    border-color: rgba(214,255,77,0.15) !important;
    background: rgba(214,255,77,0.055) !important;
  }

  .loading-screen {
    min-height: 100dvh !important;
    padding:
      max(16px, env(safe-area-inset-top))
      12px
      max(16px, env(safe-area-inset-bottom)) !important;
    background: var(--ios-bg) !important;
  }

  .loading-card {
    max-width: 360px !important;
    margin: auto !important;
    text-align: center !important;
  }

  .header {
    display: grid !important;
    gap: 7px !important;
    margin: 0 0 14px !important;
  }

  .header h1,
  .header h2,
  .auth-card h1,
  .card h1,
  .card h2,
  .hero-card h2,
  .pro-card h2,
  .connected-panel h2,
  .trial-expired-card h2 {
    margin-top: 0 !important;
    letter-spacing: -0.045em !important;
    color: var(--ios-text) !important;
  }

  .header h1,
  .auth-card h1 {
    font-size: clamp(28px, 8.6vw, 36px) !important;
    line-height: 1.01 !important;
  }

  .header h2,
  .card h2,
  .hero-card h2,
  .pro-card h2,
  .connected-panel h2,
  .trial-expired-card h2 {
    font-size: 23px !important;
    line-height: 1.06 !important;
  }

  .header p,
  .auth-card > p,
  .hero-card p,
  .pro-card p,
  .connected-panel p,
  .trial-expired-card p,
  .plan-description,
  .public-lead {
    margin-top: 0 !important;
    color: var(--ios-secondary) !important;
    font-size: 13px !important;
    line-height: 1.48 !important;
  }

  .chip,
  .plan-tag,
  .active-week-note {
    display: inline-flex !important;
    align-items: center !important;
    width: fit-content !important;
    min-height: 24px !important;
    padding: 5px 9px !important;
    border-radius: 999px !important;
    font-size: 9px !important;
    font-weight: 850 !important;
    letter-spacing: 0.02em !important;
  }

  .chip.lime,
  .plan-tag {
    border: 1px solid rgba(214,255,77,0.13) !important;
    background: rgba(214,255,77,0.075) !important;
    color: var(--ios-lime) !important;
  }

  .chip.cyan {
    border: 1px solid rgba(89,231,255,0.13) !important;
    background: rgba(89,231,255,0.065) !important;
    color: var(--ios-cyan) !important;
  }

  .metrics-grid,
  .mini-metrics,
  .advanced-metrics-grid {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
    width: 100% !important;
    min-width: 0 !important;
  }

  .stat-card,
  .metric-card {
    min-width: 0 !important;
    min-height: 102px !important;
    padding: 13px !important;
    border: 1px solid var(--ios-border-soft) !important;
    border-radius: 18px !important;
    background: var(--ios-surface-2) !important;
    box-shadow: none !important;
  }

  .stat-card span,
  .metric-card span {
    display: block !important;
    font-size: 9px !important;
    font-weight: 750 !important;
    line-height: 1.2 !important;
    color: var(--ios-tertiary) !important;
  }

  .stat-card strong,
  .metric-card strong {
    display: block !important;
    min-width: 0 !important;
    margin-top: 6px !important;
    font-size: clamp(20px, 6vw, 26px) !important;
    line-height: 1.02 !important;
    letter-spacing: -0.05em !important;
    color: var(--ios-text) !important;
    overflow-wrap: anywhere !important;
  }

  .stat-card em,
  .metric-card em {
    display: block !important;
    margin-top: 6px !important;
    font-size: 9px !important;
    font-style: normal !important;
    line-height: 1.25 !important;
    color: var(--ios-tertiary) !important;
  }

  .split-grid,
  .two-col,
  .pricing-grid {
    display: grid !important;
    grid-template-columns: 1fr !important;
    gap: 9px !important;
    width: 100% !important;
    min-width: 0 !important;
  }

  .hero-card {
    min-height: 0 !important;
  }

  .form,
  .checkin-form {
    display: grid !important;
    width: 100% !important;
    min-width: 0 !important;
    gap: 12px !important;
  }

  .checkin-form {
    grid-template-columns: 1fr !important;
  }

  .field,
  .checkin-field,
  .pace-field,
  .checkin-field-full {
    display: grid !important;
    grid-column: 1 / -1 !important;
    min-width: 0 !important;
    gap: 6px !important;
  }

  .field > span,
  .checkin-field > span,
  .pace-field > span {
    margin-left: 2px !important;
    font-size: 10px !important;
    font-weight: 760 !important;
    color: var(--ios-secondary) !important;
  }

  .field input,
  .field select,
  .field textarea,
  .checkin-field input,
  .checkin-field select,
  .checkin-field textarea,
  .pace-field input {
    width: 100% !important;
    min-width: 0 !important;
    min-height: 50px !important;
    margin: 0 !important;
    padding: 12px 13px !important;
    border: 1px solid var(--ios-border) !important;
    border-radius: 14px !important;
    outline: none !important;
    background: rgba(255,255,255,0.045) !important;
    color: var(--ios-text) !important;
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.022) !important;
  }

  .field textarea,
  .checkin-field textarea {
    min-height: 104px !important;
    resize: vertical !important;
  }

  .field input:focus,
  .field select:focus,
  .field textarea:focus,
  .checkin-field input:focus,
  .checkin-field select:focus,
  .checkin-field textarea:focus,
  .pace-field input:focus {
    border-color: rgba(214,255,77,0.34) !important;
    box-shadow: 0 0 0 3px rgba(214,255,77,0.075) !important;
  }

  .button-row {
    display: grid !important;
    grid-template-columns: 1fr !important;
    gap: 8px !important;
    width: 100% !important;
  }

  .primary-button,
  .ghost-button,
  .public-plan-button,
  .done-button,
  .missed-button {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 100% !important;
    min-width: 0 !important;
    min-height: 50px !important;
    margin: 0 !important;
    padding: 11px 14px !important;
    border-radius: 14px !important;
    font-size: 13px !important;
    font-weight: 850 !important;
    line-height: 1.1 !important;
    letter-spacing: -0.01em !important;
  }

  .primary-button {
    border-color: transparent !important;
    box-shadow: 0 8px 22px rgba(214,255,77,0.09) !important;
  }

  .ghost-button,
  .done-button,
  .missed-button {
    border: 1px solid var(--ios-border) !important;
    background: var(--ios-surface-2) !important;
    color: rgba(255,255,255,0.76) !important;
  }

  .done-button.active {
    border-color: rgba(214,255,77,0.24) !important;
    background: rgba(214,255,77,0.09) !important;
    color: var(--ios-lime) !important;
  }

  .missed-button.active {
    border-color: rgba(255,190,92,0.24) !important;
    background: rgba(255,190,92,0.09) !important;
    color: var(--ios-warning) !important;
  }

  .training-day-picker {
    display: grid !important;
    grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
    gap: 7px !important;
    width: 100% !important;
  }

  .training-day-pill {
    width: 100% !important;
    min-width: 0 !important;
    min-height: 42px !important;
    padding: 8px 5px !important;
    border-radius: 13px !important;
    font-size: 10px !important;
    line-height: 1 !important;
  }

  .training-day-helper {
    display: block !important;
    margin-top: 7px !important;
    color: var(--ios-tertiary) !important;
    font-size: 10px !important;
    line-height: 1.3 !important;
  }

  .week-header {
    display: grid !important;
    grid-template-columns: 1fr !important;
    gap: 13px !important;
    width: 100% !important;
    margin: 0 0 14px !important;
    padding: 1px !important;
  }

  .week-header h2 {
    margin: 0 !important;
    font-size: 30px !important;
    line-height: 1 !important;
    letter-spacing: -0.052em !important;
    color: var(--ios-text) !important;
  }

  .week-header p {
    margin: 6px 0 0 !important;
    color: var(--ios-secondary) !important;
    font-size: 12px !important;
    line-height: 1.35 !important;
  }

  .week-header [data-training-week-range="true"] {
    margin-top: 5px !important;
    font-size: 11px !important;
    color: var(--ios-tertiary) !important;
  }

  .completion-summary {
    display: block !important;
    margin-top: 8px !important;
    font-size: 10px !important;
    color: var(--ios-tertiary) !important;
  }

  .active-week-note {
    margin-top: 7px !important;
    border: 1px solid rgba(89,231,255,0.11) !important;
    background: rgba(89,231,255,0.055) !important;
    color: var(--ios-cyan) !important;
  }

  .week-actions {
    display: grid !important;
    grid-template-columns: 1fr !important;
    gap: 9px !important;
    width: 100% !important;
    min-width: 0 !important;
  }

  .week-actions > strong {
    justify-self: start !important;
    font-size: 34px !important;
    line-height: 1 !important;
    letter-spacing: -0.055em !important;
    color: var(--ios-text) !important;
  }

  .session-list {
    display: grid !important;
    gap: 8px !important;
    width: 100% !important;
  }

  .session-card {
    width: 100% !important;
    min-width: 0 !important;
    overflow: hidden !important;
    border: 1px solid var(--ios-border-soft) !important;
    border-radius: 19px !important;
    background: rgba(255,255,255,0.040) !important;
    box-shadow: none !important;
  }

  .session-card.completed {
    border-color: rgba(214,255,77,0.13) !important;
    background: rgba(214,255,77,0.047) !important;
  }

  .session-card.missed {
    border-color: rgba(255,190,92,0.13) !important;
    background: rgba(255,190,92,0.047) !important;
  }

  .session-content-button {
    display: block !important;
    width: 100% !important;
    min-width: 0 !important;
    padding: 14px !important;
    text-align: left !important;
    background: transparent !important;
  }

  .session-top {
    display: flex !important;
    align-items: flex-start !important;
    justify-content: space-between !important;
    gap: 8px !important;
  }

  .session-top span {
    min-width: 0 !important;
    font-size: 11px !important;
    font-weight: 850 !important;
    color: rgba(255,255,255,0.72) !important;
  }

  .session-top em {
    flex: 0 0 auto !important;
    padding: 5px 8px !important;
    border-radius: 999px !important;
    font-size: 9px !important;
    font-style: normal !important;
  }

  .session-content-button h3 {
    margin: 11px 0 5px !important;
    font-size: 18px !important;
    line-height: 1.08 !important;
    letter-spacing: -0.03em !important;
    color: var(--ios-text) !important;
  }

  .session-content-button p {
    margin: 0 !important;
    font-size: 11px !important;
    line-height: 1.45 !important;
    color: var(--ios-secondary) !important;
  }

  .session-tracking-row {
    display: grid !important;
    grid-template-columns: 1fr 1fr !important;
    gap: 7px !important;
    width: 100% !important;
    padding: 0 12px 12px !important;
  }

  .session-tracking-row .pace-field {
    grid-column: 1 / -1 !important;
  }

  .ai-review-card,
  .pro-card,
  .pro-insight-card {
    display: grid !important;
    gap: 12px !important;
  }

  .ai-review-card h2,
  .pro-card h2,
  .pro-insight-card h2 {
    margin: 0 !important;
    font-size: 21px !important;
    line-height: 1.08 !important;
    letter-spacing: -0.035em !important;
  }

  .ai-review-result {
    display: grid !important;
    gap: 9px !important;
    width: 100% !important;
  }

  .ai-review-tags {
    display: flex !important;
    flex-wrap: wrap !important;
    gap: 6px !important;
  }

  .connected-panel {
    display: grid !important;
    gap: 11px !important;
  }

  .manual-metrics-panel {
    display: grid !important;
    gap: 12px !important;
  }

  .manual-metrics-head {
    display: grid !important;
    gap: 6px !important;
    margin-bottom: 2px !important;
  }

  .manual-metrics-head h3 {
    margin: 0 !important;
    font-size: 20px !important;
    line-height: 1.08 !important;
    letter-spacing: -0.035em !important;
  }

  .advanced-metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  }

  .pricing-grid {
    grid-template-columns: 1fr !important;
  }

  .price-card,
  .price-card.featured,
  .public-featured-plan {
    position: relative !important;
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 16px !important;
    border: 1px solid var(--ios-border) !important;
    border-radius: 20px !important;
    background: var(--ios-surface-2) !important;
    box-shadow: none !important;
    transform: none !important;
  }

  .price-card.featured,
  .public-featured-plan {
    border-color: rgba(214,255,77,0.18) !important;
    background: rgba(214,255,77,0.047) !important;
  }

  .price-card h3 {
    font-size: 21px !important;
    letter-spacing: -0.035em !important;
  }

  .paypal-box {
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    padding-top: 10px !important;
    overflow: hidden !important;
  }

  .trial-expired-card {
    display: grid !important;
    gap: 11px !important;
    text-align: left !important;
  }

  .empty-state {
    display: grid !important;
    gap: 10px !important;
    text-align: left !important;
  }

  .public-layout {
    min-height: 100dvh !important;
  }

  .public-layout .main {
    min-height: 0 !important;
    gap: 10px !important;
  }

  .auth-card {
    margin: 0 !important;
  }

  .public-hero {
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 19px !important;
    border: 1px solid var(--ios-border) !important;
    border-radius: var(--ios-radius-xl) !important;
    background:
      linear-gradient(180deg, rgba(27,31,29,0.91), rgba(13,16,15,0.95)) !important;
    box-shadow: 0 16px 44px rgba(0,0,0,0.20) !important;
  }

  .public-hero .brand-logo-image {
    width: 205px !important;
    max-width: 70vw !important;
  }

  .public-hero h1 {
    margin: 19px 0 10px !important;
    font-size: clamp(35px, 10.8vw, 49px) !important;
    line-height: 0.98 !important;
    letter-spacing: -0.06em !important;
  }

  .public-actions {
    display: grid !important;
    grid-template-columns: 1fr !important;
    gap: 8px !important;
    width: 100% !important;
    margin-top: 15px !important;
  }

  .public-feature-grid {
    display: grid !important;
    grid-template-columns: 1fr !important;
    gap: 8px !important;
    width: 100% !important;
    margin-top: 14px !important;
  }

  .public-feature-grid > div {
    min-width: 0 !important;
    padding: 14px !important;
    border: 1px solid var(--ios-border-soft) !important;
    border-radius: 18px !important;
    background: rgba(255,255,255,0.035) !important;
  }

  .modal-overlay {
    position: fixed !important;
    inset: 0 !important;
    z-index: 9999 !important;
    display: grid !important;
    place-items: end center !important;
    width: 100vw !important;
    height: 100dvh !important;
    padding: 0 0 env(safe-area-inset-bottom) !important;
    background: rgba(0,0,0,0.58) !important;
    backdrop-filter: blur(10px) !important;
    -webkit-backdrop-filter: blur(10px) !important;
  }

  .modal {
    position: relative !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    max-height: 91dvh !important;
    margin: 0 !important;
    padding: 28px 15px 22px !important;
    overflow-y: auto !important;
    overscroll-behavior: contain !important;
    border: 1px solid var(--ios-border) !important;
    border-left: 0 !important;
    border-right: 0 !important;
    border-bottom: 0 !important;
    border-radius: 30px 30px 0 0 !important;
    background:
      linear-gradient(180deg, rgba(28,32,30,0.985), rgba(10,13,12,0.995)) !important;
    box-shadow: 0 -24px 72px rgba(0,0,0,0.46) !important;
    -webkit-overflow-scrolling: touch !important;
  }

  .modal::before {
    content: "" !important;
    position: absolute !important;
    top: 9px !important;
    left: 50% !important;
    width: 38px !important;
    height: 5px !important;
    transform: translateX(-50%) !important;
    border-radius: 999px !important;
    background: rgba(255,255,255,0.20) !important;
  }

  .modal-header {
    display: flex !important;
    align-items: flex-start !important;
    justify-content: space-between !important;
    gap: 12px !important;
    margin-bottom: 10px !important;
  }

  .modal-header h2 {
    margin: 9px 0 0 !important;
    font-size: 27px !important;
    line-height: 1.03 !important;
    letter-spacing: -0.05em !important;
  }

  .modal-header button {
    flex: 0 0 auto !important;
    width: 36px !important;
    height: 36px !important;
    min-height: 36px !important;
    padding: 0 !important;
    border: 1px solid var(--ios-border) !important;
    border-radius: 50% !important;
    background: var(--ios-surface-3) !important;
    color: rgba(255,255,255,0.72) !important;
  }

  .modal-meta {
    margin: 0 0 12px !important;
    color: var(--ios-secondary) !important;
    font-size: 12px !important;
    line-height: 1.4 !important;
  }

  .detail {
    display: grid !important;
    gap: 6px !important;
    width: 100% !important;
    margin-top: 8px !important;
    padding: 13px !important;
    border: 1px solid var(--ios-border-soft) !important;
    border-radius: 16px !important;
    background: rgba(255,255,255,0.036) !important;
  }

  .detail strong {
    font-size: 9px !important;
    font-weight: 850 !important;
    letter-spacing: 0.08em !important;
    text-transform: uppercase !important;
    color: rgba(214,255,77,0.88) !important;
  }

  .detail p {
    margin: 0 !important;
    font-size: 13px !important;
    line-height: 1.52 !important;
    color: rgba(255,255,255,0.78) !important;
  }

  .mobile-nav {
    position: fixed !important;
    left: 8px !important;
    right: 8px !important;
    bottom: max(7px, env(safe-area-inset-bottom)) !important;
    z-index: 9000 !important;
    display: grid !important;
    grid-template-columns: repeat(6, minmax(0, 1fr)) !important;
    gap: 2px !important;
    width: auto !important;
    min-height: var(--ios-tabbar-height) !important;
    margin: 0 !important;
    padding: 7px 5px 6px !important;
    border: 1px solid rgba(255,255,255,0.085) !important;
    border-radius: 24px !important;
    background: rgba(20,24,22,0.90) !important;
    box-shadow:
      0 17px 46px rgba(0,0,0,0.40),
      inset 0 1px 0 rgba(255,255,255,0.04) !important;
    backdrop-filter: blur(30px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(30px) saturate(150%) !important;
  }

  .mobile-nav button {
    position: relative !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 3px !important;
    min-width: 0 !important;
    min-height: 55px !important;
    margin: 0 !important;
    padding: 4px 1px !important;
    overflow: hidden !important;
    border: 0 !important;
    border-radius: 15px !important;
    background: transparent !important;
    color: rgba(255,255,255,0.42) !important;
    font-size: 8px !important;
    font-weight: 720 !important;
    line-height: 1.08 !important;
    letter-spacing: -0.012em !important;
    text-align: center !important;
    white-space: normal !important;
  }

  .mobile-nav button::before {
    display: block !important;
    height: 19px !important;
    font-size: 18px !important;
    line-height: 19px !important;
    font-weight: 500 !important;
    color: currentColor !important;
  }

  .mobile-nav button:nth-child(1)::before { content: "⌂"; }
  .mobile-nav button:nth-child(2)::before { content: "◎"; }
  .mobile-nav button:nth-child(3)::before { content: "▱"; }
  .mobile-nav button:nth-child(4)::before { content: "⌁"; }
  .mobile-nav button:nth-child(5)::before { content: "◇"; }
  .mobile-nav button:nth-child(6)::before { content: "•••"; font-size: 14px !important; }

  .mobile-nav button.active {
    background: rgba(214,255,77,0.068) !important;
    color: var(--ios-lime) !important;
  }

  @media (max-width: 390px) {
    .page {
      padding-left: 8px !important;
      padding-right: 8px !important;
    }

    .metrics-grid,
    .mini-metrics,
    .advanced-metrics-grid {
      gap: 7px !important;
    }

    .stat-card,
    .metric-card {
      padding: 11px !important;
    }

    .mobile-nav {
      left: 6px !important;
      right: 6px !important;
      padding-left: 3px !important;
      padding-right: 3px !important;
    }

    .mobile-nav button {
      font-size: 7.4px !important;
    }

    .training-day-picker {
      gap: 5px !important;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .session-card,
    .stat-card,
    .metric-card,
    .primary-button,
    .ghost-button,
    .training-day-pill,
    .mobile-nav button {
      transition:
        transform 160ms ease,
        background-color 160ms ease,
        border-color 160ms ease,
        opacity 160ms ease !important;
    }

    .session-card:active,
    .stat-card:active,
    .metric-card:active {
      transform: scale(0.992) !important;
    }

    .mobile-nav button:active,
    .primary-button:active,
    .ghost-button:active {
      transform: scale(0.97) !important;
    }
  }
}

`;