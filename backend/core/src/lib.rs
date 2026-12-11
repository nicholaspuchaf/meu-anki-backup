pub mod flashcard_tools;

use chrono::{DateTime, Utc};
use rusqlite::{params, Connection, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    path::Path,
    time::Duration,
};

pub type Result<T> = std::result::Result<T, String>;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Note {
    pub id: String,
    pub kind: NoteKind,
    pub title: String,
    pub prompt: String,
    pub answer: String,
    pub css: String,
    pub tags: Vec<String>,
    #[serde(default)]
    pub collection: String,
    #[serde(default)]
    pub collections: Option<Vec<String>>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum NoteKind {
    Basic,
    Cloze,
    Error,
    Html,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Schedule {
    pub due: DateTime<Utc>,
    pub stability: f64,
    pub difficulty: f64,
    pub elapsed_days: f64,
    pub scheduled_days: f64,
    pub learning_steps: u32,
    pub reps: u32,
    pub lapses: u32,
    pub state: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_review: Option<DateTime<Utc>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Card {
    pub id: String,
    pub note_id: String,
    pub variant: String,
    pub schedule: Schedule,
    pub suspended: bool,
    #[serde(default)]
    pub retired: bool,
    #[serde(default)]
    pub needs_improvement: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Review {
    pub id: String,
    pub card_id: String,
    pub reviewed_at: DateTime<Utc>,
    pub rating: u8,
    pub before: Schedule,
    pub after: Schedule,
    pub scheduler: String,
    pub parameters: serde_json::Map<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Library {
    pub version: u32,
    pub revision: u64,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub collections: Vec<String>,
    pub notes: Vec<Note>,
    pub cards: Vec<Card>,
    pub reviews: Vec<Review>,
}

impl Default for Library {
    fn default() -> Self {
        Self {
            version: 1,
            revision: 0,
            tags: vec![],
            collections: vec![],
            notes: vec![],
            cards: vec![],
            reviews: vec![],
        }
    }
}

fn check_schedule(schedule: &Schedule) -> Result<()> {
    if schedule.state > 3
        || [
            schedule.stability,
            schedule.difficulty,
            schedule.elapsed_days,
            schedule.scheduled_days,
        ]
        .iter()
        .any(|number| !number.is_finite() || *number < 0.0)
    {
        return Err("Estado de revisão inválido.".into());
    }
    Ok(())
}

fn normalize_tags(library: &mut Library) {
    let mut names = HashMap::new();
    let mut tags = vec![];
    for tag in library
        .tags
        .iter()
        .chain(library.notes.iter().flat_map(|note| note.tags.iter()))
    {
        let name = tag.trim().to_string();
        let key = name.to_lowercase();
        if let std::collections::hash_map::Entry::Vacant(entry) = names.entry(key) {
            entry.insert(name.clone());
            tags.push(name);
        }
    }
    library.tags = tags;
    for note in &mut library.notes {
        let mut seen = HashSet::new();
        note.tags = note
            .tags
            .iter()
            .filter_map(|tag| {
                let key = tag.trim().to_lowercase();
                if seen.insert(key.clone()) {
                    names.get(&key).cloned()
                } else {
                    None
                }
            })
            .collect();
    }
}

fn normalize_collection_path(value: &str) -> Result<String> {
    let segments: Vec<_> = value.split('/').map(str::trim).collect();
    if value.chars().count() > 1000
        || segments.iter().any(|name| {
            name.is_empty() || *name == "." || *name == ".." || name.chars().count() > 100
        })
    {
        return Err("Caminho de coleção inválido.".into());
    }
    Ok(segments.join("/"))
}

fn normalize_collections(library: &mut Library) -> Result<()> {
    for note in &mut library.notes {
        if note.collections.is_none() {
            note.collections = Some(if note.collection.trim().is_empty() {
                vec![]
            } else {
                vec![note.collection.clone()]
            });
        }
    }
    let mut names = HashMap::new();
    let mut registry = vec![];
    for value in library.collections.iter().chain(
        library
            .notes
            .iter()
            .flat_map(|note| note.collections.as_deref().unwrap_or_default()),
    ) {
        let normalized = normalize_collection_path(value)?;
        let mut prefix = String::new();
        for segment in normalized.split('/') {
            let path = if prefix.is_empty() {
                segment.to_string()
            } else {
                format!("{prefix}/{segment}")
            };
            let key = path.to_lowercase();
            if let std::collections::hash_map::Entry::Vacant(entry) = names.entry(key.clone()) {
                entry.insert(path.clone());
                registry.push(path);
            }
            prefix = names[&key].clone();
        }
    }
    library.collections = registry;
    for note in &mut library.notes {
        let mut seen = HashSet::new();
        let mut memberships = vec![];
        for name in note.collections.as_deref().unwrap_or_default() {
            let key = normalize_collection_path(name)?.to_lowercase();
            if seen.insert(key.clone()) {
                memberships.push(names[&key].clone());
            }
        }
        note.collection = memberships.first().cloned().unwrap_or_default();
        note.collections = Some(memberships);
    }
    Ok(())
}

pub fn validate(library: &Library) -> Result<()> {
    if library.version != 1 || library.revision > i64::MAX as u64 {
        return Err("Versão ou revisão da biblioteca não suportada.".into());
    }
    let mut tag_names = HashSet::new();
    for tag in &library.tags {
        if tag.trim().is_empty()
            || tag.chars().count() > 80
            || !tag_names.insert(tag.trim().to_lowercase())
        {
            return Err("Tag inválida ou duplicada.".into());
        }
    }
    let mut collection_names = HashSet::new();
    for name in &library.collections {
        if name.trim().is_empty()
            || normalize_collection_path(name).is_err()
            || !collection_names.insert(name.trim().to_lowercase())
        {
            return Err("Coleção inválida ou duplicada.".into());
        }
    }
    let mut note_ids = HashSet::new();
    for note in &library.notes {
        if note.id.is_empty()
            || !note_ids.insert(&note.id)
            || note.title.trim().is_empty()
            || note.title.chars().count() > 200
            || note.prompt.trim().is_empty()
            || note.prompt.chars().count() > 100_000
            || note.answer.chars().count() > 100_000
            || note.css.chars().count() > 20_000
            || note.collection.chars().count() > 1000
            || note.collections.as_ref().is_some_and(|names| {
                names.len() > 100
                    || names
                        .iter()
                        .any(|name| normalize_collection_path(name).is_err())
            })
            || note.tags.len() > 100
            || note
                .tags
                .iter()
                .any(|tag| tag.is_empty() || tag.chars().count() > 80)
        {
            return Err("Nota inválida ou identificador duplicado.".into());
        }
    }
    let mut card_ids = HashSet::new();
    for card in &library.cards {
        if !card_ids.insert(&card.id)
            || !note_ids.contains(&card.note_id)
            || card.id != format!("{}:{}", card.note_id, card.variant)
        {
            return Err("Cartão sem nota correspondente ou identificador inválido.".into());
        }
        check_schedule(&card.schedule)?;
    }
    let mut review_ids = HashSet::new();
    for review in &library.reviews {
        if review.id.is_empty()
            || !review_ids.insert(&review.id)
            || !card_ids.contains(&review.card_id)
            || !(1..=4).contains(&review.rating)
            || review.scheduler != "ts-fsrs@5.4.2"
        {
            return Err("Revisão inválida ou sem cartão correspondente.".into());
        }
        check_schedule(&review.before)?;
        check_schedule(&review.after)?;
    }
    Ok(())
}

pub struct Store {
    connection: Connection,
}

impl Store {
    pub fn open(path: impl AsRef<Path>) -> Result<Self> {
        let mut connection = Connection::open(path).map_err(|error| error.to_string())?;
        connection
            .busy_timeout(Duration::from_secs(5))
            .map_err(|error| error.to_string())?;
        connection
            .pragma_update(None, "foreign_keys", true)
            .map_err(|error| error.to_string())?;
        let version: u32 = connection
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .map_err(|error| error.to_string())?;
        if version > 4 {
            return Err("O banco foi criado por uma versão mais recente do aplicativo.".into());
        }
        if version < 4 {
            let tx = connection
                .transaction()
                .map_err(|error| error.to_string())?;
            if version < 1 {
                tx.execute_batch(include_str!("../migrations/001_initial.sql"))
                    .map_err(|error| error.to_string())?;
            }
            if version < 2 {
                tx.execute_batch(include_str!("../migrations/002_tags.sql"))
                    .map_err(|error| error.to_string())?;
            }
            if version < 3 {
                tx.execute_batch(include_str!("../migrations/003_collections.sql"))
                    .map_err(|error| error.to_string())?;
            }
            tx.execute_batch(include_str!("../migrations/004_collection_paths.sql"))
                .map_err(|error| error.to_string())?;
            tx.commit().map_err(|error| error.to_string())?;
        }
        Ok(Self { connection })
    }

    pub fn load(&mut self) -> Result<Library> {
        let tx = self
            .connection
            .transaction()
            .map_err(|error| error.to_string())?;
        let library = load_from(&tx)?;
        tx.commit().map_err(|error| error.to_string())?;
        Ok(library)
    }

    pub fn save(&mut self, expected_revision: u64, mut library: Library) -> Result<Library> {
        // Legacy clients/backups may not yet include the independent registry.
        normalize_tags(&mut library);
        normalize_collections(&mut library)?;
        validate(&library)?;
        if expected_revision.checked_add(1) != Some(library.revision) {
            return Err("Número de revisão inválido.".into());
        }
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(|error| error.to_string())?;
        let previous = load_from(&tx)?;
        if previous.revision != expected_revision {
            return Err("A biblioteca mudou em outra janela. Recarregue antes de salvar.".into());
        }
        tx.execute("DELETE FROM tags", [])
            .map_err(|error| error.to_string())?;
        for tag in &library.tags {
            tx.execute("INSERT INTO tags(name) VALUES(?1)", [tag])
                .map_err(|error| error.to_string())?;
        }
        tx.execute("DELETE FROM note_collections", [])
            .map_err(|error| error.to_string())?;
        tx.execute("DELETE FROM collections", [])
            .map_err(|error| error.to_string())?;
        for name in &library.collections {
            tx.execute("INSERT INTO collections(name) VALUES(?1)", [name])
                .map_err(|error| error.to_string())?;
        }
        // Store entities separately; unchanged payloads are not rewritten.
        for note in &library.notes {
            tx.execute("INSERT INTO notes(id,title,collection,payload) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET title=excluded.title,collection=excluded.collection,payload=excluded.payload WHERE notes.payload != excluded.payload",
                params![note.id, note.title, note.collection, json(note)?]).map_err(|error| error.to_string())?;
            for name in note.collections.as_deref().unwrap_or_default() {
                tx.execute(
                    "INSERT INTO note_collections(note_id,collection_name) VALUES(?1,?2)",
                    params![note.id, name],
                )
                .map_err(|error| error.to_string())?;
            }
        }
        for card in &library.cards {
            tx.execute("INSERT INTO cards(id,note_id,due,suspended,payload) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(id) DO UPDATE SET note_id=excluded.note_id,due=excluded.due,suspended=excluded.suspended,payload=excluded.payload WHERE cards.payload != excluded.payload",
                params![card.id, card.note_id, card.schedule.due.to_rfc3339_opts(chrono::SecondsFormat::Millis, true), card.suspended, json(card)?]).map_err(|error| error.to_string())?;
        }
        for review in &library.reviews {
            tx.execute("INSERT INTO reviews(id,card_id,reviewed_at,payload) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET card_id=excluded.card_id,reviewed_at=excluded.reviewed_at,payload=excluded.payload WHERE reviews.payload != excluded.payload",
                params![review.id, review.card_id, review.reviewed_at.to_rfc3339(), json(review)?]).map_err(|error| error.to_string())?;
        }
        remove_missing(
            &tx,
            "reviews",
            previous.reviews.iter().map(|item| &item.id),
            library.reviews.iter().map(|item| &item.id),
        )?;
        remove_missing(
            &tx,
            "cards",
            previous.cards.iter().map(|item| &item.id),
            library.cards.iter().map(|item| &item.id),
        )?;
        remove_missing(
            &tx,
            "notes",
            previous.notes.iter().map(|item| &item.id),
            library.notes.iter().map(|item| &item.id),
        )?;
        tx.execute(
            "UPDATE metadata SET revision=?1 WHERE id=1",
            [library.revision as i64],
        )
        .map_err(|error| error.to_string())?;
        tx.commit().map_err(|error| error.to_string())?;
        Ok(library)
    }
}

fn json(value: &impl Serialize) -> Result<String> {
    serde_json::to_string(value).map_err(|error| error.to_string())
}

fn remove_missing<'a>(
    connection: &Connection,
    table: &str,
    old: impl Iterator<Item = &'a String>,
    new: impl Iterator<Item = &'a String>,
) -> Result<()> {
    let keep: HashSet<_> = new.collect();
    // Table names originate only from the three static calls above, never IPC/user input.
    let mut statement = connection
        .prepare(&format!("DELETE FROM {table} WHERE id=?1"))
        .map_err(|error| error.to_string())?;
    for id in old.filter(|id| !keep.contains(id)) {
        statement.execute([id]).map_err(|error| error.to_string())?;
    }
    Ok(())
}

fn read_entities<T: for<'de> Deserialize<'de>>(
    connection: &Connection,
    sql: &str,
) -> Result<Vec<T>> {
    let mut statement = connection.prepare(sql).map_err(|error| error.to_string())?;
    let rows = statement
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|error| error.to_string())?;
    rows.map(|row| {
        serde_json::from_str(&row.map_err(|error| error.to_string())?)
            .map_err(|error| error.to_string())
    })
    .collect()
}

fn load_from(connection: &Connection) -> Result<Library> {
    let revision: u64 = connection
        .query_row("SELECT revision FROM metadata WHERE id=1", [], |row| {
            row.get(0)
        })
        .map_err(|error| error.to_string())?;
    let mut library = Library {
        version: 1,
        revision,
        collections: {
            let mut statement = connection
                .prepare("SELECT name FROM collections ORDER BY name")
                .map_err(|error| error.to_string())?;
            let rows = statement
                .query_map([], |row| row.get::<_, String>(0))
                .map_err(|error| error.to_string())?;
            rows.collect::<std::result::Result<Vec<_>, _>>()
                .map_err(|error| error.to_string())?
        },
        tags: {
            let mut statement = connection
                .prepare("SELECT name FROM tags ORDER BY name")
                .map_err(|error| error.to_string())?;
            let rows = statement
                .query_map([], |row| row.get::<_, String>(0))
                .map_err(|error| error.to_string())?;
            rows.collect::<std::result::Result<Vec<_>, _>>()
                .map_err(|error| error.to_string())?
        },
        notes: read_entities(connection, "SELECT payload FROM notes ORDER BY id")?,
        cards: read_entities(connection, "SELECT payload FROM cards ORDER BY id")?,
        reviews: read_entities(
            connection,
            "SELECT payload FROM reviews ORDER BY reviewed_at,id",
        )?,
    };
    normalize_tags(&mut library);
    normalize_collections(&mut library)?;
    validate(&library)?;
    Ok(library)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> Library {
        serde_json::from_str(include_str!("../../../fixtures/library.json")).unwrap()
    }

    #[test]
    fn saves_content_and_review_in_one_transaction() {
        let mut store = Store::open(":memory:").unwrap();
        assert_eq!(store.load().unwrap(), Library::default());
        let library = fixture();
        store.save(0, library.clone()).unwrap();
        assert_eq!(store.load().unwrap(), library);
        assert!(store
            .save(0, fixture())
            .unwrap_err()
            .contains("outra janela"));
        assert_eq!(store.load().unwrap(), fixture());
    }

    #[test]
    fn invalid_reference_does_not_change_database() {
        let mut store = Store::open(":memory:").unwrap();
        let mut invalid = fixture();
        invalid.cards[0].note_id = "missing".into();
        assert!(store.save(0, invalid).is_err());
        assert_eq!(store.load().unwrap(), Library::default());
    }

    #[test]
    fn persists_card_status_without_changing_schedule_or_review_history() {
        let mut store = Store::open(":memory:").unwrap();
        let original = fixture();
        assert!(!original.cards[0].retired);
        assert!(!original.cards[0].needs_improvement);
        store.save(0, original.clone()).unwrap();
        let mut changed = store.load().unwrap();
        changed.revision += 1;
        changed.cards[0].retired = true;
        changed.cards[0].needs_improvement = true;
        store.save(1, changed).unwrap();
        let loaded = store.load().unwrap();
        assert!(loaded.cards[0].retired);
        assert!(loaded.cards[0].needs_improvement);
        assert_eq!(loaded.cards[0].schedule, original.cards[0].schedule);
        assert_eq!(loaded.reviews, original.reviews);
        assert_eq!(loaded.notes, original.notes);
        let backup: Library =
            serde_json::from_str(&serde_json::to_string(&loaded).unwrap()).unwrap();
        assert_eq!(backup, loaded);
    }

    #[test]
    fn nested_paths_create_ancestors_and_keep_history_and_links() {
        let mut store = Store::open(":memory:").unwrap();
        let mut library = fixture();
        let parent = "a".repeat(70);
        let path = format!("{parent}/{}", "b".repeat(70));
        library.collections = vec![path.clone()];
        library.notes[0].collections = Some(vec![path.clone()]);
        store.save(0, library).unwrap();
        let loaded = store.load().unwrap();
        assert_eq!(loaded.collections, vec![parent, path.clone()]);
        assert_eq!(loaded.notes[0].collections, Some(vec![path]));
        assert_eq!(loaded.cards, fixture().cards);
        assert_eq!(loaded.reviews, fixture().reviews);
        let links: u64 = store
            .connection
            .query_row("SELECT count(*) FROM note_collections", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(links, 1);
        let mut invalid = loaded.clone();
        invalid.revision += 1;
        invalid.collections.push("Root//Invalid".into());
        assert!(store.save(loaded.revision, invalid).is_err());
        assert_eq!(store.load().unwrap(), loaded);
    }

    #[test]
    fn migrates_v3_collection_links_without_losing_notes() {
        let path = std::env::temp_dir().join(format!(
            "meu-anki-v4-migration-{}.sqlite3",
            std::process::id()
        ));
        {
            let connection = Connection::open(&path).unwrap();
            connection
                .execute_batch(include_str!("../migrations/001_initial.sql"))
                .unwrap();
            connection
                .execute_batch(include_str!("../migrations/002_tags.sql"))
                .unwrap();
            connection
                .execute_batch(include_str!("../migrations/003_collections.sql"))
                .unwrap();
            let note = &fixture().notes[0];
            connection
                .execute(
                    "INSERT INTO notes(id,title,collection,payload) VALUES(?1,?2,?3,?4)",
                    params![note.id, note.title, note.collection, json(note).unwrap()],
                )
                .unwrap();
            connection
                .execute("INSERT INTO collections(name) VALUES('Rust')", [])
                .unwrap();
            connection
                .execute(
                    "INSERT INTO note_collections(note_id,collection_name) VALUES(?1,'Rust')",
                    [&note.id],
                )
                .unwrap();
        }
        {
            let mut store = Store::open(&path).unwrap();
            assert_eq!(store.load().unwrap().notes[0], fixture().notes[0]);
            let count: u64 = store
                .connection
                .query_row("SELECT count(*) FROM note_collections", [], |row| {
                    row.get(0)
                })
                .unwrap();
            assert_eq!(count, 1);
        }
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn collections_preserve_unused_names_and_multiple_links() {
        let mut store = Store::open(":memory:").unwrap();
        let mut library = fixture();
        library.collections = vec!["Rust".into(), "Systems".into(), "Unused".into()];
        library.notes[0].collections = Some(vec!["Rust".into(), "Systems".into()]);
        store.save(0, library.clone()).unwrap();
        let loaded = store.load().unwrap();
        assert_eq!(loaded.collections.len(), 3);
        assert_eq!(loaded.notes[0].collections.as_ref().unwrap().len(), 2);
        let count: u64 = store
            .connection
            .query_row("SELECT count(*) FROM note_collections", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(count, 2);
        library.revision = 2;
        // An explicit empty membership list takes precedence over the legacy scalar.
        library.notes[0].collections = Some(vec![]);
        store.save(1, library).unwrap();
        let result = store.load().unwrap();
        assert_eq!(result.notes[0].collection, "");
        assert_eq!(result.collections.len(), 3);
        assert_eq!(result.cards, loaded.cards);
        assert_eq!(result.reviews, loaded.reviews);
        let count: u64 = store
            .connection
            .query_row("SELECT count(*) FROM note_collections", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(count, 0);
    }

    #[test]
    fn migrates_v2_collection_scalar_and_preserves_review_history() {
        let path = std::env::temp_dir().join(format!(
            "meu-anki-collections-migration-{}.sqlite3",
            std::process::id()
        ));
        let expected = fixture();
        {
            let connection = Connection::open(&path).unwrap();
            connection
                .execute_batch(include_str!("../migrations/001_initial.sql"))
                .unwrap();
            connection
                .execute_batch(include_str!("../migrations/002_tags.sql"))
                .unwrap();
            let note = &expected.notes[0];
            let mut payload = serde_json::to_value(note).unwrap();
            payload.as_object_mut().unwrap().remove("collections");
            connection
                .execute(
                    "INSERT INTO notes(id,title,collection,payload) VALUES(?1,?2,?3,?4)",
                    params![
                        note.id,
                        note.title,
                        note.collection,
                        json(&payload).unwrap()
                    ],
                )
                .unwrap();
            let card = &expected.cards[0];
            connection
                .execute(
                    "INSERT INTO cards(id,note_id,due,suspended,payload) VALUES(?1,?2,?3,?4,?5)",
                    params![
                        card.id,
                        card.note_id,
                        card.schedule.due.to_rfc3339(),
                        false,
                        json(card).unwrap()
                    ],
                )
                .unwrap();
            let review = &expected.reviews[0];
            connection
                .execute(
                    "INSERT INTO reviews(id,card_id,reviewed_at,payload) VALUES(?1,?2,?3,?4)",
                    params![
                        review.id,
                        review.card_id,
                        review.reviewed_at.to_rfc3339(),
                        json(review).unwrap()
                    ],
                )
                .unwrap();
        }
        {
            let mut store = Store::open(&path).unwrap();
            let loaded = store.load().unwrap();
            assert_eq!(loaded.collections, vec!["Rust"]);
            assert_eq!(loaded.notes[0].collections, Some(vec!["Rust".into()]));
            assert_eq!(loaded.cards, expected.cards);
            assert_eq!(loaded.reviews, expected.reviews);
            let count: u64 = store
                .connection
                .query_row("SELECT count(*) FROM note_collections", [], |row| {
                    row.get(0)
                })
                .unwrap();
            assert_eq!(count, 1);
        }
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn keeps_unused_tags_and_removes_links_without_changing_reviews() {
        let mut store = Store::open(":memory:").unwrap();
        let mut library = fixture();
        library.tags.push("Unused".into());
        store.save(0, library.clone()).unwrap();
        let loaded = store.load().unwrap();
        assert!(loaded.tags.contains(&"Unused".to_string()));
        library.revision = 2;
        library.tags = vec!["Unused".into()];
        library.notes[0].tags.clear();
        store.save(1, library).unwrap();
        let result = store.load().unwrap();
        assert_eq!(result.tags, vec!["Unused"]);
        assert!(result.notes[0].tags.is_empty());
        assert_eq!(result.reviews, loaded.reviews);
    }

    #[test]
    fn migrates_v1_and_merges_legacy_case_variations() {
        let path =
            std::env::temp_dir().join(format!("meu-anki-migration-{}.sqlite3", std::process::id()));
        {
            let connection = Connection::open(&path).unwrap();
            connection
                .execute_batch(include_str!("../migrations/001_initial.sql"))
                .unwrap();
            let mut note = fixture().notes[0].clone();
            note.tags = vec!["Rust".into(), "rust".into()];
            connection
                .execute(
                    "INSERT INTO notes(id,title,collection,payload) VALUES(?1,?2,?3,?4)",
                    params![note.id, note.title, note.collection, json(&note).unwrap()],
                )
                .unwrap();
        }
        {
            let mut store = Store::open(&path).unwrap();
            let library = store.load().unwrap();
            assert_eq!(library.tags.len(), 1);
            assert_eq!(library.notes[0].tags.len(), 1);
            assert_eq!(library.tags[0].to_lowercase(), "rust");
        }
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn reopening_preserves_data_and_restore_can_remove_it() {
        let path =
            std::env::temp_dir().join(format!("meu-anki-test-{}.sqlite3", std::process::id()));
        {
            let mut store = Store::open(&path).unwrap();
            store.save(0, fixture()).unwrap();
        }
        {
            let mut store = Store::open(&path).unwrap();
            assert_eq!(store.load().unwrap(), fixture());
            let replacement = Library {
                revision: 2,
                ..Library::default()
            };
            store.save(1, replacement.clone()).unwrap();
            assert_eq!(store.load().unwrap(), replacement);
        }
        std::fs::remove_file(path).unwrap();
    }
}
