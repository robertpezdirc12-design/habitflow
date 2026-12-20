package app.habitflow.mobile;

import static org.junit.Assert.*;
import org.junit.Test;

public class ExportRulesTest {
    @Test public void acceptsSupportedDocuments() {
        assertTrue(ExportRules.accepts("habitflow-backup.json", "application/json", 128));
        assertTrue(ExportRules.accepts("habitflow.csv", "text/csv", 128));
        assertTrue(ExportRules.accepts("habitflow.png", "image/png", 128));
    }
    @Test public void rejectsPathsAndMismatchedTypes() {
        assertFalse(ExportRules.accepts("../backup.json", "application/json", 128));
        assertFalse(ExportRules.accepts("/backup.json", "application/json", 128));
        assertFalse(ExportRules.accepts("backup.html", "text/html", 128));
        assertFalse(ExportRules.accepts("backup.png", "application/json", 128));
        assertFalse(ExportRules.accepts(null, "application/json", 128));
    }
    @Test public void boundsPayloadSize() {
        int limit = ((ExportRules.MAX_BYTES + 2) / 3) * 4;
        assertTrue(ExportRules.accepts("backup.json", "application/json", limit));
        assertFalse(ExportRules.accepts("backup.json", "application/json", limit + 1));
        assertFalse(ExportRules.accepts("backup.json", "application/json", -1));
    }
}
