# Build in a Maven/JDK image so the smaller runtime image needs no Maven installation.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
# Compile, run tests and produce the application JAR in the build stage.
RUN mvn -B package
# Use a JRE-only image for running the packaged service.
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/stockly-*.jar app.jar
# Run as a non-root account and prepare the environment before launching Java.
COPY start.sh /app/start.sh
USER 10001
ENTRYPOINT ["sh","/app/start.sh"]
