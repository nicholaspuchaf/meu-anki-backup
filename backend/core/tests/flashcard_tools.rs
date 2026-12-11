use meu_anki_core::flashcard_tools::{catalog, validate_packet};
use meu_anki_core::NoteKind;
use serde_json::{json, Value};
use std::io::Write;
use std::process::{Command, Stdio};

fn packet() -> Value {
    serde_json::from_str(include_str!("../../../fixtures/generated-flashcards.json")).unwrap()
}

#[test]
fn catalog_matches_native_templates_and_all_examples_validate() {
    let catalog = catalog();
    let mut input = packet();
    input["cards"] = catalog["templates"]
        .as_object()
        .unwrap()
        .iter()
        .map(|(id, template)| {
            serde_json::from_value::<NoteKind>(json!(id))
                .expect("template must exist in native app");
            template["example"].clone()
        })
        .collect::<Vec<_>>()
        .into();
    assert_eq!(validate_packet(input)["valid"], true);
    let validation = validate_packet(packet());
    assert_eq!(validation["valid"], true);
    assert_eq!(validation["draftCount"], 4);
    assert_eq!(validation["reviewCardCount"], 5);
}

#[test]
fn rejects_incompatible_or_invented_fields_and_malformed_clozes() {
    for (path, value) in [
        ("templateId", json!("invented")),
        ("answer", json!(" ")),
        ("css", json!("body{}")),
        ("collections", json!(["Rust/../Code"])),
        ("schedule", json!({"due":"now"})),
        ("title", json!("a".repeat(201))),
    ] {
        let mut input = packet();
        input["cards"][0][path] = value;
        assert_eq!(validate_packet(input)["valid"], false, "{path}");
    }
    for prompt in [
        "no cloze",
        "{{c0::x}}",
        "{{c1::}}",
        "{{c1::x}} {{oops}}",
        "{{c1::{{c2::x}}}}",
        "}} {{c1::x}}",
    ] {
        let mut input = packet();
        input["cards"][1]["prompt"] = json!(prompt);
        assert_eq!(validate_packet(input)["valid"], false, "{prompt}");
    }
    let mut input = packet();
    input["cards"][1]["prompt"] = json!("{{c1::x}} and {{c1::y}}");
    assert_eq!(validate_packet(input)["reviewCardCount"], 4);
    assert_eq!(validate_packet(json!({}))["valid"], false);
}

#[test]
fn stdio_handshake_discovery_and_validation_work_without_protocol_noise() {
    let mut child = Command::new(env!("CARGO_BIN_EXE_meu-anki-tools"))
        .arg("serve")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let requests = [
        json!({"jsonrpc":"2.0", "id":1, "method":"initialize", "params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}),
        json!({"jsonrpc":"2.0", "method":"notifications/initialized"}),
        json!({"jsonrpc":"2.0", "id":2, "method":"tools/list"}),
        json!({"jsonrpc":"2.0", "id":3, "method":"tools/call", "params":{"name":"list_flashcard_templates","arguments":{}}}),
        json!({"jsonrpc":"2.0", "id":4, "method":"tools/call", "params":{"name":"validate_flashcards","arguments":{"packet":packet()}}}),
        json!({"jsonrpc":"2.0", "id":5, "method":"tools/call", "params":{"name":"validate_flashcards","arguments":{"packet":{}}}}),
        json!({"jsonrpc":"2.0", "id":6, "method":"tools/call", "params":{"name":"unknown","arguments":{}}}),
    ];
    {
        let mut input = child.stdin.take().unwrap();
        for request in requests {
            writeln!(input, "{request}").unwrap();
        }
        writeln!(input, "invalid JSON").unwrap();
    }
    let output = child.wait_with_output().unwrap();
    assert!(output.status.success());
    assert!(output.stderr.is_empty());
    let responses: Vec<Value> = String::from_utf8(output.stdout)
        .unwrap()
        .lines()
        .map(|line| serde_json::from_str(line).unwrap())
        .collect();
    assert_eq!(responses.len(), 7); // notification gets no response
    assert_eq!(responses[0]["result"]["protocolVersion"], "2025-06-18");
    assert_eq!(responses[1]["result"]["tools"].as_array().unwrap().len(), 2);
    assert_eq!(responses[2]["result"]["structuredContent"], catalog());
    assert_eq!(responses[3]["result"]["isError"], false);
    assert_eq!(responses[4]["result"]["isError"], true);
    assert_eq!(responses[5]["error"]["code"], -32602);
    assert_eq!(responses[6]["error"]["code"], -32700);
}

#[test]
fn cli_reports_validation_exit_status() {
    let valid = Command::new(env!("CARGO_BIN_EXE_meu-anki-tools"))
        .args([
            "validate",
            concat!(
                env!("CARGO_MANIFEST_DIR"),
                "/../../fixtures/generated-flashcards.json"
            ),
        ])
        .output()
        .unwrap();
    assert!(valid.status.success());
    assert_eq!(
        serde_json::from_slice::<Value>(&valid.stdout).unwrap()["valid"],
        true
    );
}
