FROM maven:3.9-eclipse-temurin-25 AS compile
WORKDIR /project
COPY backend/pom.xml .
COPY backend/src ./src
RUN mvn -B -ntp -DskipTests package
FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=compile /project/target/*.jar /app/app.jar
USER 10001
ENTRYPOINT ["java","-jar","/app/app.jar"]
