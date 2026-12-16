plugins {
    java
    application
}

java {
    toolchain {
        languageVersion.set(JavaLanguageVersion.of(17))
    }
}

dependencies {
    implementation("fun.stdev.sparktide:sdk-spring-boot-starter:0.2.4-rc.1")
    implementation("fun.stdev.sparktide:sdk-model-openai-compatible:0.2.4-rc.1")
    implementation(platform("org.springframework.boot:spring-boot-dependencies:4.0.8"))
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
}

application {
    mainClass.set("dev.sparktide.docs.examples.ops.OpsAssistantApplication")
}
