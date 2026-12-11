#[cfg(target_os = "android")]
mod android {
    use serde::{Deserialize, Serialize};
    use tauri::{
        plugin::{Builder, PluginHandle, TauriPlugin},
        AppHandle, Manager, Runtime,
    };

    struct Writer<R: Runtime>(PluginHandle<R>);
    #[derive(Serialize)]
    struct SaveArgs {
        filename: String,
        contents: String,
    }
    #[derive(Deserialize)]
    struct Saved {
        saved: bool,
    }

    pub fn init<R: Runtime>() -> TauriPlugin<R> {
        Builder::new("backup-export")
            .setup(|app, api| {
                let handle =
                    api.register_android_plugin("dev.meuanki.backupexport", "BackupExportPlugin")?;
                app.manage(Writer(handle));
                Ok(())
            })
            .build()
    }

    pub fn save<R: Runtime>(
        app: &AppHandle<R>,
        filename: String,
        contents: String,
    ) -> Result<bool, String> {
        app.state::<Writer<R>>()
            .0
            .run_mobile_plugin::<Saved>("saveJson", SaveArgs { filename, contents })
            .map(|result| result.saved)
            .map_err(|error| error.to_string())
    }
}

#[cfg(target_os = "android")]
pub use android::{init, save};
