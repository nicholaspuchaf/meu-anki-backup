fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["load_library", "save_library", "export_json"]),
    ))
    .expect("Falha ao preparar o aplicativo Tauri");
}
