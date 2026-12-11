//! Local maintenance bridge; deliberately separate from the read-only MCP tools.
use meu_anki_core::{Library, Store};
use serde::Deserialize;
use std::io::Read;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct SaveRequest {
    expected_revision: u64,
    library: Library,
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() != 2 || !matches!(args[0].as_str(), "load" | "save") {
        return Err(
            "Usage: meu-anki-library <load | save> DATABASE (save reads JSON from stdin)".into(),
        );
    }
    // Parse before opening the database, so malformed input cannot trigger migrations.
    let request = if args[0] == "save" {
        let mut input = String::new();
        std::io::stdin()
            .take(64 * 1024 * 1024)
            .read_to_string(&mut input)?;
        Some(serde_json::from_str::<SaveRequest>(&input)?)
    } else {
        None
    };
    let mut store = Store::open(&args[1]).map_err(std::io::Error::other)?;
    let library = match request {
        Some(request) => store.save(request.expected_revision, request.library),
        None => store.load(),
    }
    .map_err(std::io::Error::other)?;
    println!("{}", serde_json::to_string(&library)?);
    Ok(())
}
