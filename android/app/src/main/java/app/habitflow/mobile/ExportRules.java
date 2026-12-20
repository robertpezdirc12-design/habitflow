package app.habitflow.mobile;

/** Pure input rules shared by the document-picker plugin and JVM tests. */
final class ExportRules {
    static final int MAX_BYTES = 10 * 1024 * 1024;
    private ExportRules() {}

    static boolean accepts(String filename, String mime, int encodedLength) {
        if (filename == null || mime == null || encodedLength < 0
                || encodedLength > ((MAX_BYTES + 2) / 3) * 4) return false;
        boolean validType = ("application/json".equals(mime) && filename.endsWith(".json"))
            || ("text/csv".equals(mime) && filename.endsWith(".csv"))
            || ("image/png".equals(mime) && filename.endsWith(".png"));
        return validType && filename.matches("[A-Za-z0-9][A-Za-z0-9._-]{0,99}");
    }
}
