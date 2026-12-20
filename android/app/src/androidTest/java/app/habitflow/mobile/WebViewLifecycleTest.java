package app.habitflow.mobile;

import static org.junit.Assert.*;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Exercises real app WebView handlers and storage, not physical touchscreen input. */
@RunWith(AndroidJUnit4.class)
public class WebViewLifecycleTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String expression) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(
            expression, value -> { result.set(value); done.countDown(); }));
        assertTrue("WebView did not return JavaScript result", done.await(10, TimeUnit.SECONDS));
        return result.get();
    }

    private void awaitReady(ActivityScenario<MainActivity> scenario) throws Exception {
        long deadline = System.currentTimeMillis() + 30000;
        do {
            if ("true".equals(evaluate(scenario,
                "typeof renderAll === 'function' && typeof state !== 'undefined' && !!document.getElementById('onboardingAdd')"))) return;
            Thread.sleep(250);
        } while (System.currentTimeMillis() < deadline);
        fail("Bundled HabitFlow did not become ready in the native WebView");
    }

    @Test public void habitAndPausedFocusSurviveActivityRecreation() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitReady(scenario);
            // Preserve any pre-existing JSON; use only disposable emulator data for this suite.
            String original = evaluate(scenario, "localStorage.getItem('habitflow_v1')");
            try {
                assertEquals("true", evaluate(scenario,
                    "(() => { state=normalizeState({});save(false);renderAll();" +
                    "document.getElementById('onboardingAdd').click();" +
                    "document.getElementById('fName').value='Emulator lifecycle check';" +
                    "document.getElementById('saveBtn').click();" +
                    "return state.habits.length===1 && document.querySelectorAll('#habitList .habit').length===1; })()"));
                assertEquals("true", evaluate(scenario,
                    "(() => { document.querySelector('#habitList [data-toggle]').click();" +
                    "pomodoroAction('toggle');pomodoroAction('toggle');" +
                    "return isDone(state.habits[0].id,todayStr()) && state.pomodoro.status==='paused'; })()"));
                scenario.recreate();
                awaitReady(scenario);
                assertEquals("true", evaluate(scenario,
                    "state.habits.length===1 && state.habits[0].name==='Emulator lifecycle check'" +
                    " && isDone(state.habits[0].id,todayStr()) && state.pomodoro.status==='paused'" +
                    " && document.querySelectorAll('#habitList .habit').length===1"));
                assertEquals("true", evaluate(scenario,
                    "isNativeAndroid() && !!window.Capacitor.Plugins.HabitFiles"));
            } finally {
                evaluate(scenario, "localStorage." + ("null".equals(original)
                    ? "removeItem('habitflow_v1')"
                    : "setItem('habitflow_v1'," + original + ")"));
            }
        }
    }
}
