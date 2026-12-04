#!/bin/sh
# Stop on command errors, unset variables, and failed pipeline commands.
set -eu
if [ -n "${RENDER_DATABASE_URL:-}" ]; then
    # Translate Render's managed database URL into the JDBC format expected by Spring.
    # Render provides the username and password separately via secret references.
    # Keep credentials out of the JDBC URL, including pool diagnostics.
    export STOCKLY_JDBC_URL="jdbc:postgresql://${RENDER_DATABASE_URL##*@}"
    unset RENDER_DATABASE_URL
fi
# Replace the shell process so signals and exit status belong to the Java service.
exec java -jar /app/app.jar
