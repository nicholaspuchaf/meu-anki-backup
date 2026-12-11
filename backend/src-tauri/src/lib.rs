use meu_anki_core::{Library, Store};
use std::sync::Mutex;
use tauri::Manager;

#[tauri::command]
async fn export_json(
    app: tauri::AppHandle,
    filename: String,
    contents: String,
) -> Result<bool, String> {
    if !filename.ends_with(".json") || filename.contains(['/', '\\']) {
        return Err("Nome de arquivo inválido.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(target_os = "android")]
        {
            tauri_plugin_backup_export::save(&app, filename, contents)
        }
        #[cfg(not(target_os = "android"))]
        {
            use std::io::Write;
            use tauri_plugin_dialog::DialogExt;
            let destination = app
                .dialog()
                .file()
                .add_filter("JSON", &["json"])
                .set_file_name(&filename)
                .blocking_save_file();
            let Some(destination) = destination else {
                return Ok(false);
            };
            let path = destination.into_path().map_err(|error| error.to_string())?;
            let mut file = std::fs::File::create(path).map_err(|error| error.to_string())?;
            file.write_all(contents.as_bytes())
                .map_err(|error| error.to_string())?;
            file.sync_all().map_err(|error| error.to_string())?;
            Ok(true)
        }
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn load_library(store: tauri::State<'_, Mutex<Store>>) -> Result<Library, String> {
    store
        .lock()
        .map_err(|_| "Não foi possível acessar o banco.".to_string())?
        .load()
}

#[tauri::command]
fn save_library(
    expected_revision: u64,
    library: Library,
    store: tauri::State<'_, Mutex<Store>>,
) -> Result<Library, String> {
    store
        .lock()
        .map_err(|_| "Não foi possível acessar o banco.".to_string())?
        .save(expected_revision, library)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_backup_export::init());
    builder
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            let store =
                Store::open(directory.join("meu-anki.sqlite3")).map_err(std::io::Error::other)?;
            app.manage(Mutex::new(store));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_library,
            save_library,
            export_json
        ])
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar o Meu Anki");
}
