use meu_anki_core::flashcard_tools::{catalog, handle_request, validate_packet};
use serde_json::{json, Value};
use std::io::{self, BufRead, Read, Write};

const MAX_BYTES: u64 = 20 * 1024 * 1024;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("list-templates") => println!("{}", serde_json::to_string_pretty(&catalog())?),
        Some("validate") if args.len() == 2 => {
            let file = std::fs::File::open(&args[1])?;
            if file.metadata()?.len() > MAX_BYTES {
                return Err("File exceeds 20 MiB".into());
            }
            let input: Value = serde_json::from_reader(file)?;
            let result = validate_packet(input);
            println!("{}", serde_json::to_string_pretty(&result)?);
            if result["valid"] != true {
                std::process::exit(1);
            }
        }
        Some("serve") => {
            let mut input = io::stdin().lock();
            let mut output = io::stdout().lock();
            loop {
                let mut frame = Vec::new();
                let read = (&mut input)
                    .take(MAX_BYTES + 1)
                    .read_until(b'\n', &mut frame)?;
                if read == 0 {
                    break;
                }
                if read as u64 > MAX_BYTES {
                    return Err("MCP frame exceeds 20 MiB".into());
                }
                let response = match serde_json::from_slice(&frame) {
                    Ok(request) => handle_request(request),
                    Err(_) => Some(
                        json!({"jsonrpc":"2.0", "id":null, "error":{"code":-32700,"message":"Parse error"}}),
                    ),
                };
                if let Some(response) = response {
                    writeln!(output, "{response}")?;
                    output.flush()?;
                }
            }
        }
        _ => return Err("Usage: meu-anki-tools <serve | list-templates | validate FILE>".into()),
    }
    Ok(())
}
