-- WhatsApp platform activity for the CRM's Server & usage page (read-only).
-- Run by deploy/server-info.py inside the WhatsApp database container. Days are India time.
WITH t AS (SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata') AS today)
SELECT json_build_object(
  'dbBytes', pg_database_size(current_database()),
  'contacts', (SELECT count(DISTINCT contact_number) FROM coexistence.chat_history),
  'messagesTotal', (SELECT count(*) FROM coexistence.chat_history WHERE message_type NOT IN ('status', 'reaction')),
  'days', (SELECT coalesce(json_agg(x ORDER BY x.d), '[]') FROM (
      SELECT to_char((h.timestamp AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS d,
             count(*) FILTER (WHERE h.direction = 'incoming')::int AS "in",
             count(*) FILTER (WHERE h.direction = 'outgoing')::int AS "out",
             count(*) FILTER (WHERE h.direction = 'outgoing' AND (h.status = 'failed' OR h.failed_at IS NOT NULL))::int AS failed,
             count(*) FILTER (WHERE h.direction = 'outgoing' AND h.read_at IS NOT NULL)::int AS "read",
             count(DISTINCT h.contact_number)::int AS contacts
        FROM coexistence.chat_history h
       WHERE h.timestamp > now() - interval '7 days' AND h.message_type NOT IN ('status', 'reaction')
       GROUP BY 1) x),
  'businesses', (SELECT coalesce(json_agg(y ORDER BY y.out DESC, y."in" DESC, y.name), '[]') FROM (
      SELECT b.name, b.daily_message_limit AS "limit",
             count(h.id) FILTER (WHERE h.direction = 'incoming')::int AS "in",
             count(h.id) FILTER (WHERE h.direction = 'outgoing')::int AS "out",
             count(h.id) FILTER (WHERE h.direction = 'outgoing' AND (h.status = 'failed' OR h.failed_at IS NOT NULL))::int AS failed
        FROM coexistence.businesses b
        LEFT JOIN coexistence.chat_history h ON h.business_id = b.id AND h.timestamp >= (SELECT today FROM t)
             AND h.message_type NOT IN ('status', 'reaction')
       WHERE b.deleted_at IS NULL
       GROUP BY b.id, b.name, b.daily_message_limit) y),
  'automationsToday', (SELECT coalesce(json_object_agg(status, n), '{}') FROM (
      SELECT coalesce(status, 'unknown') AS status, count(*)::int AS n FROM coexistence.automation_executions
       WHERE created_at >= (SELECT today FROM t) GROUP BY 1) z),
  'broadcastsToday', (SELECT coalesce(json_object_agg(status, n), '{}') FROM (
      SELECT coalesce(status, 'unknown') AS status, count(*)::int AS n FROM coexistence.broadcast_logs
       WHERE sent_at >= (SELECT today FROM t) GROUP BY 1) w)
);
