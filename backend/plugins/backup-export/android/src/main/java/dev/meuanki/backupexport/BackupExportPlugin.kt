package dev.meuanki.backupexport

import android.app.Activity
import android.content.Intent
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class SaveArgs {
    lateinit var filename: String
    lateinit var contents: String
}

@TauriPlugin
class BackupExportPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun saveJson(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(SaveArgs::class.java)
            val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "application/json"
                putExtra(Intent.EXTRA_TITLE, args.filename)
            }
            startActivityForResult(invoke, intent, "saveResult")
        } catch (error: Exception) {
            invoke.reject(error.message ?: "Could not open destination picker")
        }
    }

    @ActivityCallback
    private fun saveResult(invoke: Invoke, result: ActivityResult) {
        if (result.resultCode == Activity.RESULT_CANCELED) {
            invoke.resolve(JSObject().put("saved", false))
            return
        }
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            invoke.reject("No document destination returned")
            return
        }
        // Keep the provider's stream managed by Android, including its close signal.
        // Detaching a descriptor can produce empty files with cloud document providers.
        Thread {
            try {
                val args = invoke.parseArgs(SaveArgs::class.java)
                val stream = activity.contentResolver.openOutputStream(uri, "wt")
                    ?: throw java.io.IOException("Could not open document for writing")
                stream.use { output ->
                    output.write(args.contents.toByteArray(Charsets.UTF_8))
                    output.flush()
                }
                invoke.resolve(JSObject().put("saved", true))
            } catch (error: Exception) {
                invoke.reject(error.message ?: "Could not save document")
            }
        }.start()
    }
}
