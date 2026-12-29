import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { applyMigrations } from "./migrate";
import { migrations } from "./migrations/migrations";
import * as schema from "./schema";
import { openNodeDb } from "./testing";

const tables = (db: ReturnType<typeof openNodeDb>) =>
  db
    .all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)
    .map((r) => r.name);

describe("migrations", () => {
  it("apply cleanly on an empty database and create every table", () => {
    const db = openNodeDb();
    expect(tables(db)).toEqual(
      [
        "__drizzle_migrations",
        "exercises",
        "feedback_queue",
        "gym_machines",
        "gyms",
        "outbox",
        "pending_notes",
        "plan_items",
        "plans",
        "profile",
        "sync_issues",
        "sync_state",
        "workout_items",
        "workout_sets",
        "workouts",
      ].sort(),
    );
  });

  it("are idempotent: a second run applies nothing", () => {
    const db = openNodeDb();
    applyMigrations(db);
    const rows = db.all<{ n: number }>(sql`SELECT count(*) AS n FROM __drizzle_migrations`);
    expect(rows[0]?.n).toBe(migrations.length);
  });

  it("keeps existing data when a later run happens on a populated database", () => {
    const db = openNodeDb();
    db.run(sql`INSERT INTO exercises (id, name, muscle_groups, photos, created_at, updated_at) VALUES ('e1','Squat','["QUADS"]','[]','t','t')`);
    applyMigrations(db);
    expect(db.all(sql`SELECT id FROM exercises`)).toEqual([{ id: "e1" }]);
  });

  it("the gyms migration clears the cursor (full snapshot) and keeps unsent changes (#249)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 4)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO outbox (op_id, type, payload, entity, entity_id, created_at) VALUES ('o1','set.add','{}','set','s1','t')`);
    for (const s of migrations[4]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor, initial_pull_at AS at FROM sync_state`)).toEqual([{ cursor: null, at: "t" }]);
    expect(db.all(sql`SELECT op_id AS id FROM outbox`)).toEqual([{ id: "o1" }]);
  });

  it("the plan alternatives migration defaults the column and clears the cursor (#295)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 6)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO plan_items (id, plan_id, exercise_id, order_in_plan) VALUES ('pi1','p1','e1',0)`);
    for (const s of migrations[6]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT alternative_exercise_ids AS a FROM plan_items`)).toEqual([{ a: "[]" }]);
  });

  it("the detailed muscles migration defaults the columns and clears the cursor (#304)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 7)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO exercises (id, name, muscle_groups, created_at, updated_at) VALUES ('e1','x','["CHEST"]','t','t')`);
    for (const s of migrations[7]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT muscles, primary_muscles AS p, equipment, family_id AS f FROM exercises`)).toEqual([
      { muscles: "[]", p: "[]", equipment: null, f: null },
    ]);
  });

  it("the gym machines migration adds the table and item columns and clears the cursor (#304)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 8)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO workout_items (id, workout_id, exercise_id, order_in_workout, created_at, updated_at) VALUES ('i1','w1','e1',1,'t','t')`);
    for (const s of migrations[8]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT gym_machine_id AS m, usual_ratio AS u FROM workout_items`)).toEqual([{ m: null, u: 0 }]);
    expect(db.all(sql`SELECT count(*) AS n FROM gym_machines`)).toEqual([{ n: 0 }]);
  });

  it("the body weights migration adds the profile column and clears the cursor (#304)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 9)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO profile (id, email, first_name, last_name) VALUES ('u1','a@t.pl','A','B')`);
    for (const s of migrations[9]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT body_weights AS b FROM profile`)).toEqual([{ b: null }]);
  });

  it("the superset migration adds nullable columns to both item tables and clears the cursor (#341)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 10)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO plan_items (id, plan_id, exercise_id, order_in_plan) VALUES ('pi1','p1','e1',0)`);
    db.run(sql`INSERT INTO workout_items (id, workout_id, exercise_id, order_in_workout, created_at, updated_at) VALUES ('i1','w1','e1',1,'t','t')`);
    for (const s of migrations[10]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT superset_group AS g FROM plan_items`)).toEqual([{ g: null }]);
    expect(db.all(sql`SELECT superset_group AS g FROM workout_items`)).toEqual([{ g: null }]);
  });

  it("0012 clears the cursor again for builds that ran 0010 before the plan versions (#338)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 12)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    for (const s of migrations[12]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor, initial_pull_at AS at FROM sync_state`)).toEqual([{ cursor: null, at: "t" }]);
  });

  it("0013 adds a nullable plan audience and clears the cursor (#402)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 13)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO plans (id, name, is_public, created_at, updated_at) VALUES ('p1', 'FBW', 1, 't', 't')`);
    for (const s of migrations[13]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT audience FROM plans`)).toEqual([{ audience: null }]);
  });

  it("0016 adds plans.day_optional defaulted to false and clears the cursor (ADR 070)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 16)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO plans (id, name, is_public, created_at, updated_at) VALUES ('p1', 'FBW', 1, 't', 't')`);
    for (const s of migrations[16]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT day_optional AS o FROM plans`)).toEqual([{ o: 0 }]);
  });

  it("0018 adds outside_goal to plans and workouts, false for the rows there are, and clears the cursor (ADR 125)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 18)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO plans (id, name, is_public, created_at, updated_at) VALUES ('p1', 'FBW', 1, 't', 't')`);
    db.run(sql`INSERT INTO workouts (id, user_id, workout_date, status, created_at, updated_at) VALUES ('w1','u1','2026-12-01','COMPLETED','t','t')`);
    for (const s of migrations[18]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT outside_goal AS o FROM plans UNION ALL SELECT outside_goal FROM workouts`)).toEqual([{ o: 0 }, { o: 0 }]);
  });

  it("0019 adds the seconds of a set and the measure of an exercise, empty for the rows there are, and clears the cursor (ADR 128)", () => {
    const db = drizzle(new Database(":memory:"));
    for (const m of migrations.slice(0, 19)) for (const s of m.sql) db.run(sql.raw(s));
    db.run(sql`INSERT INTO sync_state (id, cursor, initial_pull_at) VALUES (1, 'c9', 't')`);
    db.run(sql`INSERT INTO exercises (id, name, muscle_groups, created_at, updated_at) VALUES ('e1','Plank','["ABS"]','t','t')`);
    db.run(sql`INSERT INTO workout_sets (id, item_id, set_number, weight, repetitions, created_at, updated_at) VALUES ('s1','i1',1,'0',45,'t','t')`);
    for (const s of migrations[19]!.sql) db.run(sql.raw(s));
    expect(db.all(sql`SELECT cursor FROM sync_state`)).toEqual([{ cursor: null }]);
    expect(db.all(sql`SELECT timed FROM exercises`)).toEqual([{ timed: 0 }]);
    expect(db.all(sql`SELECT repetitions AS r, duration_seconds AS d FROM workout_sets`)).toEqual([{ r: 45, d: null }]);
  });

  it("upgrades a database of the build on main (0000-0001): rows kept, new columns defaulted", () => {
    const db = drizzle(new Database(":memory:"), { schema });
    applyMigrations(db, migrations.slice(0, 2)); // what main ships, recorded in __drizzle_migrations like on a phone
    db.run(sql`INSERT INTO profile (id, email, first_name, last_name) VALUES ('u1','a@t.pl','A','B')`);
    db.run(sql`INSERT INTO exercises (id, name, muscle_groups, created_at, updated_at) VALUES ('e1','Przysiad','["QUADS"]','t','t')`);
    db.run(sql`INSERT INTO workouts (id, user_id, workout_date, status, created_at, updated_at) VALUES ('w1','u1','2026-12-01','COMPLETED','t','t')`);
    db.run(sql`INSERT INTO workout_items (id, workout_id, exercise_id, order_in_workout, created_at, updated_at) VALUES ('i1','w1','e1',1,'t','t')`);
    db.run(sql`INSERT INTO workout_sets (id, item_id, set_number, weight, repetitions, created_at, updated_at) VALUES ('s1','i1',1,'100',5,'t','t')`);
    applyMigrations(db);
    expect(db.all(sql`SELECT count(*) AS n FROM __drizzle_migrations`)).toEqual([{ n: migrations.length }]);
    expect(db.all(sql`SELECT id, weekly_goals AS goals, default_gym_id AS gym FROM profile`)).toEqual([{ id: "u1", goals: null, gym: null }]);
    expect(db.all(sql`SELECT id, primary_muscle_groups AS p FROM exercises`)).toEqual([{ id: "e1", p: "[]" }]);
    expect(db.all(sql`SELECT id, gym_id AS gym FROM workouts`)).toEqual([{ id: "w1", gym: null }]);
    expect(db.all(sql`SELECT s.id, s.weight FROM workout_sets s JOIN workout_items i ON i.id = s.item_id`)).toEqual([{ id: "s1", weight: "100" }]);
  });
});
