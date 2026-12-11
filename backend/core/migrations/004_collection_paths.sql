CREATE TABLE collections_v4 (
    name TEXT PRIMARY KEY CHECK (length(trim(name)) BETWEEN 1 AND 1000)
);
CREATE TABLE note_collections_v4 (
    note_id TEXT NOT NULL REFERENCES notes(id),
    collection_name TEXT NOT NULL REFERENCES collections_v4(name),
    PRIMARY KEY (note_id, collection_name)
);
INSERT INTO collections_v4 SELECT name FROM collections;
INSERT INTO note_collections_v4 SELECT note_id, collection_name FROM note_collections;
DROP TABLE note_collections;
DROP TABLE collections;
ALTER TABLE collections_v4 RENAME TO collections;
ALTER TABLE note_collections_v4 RENAME TO note_collections;
CREATE INDEX note_collections_name ON note_collections(collection_name);
PRAGMA user_version = 4;
