//! Read-only contract for AI card generation. No access to Store or user data.
use serde::Deserialize;
use serde_json::{json, Value};

pub fn catalog() -> Value {
    serde_json::from_str(include_str!("../resources/flashcard-templates.json"))
        .expect("bundled template catalog must be valid JSON")
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Packet {
    format: String,
    version: u32,
    template_revision: String,
    cards: Vec<Draft>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Draft {
    template_id: String,
    title: String,
    prompt: String,
    answer: String,
    css: String,
    tags: Vec<String>,
    collections: Vec<String>,
}

fn length(value: &str) -> usize {
    value.encode_utf16().count()
}

fn cloze_count(text: &str) -> Result<usize, &'static str> {
    let mut rest = text;
    let mut variants = std::collections::BTreeSet::new();
    while let Some(start) = rest.find("{{") {
        if rest[..start].contains("}}") {
            return Err("Unexpected closing cloze delimiter");
        }
        rest = &rest[start + 2..];
        let end = rest.find("}}").ok_or("Unclosed cloze")?;
        let (id, answer) = rest[..end].split_once("::").ok_or("Use {{c1::answer}}")?;
        let number = id.strip_prefix('c').ok_or("Cloze ID must start with c")?;
        if number.starts_with('0')
            || number.is_empty()
            || !number.bytes().all(|byte| byte.is_ascii_digit())
            || answer.is_empty()
            || answer.contains(['{', '}'])
        {
            return Err("Use positive cloze IDs and nonempty, unnested answers");
        }
        variants.insert(id);
        rest = &rest[end + 2..];
    }
    if variants.is_empty() || rest.contains("}}") {
        return Err("At least one valid cloze is required; check delimiters");
    }
    Ok(variants.len())
}

pub fn validate_packet(input: Value) -> Value {
    let packet: Packet = match serde_json::from_value(input) {
        Ok(packet) => packet,
        Err(error) => return json!({"valid": false, "errors": [error.to_string()]}),
    };
    let catalog = catalog();
    let limits = &catalog["limits"];
    let max = |field: &str| limits[field].as_u64().unwrap() as usize;
    let mut errors = Vec::new();
    if packet.format != catalog["format"].as_str().unwrap()
        || u64::from(packet.version) != catalog["version"].as_u64().unwrap()
        || packet.template_revision != catalog["revision"].as_str().unwrap()
    {
        errors.push("Unsupported format/version/templateRevision. Fetch templates again.".into());
    }
    if packet.cards.is_empty() || packet.cards.len() > max("batch") {
        errors.push(format!("cards: expected 1–{} drafts", max("batch")));
    }
    let mut review_cards = 0;
    for (index, card) in packet.cards.iter().enumerate() {
        let path = format!("cards[{index}]");
        if catalog["templates"].get(&card.template_id).is_none() {
            errors.push(format!("{path}.templateId: unsupported template"));
        }
        for (name, value, limit, required) in [
            ("title", card.title.as_str(), "title", true),
            ("prompt", card.prompt.as_str(), "text", true),
            (
                "answer",
                card.answer.as_str(),
                "text",
                card.template_id != "cloze",
            ),
            ("css", card.css.as_str(), "css", false),
        ] {
            let measured = if name == "title" || name == "prompt" {
                value.trim()
            } else {
                value
            };
            if length(measured) > max(limit) || (required && value.trim().is_empty()) {
                errors.push(format!(
                    "{path}.{name}: invalid length or empty required field"
                ));
            }
        }
        if card.template_id != "html" && !card.css.trim().is_empty() {
            errors.push(format!("{path}.css: CSS requires the html template"));
        }
        for (name, groups, limit) in [
            ("tags", &card.tags, "tag"),
            ("collections", &card.collections, "collection"),
        ] {
            if groups.len() > max("groups") {
                errors.push(format!("{path}.{name}: too many entries"));
            }
            for group in groups {
                if group.trim().is_empty() || length(group.trim()) > max(limit) {
                    errors.push(format!("{path}.{name}: invalid entry length"));
                }
                if name == "collections"
                    && group.trim().split('/').any(|segment| {
                        segment.trim().is_empty()
                            || segment.trim() == "."
                            || segment.trim() == ".."
                            || length(segment.trim()) > max("segment")
                    })
                {
                    errors.push(format!("{path}.collections: invalid path"));
                }
            }
        }
        if card.template_id == "cloze" {
            match cloze_count(card.prompt.trim()) {
                Ok(count) => review_cards += count,
                Err(error) => errors.push(format!("{path}.prompt: {error}")),
            }
        } else {
            review_cards += 1;
        }
    }
    json!({
        "valid": errors.is_empty(), "errors": errors,
        "draftCount": packet.cards.len(), "reviewCardCount": review_cards,
        "notes": ["Compatibility validation only: factual correctness and study quality need review.", "HTML is sanitized and CSS isolated by the app; unsupported markup may be removed."]
    })
}

pub fn tool_definitions() -> Value {
    json!([
        {
            "name": "list_flashcard_templates",
            "description": "Read the current meu-anki template catalog, fields, limits, examples and additive-import format. Call before generating cards. No library or database access.",
            "inputSchema": {"type": "object", "properties": {}, "additionalProperties": false},
            "annotations": {"readOnlyHint": true, "destructiveHint": false, "openWorldHint": false}
        },
        {
            "name": "validate_flashcards",
            "description": "Check a generated meu-anki-flashcards packet against current templates and semantic constraints. Does not save cards or assess factual correctness.",
            "inputSchema": {"type": "object", "properties": {"packet": {"type": "object"}}, "required": ["packet"], "additionalProperties": false},
            "annotations": {"readOnlyHint": true, "destructiveHint": false, "openWorldHint": false}
        }
    ])
}

pub fn handle_request(request: Value) -> Option<Value> {
    let id = request.get("id")?.clone(); // Notifications require no reply.
    let success = |result| json!({"jsonrpc": "2.0", "id": id, "result": result});
    let failure = |code, message| json!({"jsonrpc": "2.0", "id": id, "error": {"code": code, "message": message}});
    if request["jsonrpc"] != "2.0" || !request["method"].is_string() {
        return Some(failure(-32600, "Invalid Request"));
    }
    Some(match request["method"].as_str().unwrap() {
        "initialize" => {
            let requested = request["params"]["protocolVersion"].as_str().unwrap_or("");
            let protocol =
                if ["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"].contains(&requested) {
                    requested
                } else {
                    "2025-06-18"
                };
            success(
                json!({"protocolVersion": protocol, "capabilities": {"tools": {}}, "serverInfo": {"name": "meu-anki", "version": env!("CARGO_PKG_VERSION")}}),
            )
        }
        "ping" => success(json!({})),
        "tools/list" => success(json!({"tools": tool_definitions()})),
        "tools/call" => {
            let arguments = &request["params"]["arguments"];
            let output = match request["params"]["name"].as_str() {
                Some("list_flashcard_templates")
                    if arguments.is_null()
                        || arguments.as_object().is_some_and(|args| args.is_empty()) =>
                {
                    catalog()
                }
                Some("validate_flashcards")
                    if arguments
                        .as_object()
                        .is_some_and(|args| args.len() == 1 && args.contains_key("packet")) =>
                {
                    validate_packet(arguments["packet"].clone())
                }
                Some("list_flashcard_templates" | "validate_flashcards") => {
                    return Some(failure(-32602, "Invalid tool arguments"))
                }
                _ => return Some(failure(-32602, "Unknown tool")),
            };
            success(
                json!({"isError": output["valid"] == false, "content": [{"type": "text", "text": output.to_string()}], "structuredContent": output}),
            )
        }
        _ => failure(-32601, "Method not found"),
    })
}
