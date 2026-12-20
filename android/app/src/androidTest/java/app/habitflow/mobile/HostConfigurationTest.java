package app.habitflow.mobile;

import static org.junit.Assert.*;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.InputStream;
import java.util.Scanner;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Must be run on a device/emulator; these are not covered by npm test. */
@RunWith(AndroidJUnit4.class)
public class HostConfigurationTest {
    @Test public void usesHabitFlowIdentityAndLocalAssets() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("app.habitflow.mobile", context.getPackageName());
        assertEquals(0, context.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        try (InputStream stream = context.getAssets().open("public/index.html");
             Scanner scanner = new Scanner(stream, "UTF-8").useDelimiter("\\A")) {
            String html = scanner.next();
            assertTrue(html.contains("Danes na dlani"));
            assertTrue(html.contains("getTodaySurfaceSnapshot"));
        }
    }
}
