// Local only. Exercises the real Worker using in-memory SQLite and synthetic sessions.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const root = path.join(__dirname, "..");
const api = path.join(root, "api");
const ts = require(path.join(api, "node_modules/typescript"));
const build = fs.mkdtempSync(path.join(os.tmpdir(), "trainingapp-master50-"));

async function run() {
  fs.symlinkSync(path.join(api, "node_modules"), path.join(build, "node_modules"), "dir");
  const sources = fs.readdirSync(path.join(api, "src"))
    .filter(file => file.endsWith(".ts"))
    .map(file => path.join(api, "src", file));
  sources.push(path.join(root, "app/src/master50-routing.ts"));
  for (const file of sources) {
    const input = fs.readFileSync(file, "utf8");
    const output = ts.transpileModule(input, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    fs.writeFileSync(path.join(build, path.basename(file, ".ts") + ".js"), output.outputText);
  }

  const { getMaster50Entry, isMaster50Enabled } = require(path.join(build, "master50-routing.js"));
  assert.equal(isMaster50Enabled("app.trainingapp.run"), true);
  assert.equal(isMaster50Enabled("trainingapp-mvp.pages.dev"), false);
  assert.equal(isMaster50Enabled("localhost", "1"), true);
  assert.equal(isMaster50Enabled("app.trainingapp.run", "0"), false);
  assert.equal(getMaster50Entry("/register/master50/", true), "register");
  assert.equal(getMaster50Entry("/onboarding/master50", true), "login");
  assert.equal(getMaster50Entry("/register/master50", false), null);
  assert.equal(getMaster50Entry("/register/master50-other", true), null);
  assert.equal(getMaster50Entry("/", true), null);

  const worker = require(path.join(build, "index.js")).default;
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT,
      password_hash TEXT, auth_provider TEXT, is_active INTEGER, created_at TEXT, updated_at TEXT);
    CREATE TABLE user_sessions (
      id TEXT PRIMARY KEY, user_id TEXT, token_hash TEXT, expires_at TEXT, revoked_at TEXT,
      created_at TEXT, user_agent TEXT, ip_address TEXT
    );
    CREATE TABLE user_entitlements (
      id TEXT PRIMARY KEY, user_id TEXT UNIQUE, has_active_membership INTEGER,
      can_generate_base_plan INTEGER, can_connect_strava INTEGER, can_use_strava_metrics INTEGER,
      can_generate_advanced_plan INTEGER, can_regenerate_with_history INTEGER,
      can_use_premium_planning INTEGER, source_plan_code TEXT, updated_at TEXT
    );
    CREATE TABLE training_plans (id TEXT PRIMARY KEY, user_id TEXT);
    CREATE TABLE memberships (id TEXT PRIMARY KEY, user_id TEXT, status TEXT);
    INSERT INTO users (id, email, name) VALUES ('u1','runner1@example.test','Ana'), ('u2','runner2@example.test','Luis');
    INSERT INTO training_plans VALUES ('standard','u1');
    INSERT INTO memberships VALUES ('existing','u1','active');
  `);
  sqlite.exec(fs.readFileSync(path.join(root, "sql/trial_performance_14d_50.sql"), "utf8"));
  const migration = fs.readFileSync(path.join(api, "migrations/2026-12-master50-profile.sql"), "utf8");
  sqlite.exec(migration);
  sqlite.exec(migration);

  const sessionSecret = "test-session-secret";
  function addSession(token, userId, years, revokedAt = null) {
    const expires = new Date();
    expires.setFullYear(expires.getFullYear() + years);
    const hash = createHash("sha256").update(`${token}:${sessionSecret}`).digest("base64");
    sqlite.prepare("INSERT INTO user_sessions (id, user_id, token_hash, expires_at, revoked_at) VALUES (?, ?, ?, ?, ?)")
      .run(token, userId, hash, expires.toISOString(), revokedAt);
  }
  addSession("u1-session", "u1", 1);
  addSession("u2-session", "u2", 1);
  addSession("expired", "u1", -1);
  addSession("revoked", "u1", 1, new Date().toISOString());

  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        async first() { return statement.get() || null; },
        bind(...args) {
          return {
            async first() { return statement.get(...args) || null; },
            async run() { return statement.run(...args); },
            execute() {
              return statement.columns().length
                ? { results: statement.all(...args) }
                : { meta: statement.run(...args) };
            },
          };
        },
      };
    },
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map(statement => statement.execute());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };

  async function request(token, body) {
    const headers = { "Content-Type": "application/json", Origin: "https://app.trainingapp.run" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await worker.fetch(new Request("https://app.trainingapp.run/api/master50/profile", {
      method: body === undefined ? "GET" : "POST",
      headers,
      ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
    }), { DB: db, SESSION_SECRET: sessionSecret });
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    return { status: response.status, ...(await response.json()) };
  }

  const profile = { ageBand: "60-69", experience: "returning", goal: "10k", daysPerWeek: 3 };
  for (const token of [undefined, "expired", "revoked"]) {
    assert.equal((await request(token)).status, 401);
    assert.equal((await request(token, profile)).status, 401);
  }
  assert.equal((await request("u1-session")).profile, null);
  assert.equal((await request("u1-session", { ...profile, ageBand: "40-49" })).status, 400);
  assert.equal((await request("u1-session", { ...profile, daysPerWeek: "3" })).status, 400);
  assert.equal((await request("u1-session", "{")).status, 400);
  assert.deepEqual((await request("u1-session", { ...profile, userId: "u2", status: "activated" })).profile, profile);
  assert.equal((await request("u2-session")).profile, null);
  assert.deepEqual((await request("u1-session")).profile, profile);

  const changed = { ...profile, goal: "half", daysPerWeek: 4 };
  const retries = await Promise.all([request("u1-session", changed), request("u1-session", changed)]);
  assert.ok(retries.every(response => response.status === 200));
  assert.deepEqual((await request("u1-session")).profile, changed);
  assert.equal(sqlite.prepare("SELECT count(*) AS total FROM master50_profiles").get().total, 1);
  assert.equal(sqlite.prepare("SELECT id FROM training_plans WHERE user_id = ?").get("u1").id, "standard");
  assert.equal(sqlite.prepare("SELECT status FROM memberships WHERE user_id = ?").get("u1").status, "active");

  async function register(details) {
    const response = await worker.fetch(new Request("https://app.trainingapp.run/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://app.trainingapp.run" },
      body: JSON.stringify({ name: "Atleta de prueba", password: "contraseña-de-prueba", deviceId: "same-test-device", ...details }),
    }), { DB: db, SESSION_SECRET: sessionSecret });
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    return data;
  }

  const senior = await register({ email: "master@example.test", registrationSource: "master50" });
  assert.equal(senior.trial, null);
  assert.equal((await request(senior.token, profile)).status, 200);
  assert.equal(sqlite.prepare("SELECT count(*) AS total FROM user_trials").get().total, 0);
  const general = await register({ email: "general@example.test" });
  assert.equal(general.trial.status, "active");
  assert.equal(sqlite.prepare("SELECT trials_started FROM trial_campaigns").get().trials_started, 1);

  sqlite.close();
  console.log("Master 50+ OK: enlaces, migración, sesiones, validación, titularidad y reintento.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => fs.rmSync(build, { recursive: true, force: true }));
