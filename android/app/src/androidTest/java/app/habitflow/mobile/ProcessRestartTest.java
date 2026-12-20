package app.habitflow.mobile;

import static org.junit.Assert.*;
import static app.habitflow.mobile.NativeWebTestSupport.*;
import android.content.Context;
import android.content.SharedPreferences;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.json.JSONObject;
import org.json.JSONTokener;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Two separate instrumentation invocations, with shell force-stop between them. */
@RunWith(AndroidJUnit4.class)
public class ProcessRestartTest {
    @Test public void persistedHabitAndRunningDeadlineSurviveForceStop() throws Exception {
        String phase = InstrumentationRegistry.getArguments().getString("habitflowPhase");
        // The ordinary connected suite cannot force-stop its own instrumentation process.
        Assume.assumeTrue("Run through android-emulator-tests.sh for the separate-process test", phase != null);
        assertTrue("Unknown restart-test phase", "seed".equals(phase) || "verify".equals(phase));
        SharedPreferences backup = InstrumentationRegistry.getInstrumentation().getTargetContext()
            .getSharedPreferences("habitflow_restart_test", Context.MODE_PRIVATE);
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            awaitReady(scenario);
            if ("seed".equals(phase)) {
                assertFalse("Unfinished previous restart test; reset the disposable emulator first", backup.contains("original"));
                String original = evaluate(scenario, "localStorage.getItem('habitflow_v1')");
                assertTrue(backup.edit().putString("original", original).commit());
                assertEquals("true", evaluate(scenario,
                    "(() => { state=normalizeState({habits:[{id:'restart',name:'Čaj po ponovnem zagonu',icon:'📚',target:'daily',createdAt:Date.now()}]," +
                    "logs:{restart:{[todayStr()]:true}}});save(false);renderAll();pomodoroAction('toggle');" +
                    "return state.pomodoro.status==='running' && isDone('restart',todayStr()); })()"));
                Object rawDeadline = new JSONTokener(evaluate(scenario, "state.pomodoro.deadline")).nextValue();
                assertTrue("WebView did not return a numeric deadline", rawDeadline instanceof Number);
                long deadline = ((Number) rawDeadline).longValue();
                String date = (String) new JSONTokener(evaluate(scenario, "todayStr()")).nextValue();
                assertTrue(backup.edit().putLong("deadline", deadline).putString("date", date).commit());
            } else {
                assertTrue("Seed phase did not run", backup.contains("original"));
                String original = backup.getString("original", "null");
                try {
                    long deadline = backup.getLong("deadline", 0);
                    assertTrue("Seed deadline is missing", deadline > 0);
                    assertEquals("true", evaluate(scenario,
                        "state.habits.length===1 && state.habits[0].name==='Čaj po ponovnem zagonu'" +
                        " && isDone('restart'," + JSONObject.quote(backup.getString("date", "")) + ")" +
                        " && state.pomodoro.status==='running' && state.pomodoro.deadline===" + deadline +
                        " && pomodoroRemaining()>0 && pomodoroRemaining()<25*60000"));
                    assertEquals("true", evaluate(scenario,
                        "document.querySelectorAll('#habitList .habit').length===1 && document.getElementById('pomoToggle').textContent==='Premor'"));
                } finally {
                    // Restore both storage and live state so a timer cannot rewrite test data.
                    evaluate(scenario, "localStorage." + ("null".equals(original)
                        ? "removeItem('habitflow_v1')" : "setItem('habitflow_v1'," + original + ")") +
                        ";state=normalizeState(JSON.parse(localStorage.getItem('habitflow_v1'))||{});renderAll();true");
                    assertTrue(backup.edit().clear().commit());
                }
            }
        }
    }
}
