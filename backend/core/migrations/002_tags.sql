CREATE TABLE tags (
    name TEXT PRIMARY KEY CHECK (length(trim(name)) BETWEEN 1 AND 80)
);
INSERT OR IGNORE INTO tags(name)
SELECT DISTINCT trim(tag.value)
FROM notes, json_each(notes.payload, '$.tags') AS tag
WHERE length(trim(tag.value)) BETWEEN 1 AND 80;
PRAGMA user_version = 2;
