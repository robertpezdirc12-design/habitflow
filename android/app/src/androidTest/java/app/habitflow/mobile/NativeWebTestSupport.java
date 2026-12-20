package app.habitflow.mobile;

import static org.junit.Assert.*;
import androidx.test.core.app.ActivityScenario;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiObject2;
import java.util.regex.Pattern;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

final class NativeWebTestSupport {
    private NativeWebTestSupport() {}
    static String evaluate(ActivityScenario<MainActivity> scenario, String expression) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(
            expression, value -> { result.set(value); done.countDown(); }));
        assertTrue("WebView did not return JavaScript result", done.await(10, TimeUnit.SECONDS));
        return result.get();
    }

    static String screenSummary(UiDevice device) {
        StringBuilder summary = new StringBuilder("foreground=" + device.getCurrentPackageName());
        int count = 0;
        for (UiObject2 node : device.findObjects(By.text(Pattern.compile(".+")))) {
            if (count++ >= 12) break;
            try { summary.append(" | ").append(node.getText()); }
            catch (RuntimeException replacedDuringLayout) { summary.append(" | changing UI"); }
        }
        return summary.toString();
    }

    static void awaitReady(ActivityScenario<MainActivity> scenario) throws Exception {
        long deadline = System.currentTimeMillis() + 30000;
        do {
            if ("true".equals(evaluate(scenario,
                "typeof renderAll === 'function' && typeof state !== 'undefined' && !!document.getElementById('onboardingAdd') && window.Capacitor?.isNativePlatform?.() && window.Capacitor?.isPluginAvailable?.('HabitFiles') && typeof window.Capacitor?.Plugins?.HabitFiles?.saveDocument === 'function'"))) return;
            Thread.sleep(250);
        } while (System.currentTimeMillis() < deadline);
        fail("Bundled HabitFlow did not become ready in the native WebView");
    }

}
