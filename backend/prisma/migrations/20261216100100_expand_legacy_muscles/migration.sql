-- ADR 029, second step: expand the legacy-only groups in the detailed fields (new enum values are usable now).
CREATE FUNCTION pg_temp.from_legacy(g "MuscleGroup"[]) RETURNS "MuscleGroup"[] LANGUAGE sql AS $$
  SELECT COALESCE(array_agg(m ORDER BY ord, sub), ARRAY[]::"MuscleGroup"[]) FROM (
    SELECT DISTINCT ON (m) m, ord, sub FROM (
      SELECT x.ord, e.sub, e.m
      FROM unnest(g) WITH ORDINALITY AS x(v, ord)
      CROSS JOIN LATERAL unnest(CASE x.v
        WHEN 'BACK' THEN ARRAY['LATS', 'MIDDLE_BACK']::"MuscleGroup"[]
        WHEN 'SHOULDERS' THEN ARRAY['FRONT_DELTS', 'SIDE_DELTS', 'REAR_DELTS']::"MuscleGroup"[]
        ELSE ARRAY[x.v] END) WITH ORDINALITY AS e(m, sub)
    ) t ORDER BY m, ord, sub
  ) u
$$;

UPDATE "exercises" SET
  "muscles" = pg_temp.from_legacy("muscles"),
  "primaryMuscles" = pg_temp.from_legacy("primaryMuscles")
WHERE 'BACK' = ANY("muscles") OR 'SHOULDERS' = ANY("muscles");
