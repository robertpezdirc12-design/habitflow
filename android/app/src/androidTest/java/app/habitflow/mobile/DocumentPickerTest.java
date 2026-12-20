package app.habitflow.mobile;

import static org.junit.Assert.*;
import static app.habitflow.mobile.NativeWebTestSupport.*;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.Until;
import java.util.regex.Pattern;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Opens the real DocumentsUI, not a mocked plugin or intercepted Intent. */
@RunWith(AndroidJUnit4.class)
public class DocumentPickerTest {
    @Test public void cancelledExportReturnsToAppAndAllowsAnotherAttempt() throws Exception {
        UiDevice device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitReady(scenario);
            String original = evaluate(scenario, "localStorage.getItem('habitflow_v1')");
            // Two sequential attempts prove the native in-flight guard is released on cancel.
            for (int attempt = 0; attempt < 2; attempt++) {
                evaluate(scenario,
                    "window.__pickerResult='pending';" +
                    "exportDocument(new Blob(['{}'],{type:'application/json'}),'habitflow-emulator-cancel.json')" +
                    ".then(saved=>window.__pickerResult=saved?'saved':'cancelled')" +
                    ".catch(error=>window.__pickerResult='error: '+error.message);true");
                boolean opened = device.wait(Until.hasObject(By.pkg(Pattern.compile("com\\.(android|google\\.android)\\.documentsui"))), 15000);
                if (!opened) fail("System picker did not open; export result: " + evaluate(scenario, "window.__pickerResult") + "; " + screenSummary(device));
                device.pressBack();
                assertTrue("Did not return to HabitFlow after cancelling",
                    device.wait(Until.hasObject(By.pkg("app.habitflow.mobile")), 10000));
                long deadline = System.currentTimeMillis() + 10000;
                String result;
                do {
                    result = evaluate(scenario, "window.__pickerResult");
                    if (!"\"pending\"".equals(result)) break;
                    Thread.sleep(100);
                } while (System.currentTimeMillis() < deadline);
                assertEquals("\"cancelled\"", result);
                assertEquals("true", evaluate(scenario,
                    "document.getElementById('toastMessage').textContent==='Izvoz je preklican.'" +
                    " && document.getElementById('toast').dataset.type==='info'"));
                assertEquals("Export cancellation changed saved habits", original,
                    evaluate(scenario, "localStorage.getItem('habitflow_v1')"));
            }
        }
    }
}
