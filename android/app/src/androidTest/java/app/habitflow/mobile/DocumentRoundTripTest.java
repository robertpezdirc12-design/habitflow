package app.habitflow.mobile;

import static org.junit.Assert.*;
import static app.habitflow.mobile.NativeWebTestSupport.*;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;
import org.json.JSONObject;
import org.json.JSONTokener;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Real system picker + local Downloads provider; disposable emulator only. */
@RunWith(AndroidJUnit4.class)
public class DocumentRoundTripTest {
    private static final String PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1ioAAAAASUVORK5CYII=";

    private byte[] shell(String command) throws Exception {
        try (ParcelFileDescriptor descriptor = InstrumentationRegistry.getInstrumentation()
                .getUiAutomation().executeShellCommand(command);
             ParcelFileDescriptor.AutoCloseInputStream stream = new ParcelFileDescriptor.AutoCloseInputStream(descriptor);
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = stream.read(buffer)) != -1) bytes.write(buffer, 0, count);
            return bytes.toByteArray();
        }
    }

    private void downloads(UiDevice device) {
        assertTrue("DocumentsUI did not open", device.wait(Until.hasObject(
            By.pkg(Pattern.compile("com\\.(android|google\\.android)\\.documentsui"))), 15000));
        UiObject2 menu = device.wait(Until.findObject(By.desc("Show roots")), 5000);
        if (menu == null) menu = device.findObject(By.desc("Open navigation drawer"));
        assertNotNull("DocumentsUI navigation drawer was unavailable", menu);
        menu.click();
        UiObject2 downloads = device.wait(Until.findObject(By.text("Downloads")), 5000);
        assertNotNull("Downloads root was unavailable", downloads);
        downloads.click();
        device.waitForIdle();
    }

    private void awaitTrue(ActivityScenario<MainActivity> scenario, String expression) throws Exception {
        long until = System.currentTimeMillis() + 15000;
        do {
            if ("true".equals(evaluate(scenario, expression))) return;
            Thread.sleep(150);
        } while (System.currentTimeMillis() < until);
        fail("WebView condition did not become true: " + expression);
    }

    @Test public void nativeWritesMatchBytesAndJsonImportsThroughSystemPicker() throws Exception {
        UiDevice device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        String prefix = "habitflow-ci-" + System.currentTimeMillis();
        String[] names = {prefix + ".json", prefix + ".csv", prefix + ".png"};
        String[] types = {"application/json", "text/csv", "image/png"};
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitReady(scenario);
            String original = evaluate(scenario, "localStorage.getItem('habitflow_v1')");
            try {
                evaluate(scenario, "state=normalizeState({habits:[{id:'roundtrip',name:'Čaj in knjiga',icon:'📚',target:'daily',createdAt:Date.now()}],logs:{roundtrip:{[todayStr()]:true}}});save(false);renderAll();true");
                String json = (String) new JSONTokener(evaluate(scenario,
                    "JSON.stringify({...state,backupFormat:'habitflow',backupVersion:1})")).nextValue();
                String csv = (String) new JSONTokener(evaluate(scenario, "buildActivityCsv()")).nextValue();
                byte[][] content = {json.getBytes(StandardCharsets.UTF_8), csv.getBytes(StandardCharsets.UTF_8), Base64.decode(PNG, Base64.DEFAULT)};
                for (int i = 0; i < names.length; i++) {
                    String encoded = Base64.encodeToString(content[i], Base64.NO_WRAP);
                    evaluate(scenario, "window.__writeResult='pending';exportDocument(new Blob([Uint8Array.from(atob(" +
                        JSONObject.quote(encoded) + "),c=>c.charCodeAt(0))],{type:" + JSONObject.quote(types[i]) + "})," +
                        JSONObject.quote(names[i]) + ").then(ok=>window.__writeResult=ok?'saved':'cancelled')" +
                        ".catch(error=>window.__writeResult='error: '+error.message);true");
                    downloads(device);
                    UiObject2 save = device.wait(Until.findObject(By.text(Pattern.compile("(?i)save"))), 5000);
                    assertNotNull("DocumentsUI Save button unavailable", save);
                    save.click();
                    assertTrue("Did not return from successful save", device.wait(Until.hasObject(By.pkg("app.habitflow.mobile")), 10000));
                    awaitTrue(scenario, "window.__writeResult==='saved'");
                    assertArrayEquals("Saved bytes differ for " + names[i], content[i], shell("cat /sdcard/Download/" + names[i]));
                }
                // Empty only this disposable test state, then use the real HTML file input.
                evaluate(scenario, "state=normalizeState({});save(false);renderAll();document.getElementById('importBtn').click();true");
                downloads(device);
                UiObject2 file = device.wait(Until.findObject(By.text(names[0])), 10000);
                assertNotNull("Exported JSON not visible in Downloads", file);
                file.click();
                assertTrue("Did not return from file selection", device.wait(Until.hasObject(By.pkg("app.habitflow.mobile")), 10000));
                awaitTrue(scenario, "document.getElementById('importReviewOverlay').classList.contains('open')");
                assertEquals("0", evaluate(scenario, "state.habits.length"));
                evaluate(scenario, "document.getElementById('importReplace').click();true");
                awaitTrue(scenario, "state.habits.length===1 && state.habits[0].name==='Čaj in knjiga' && isDone('roundtrip',todayStr())");
                scenario.recreate();
                awaitReady(scenario);
                awaitTrue(scenario, "state.habits.length===1 && isDone('roundtrip',todayStr())");
            } finally {
                // Never remove unrelated shared-storage documents.
                for (String name : names) shell("rm -f /sdcard/Download/" + name);
                evaluate(scenario, "localStorage." + ("null".equals(original)
                    ? "removeItem('habitflow_v1')" : "setItem('habitflow_v1'," + original + ")"));
            }
        }
    }
}
