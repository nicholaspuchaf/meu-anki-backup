CREATE TABLE collections (
    name TEXT PRIMARY KEY CHECK (length(trim(name)) BETWEEN 1 AND 100)
);
CREATE TABLE note_collections (
    note_id TEXT NOT NULL REFERENCES notes(id),
    collection_name TEXT NOT NULL REFERENCES collections(name),
    PRIMARY KEY (note_id, collection_name)
);
CREATE INDEX note_collections_name ON note_collections(collection_name);

INSERT OR IGNORE INTO collections(name)
SELECT DISTINCT trim(item.value)
FROM notes, json_each(
    CASE WHEN json_type(notes.payload, '$.collections') = 'array'
    THEN json_extract(notes.payload, '$.collections')
    ELSE json_array(notes.collection) END
) AS item
WHERE length(trim(item.value)) BETWEEN 1 AND 100;

INSERT OR IGNORE INTO note_collections(note_id, collection_name)
SELECT notes.id, trim(item.value)
FROM notes, json_each(
    CASE WHEN json_type(notes.payload, '$.collections') = 'array'
    THEN json_extract(notes.payload, '$.collections')
    ELSE json_array(notes.collection) END
) AS item
WHERE length(trim(item.value)) BETWEEN 1 AND 100;
PRAGMA user_version = 3;
