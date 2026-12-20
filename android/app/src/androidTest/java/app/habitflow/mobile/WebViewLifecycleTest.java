package app.habitflow.mobile;

import static org.junit.Assert.*;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import static app.habitflow.mobile.NativeWebTestSupport.*;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Exercises real app WebView handlers and storage, not physical touchscreen input. */
@RunWith(AndroidJUnit4.class)
public class WebViewLifecycleTest {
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
