const ageBands = ["50-59", "60-69", "70-79", "80+"] as const;
const experiences = ["starting", "returning", "regular"] as const;
const goals = ["fitness", "5k", "10k", "half", "marathon"] as const;

type Master50Profile = {
  ageBand: typeof ageBands[number];
  experience: typeof experiences[number];
  goal: typeof goals[number];
  daysPerWeek: number;
};

function isOneOf<T extends string>(value: unknown, choices: readonly T[]): value is T {
  return typeof value === "string" && choices.some(choice => choice === value);
}

export function parseMaster50Profile(body: unknown): Master50Profile | null {
  if (!body || typeof body !== "object") return null;

  const { ageBand, experience, goal, daysPerWeek } = body as Record<string, unknown>;
  if (
    !isOneOf(ageBand, ageBands) ||
    !isOneOf(experience, experiences) ||
    !isOneOf(goal, goals) ||
    typeof daysPerWeek !== "number" ||
    !Number.isInteger(daysPerWeek) ||
    daysPerWeek < 1 || daysPerWeek > 7
  ) {
    return null;
  }

  return { ageBand, experience, goal, daysPerWeek };
}

const profileColumns = `
  age_band as ageBand, experience, goal, days_per_week as daysPerWeek
`;

export async function readMaster50Profile(db: D1Database, userId: string) {
  return db.prepare(`select ${profileColumns} from master50_profiles where user_id = ?1`)
    .bind(userId)
    .first<Master50Profile>();
}

export async function saveMaster50Profile(db: D1Database, userId: string, profile: Master50Profile) {
  await db.prepare(`
    insert into master50_profiles (user_id, age_band, experience, goal, days_per_week)
    values (?1, ?2, ?3, ?4, ?5)
    on conflict(user_id) do update set
      age_band = excluded.age_band,
      experience = excluded.experience,
      goal = excluded.goal,
      days_per_week = excluded.days_per_week,
      updated_at = CURRENT_TIMESTAMP
  `).bind(userId, profile.ageBand, profile.experience, profile.goal, profile.daysPerWeek).run();
}
