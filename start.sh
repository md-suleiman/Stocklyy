#!/bin/sh
set -eu
if [ -n "${RENDER_DATABASE_URL:-}" ]; then
    # Render provides the username and password separately via secret references.
    # Keep credentials out of the JDBC URL, including pool diagnostics.
    export STOCKLY_JDBC_URL="jdbc:postgresql://${RENDER_DATABASE_URL##*@}"
    unset RENDER_DATABASE_URL
fi
exec java -jar /app/app.jar
