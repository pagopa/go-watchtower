-- The bulk ignore dialog saved the whole form ({"ignoreDetails": {...}}) instead of its content.
-- Move the nested values up one level. Values already at the top level were entered later, so they win.
UPDATE "alarm_analyses"
SET "ignore_details" = ("ignore_details" -> 'ignoreDetails') || ("ignore_details" - 'ignoreDetails')
WHERE jsonb_typeof("ignore_details" -> 'ignoreDetails') = 'object';
