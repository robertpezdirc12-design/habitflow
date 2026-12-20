package app.habitflow.mobile;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.util.concurrent.atomic.AtomicBoolean;

/** User-selected document export only; no broad storage permission or silent uploads. */
@CapacitorPlugin(name = "HabitFiles")
public class HabitFilesPlugin extends Plugin {
    private final AtomicBoolean saving = new AtomicBoolean(false);

    @PluginMethod
    public void saveDocument(PluginCall call) {
        String filename = call.getString("filename", "");
        String mime = call.getString("mime", "");
        String encoded = call.getString("base64", "");
        if (!ExportRules.accepts(filename, mime, encoded.length())) {
            call.reject("Unsupported file type, filename or size.");
            return;
        }
        try {
            if (Base64.decode(encoded, Base64.DEFAULT).length > ExportRules.MAX_BYTES) {
                call.reject("Export exceeds 10 MB.");
                return;
            }
        } catch (IllegalArgumentException error) {
            call.reject("Invalid file content.");
            return;
        }
        if (!saving.compareAndSet(false, true)) {
            call.reject("Another document export is already open.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mime);
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        getBridge().executeOnMainThread(() -> {
            try {
                startActivityForResult(call, intent, "documentCreated");
            } catch (Exception error) {
                saving.set(false);
                call.reject("Could not open the document picker.", error);
            }
        });
    }

    @ActivityCallback
    private void documentCreated(PluginCall call, ActivityResult result) {
        if (call == null) {
            saving.set(false);
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            saving.set(false);
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        getBridge().execute(() -> {
            try {
                try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    if (stream == null) throw new java.io.IOException("No output stream");
                    stream.write(Base64.decode(call.getString("base64", ""), Base64.DEFAULT));
                    stream.flush();
                }
                call.resolve(new JSObject().put("cancelled", false));
            } catch (Exception error) {
                call.reject("Document export failed. Choose another location and retry.", error);
            } finally {
                saving.set(false);
            }
        });
    }
}
