ANALYZE "Project";
ANALYZE "ProjectMember";
ANALYZE "Task";
ANALYZE "Notification";

SELECT '=== PROJECTS QUERY ===';
EXPLAIN (ANALYZE, BUFFERS)
SELECT p.*
FROM "Project" p
WHERE EXISTS (
    SELECT 1 FROM "ProjectMember" pm
    WHERE pm."projectId" = p.id AND pm."userId" = 1
)
AND p.status = 'ACTIVE'
ORDER BY p."updatedAt" DESC
LIMIT 10 OFFSET 0;

SELECT '=== TASKS QUERY ===';
EXPLAIN (ANALYZE, BUFFERS)
SELECT t.*
FROM "Task" t
WHERE t."projectId" = 1
  AND t.status = 'TODO'
ORDER BY t."createdAt" DESC
LIMIT 10 OFFSET 0;

SELECT '=== NOTIFICATIONS QUERY ===';
EXPLAIN (ANALYZE, BUFFERS)
SELECT n.*
FROM "Notification" n
WHERE n."userId" = 1
ORDER BY n."createdAt" DESC
LIMIT 20 OFFSET 0;

SELECT '=== INDEXES ===';
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename IN ('Project', 'ProjectMember', 'Task', 'Notification')
ORDER BY tablename, indexname;
