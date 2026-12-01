import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Supabase values: local.properties overrides gradle.properties. Use the anon/public key ONLY,
// never the service_role key. Leave both blank to run in demo mode with sample data.
val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
fun supabaseValue(name: String): String =
    localProps.getProperty(name) ?: (findProperty(name) as String?) ?: ""

android {
    namespace = "com.kaamo.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.kaamo.app" // TODO change before publishing if you want a different id
        minSdk = 24
        targetSdk = 35
        // CI passes the run number so every build has a higher versionCode than the last one
        // (Android only installs an update over an installed app if versionCode is higher).
        versionCode = (System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1)
        versionName = "0.1.${System.getenv("GITHUB_RUN_NUMBER") ?: "0"}"

        buildConfigField("String", "SUPABASE_URL", "\"${supabaseValue("SUPABASE_URL")}\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"${supabaseValue("SUPABASE_ANON_KEY")}\"")
    }

    // One permanent signing key for every release. Without it each build is signed with a fresh debug key
    // and Android refuses to install the new APK over the old one. The key comes from CI secrets (or
    // from KAAMO_KEYSTORE_FILE etc. in your environment); it is never stored in the repository.
    val keystorePath = System.getenv("KAAMO_KEYSTORE_FILE")
    signingConfigs {
        if (keystorePath != null && file(keystorePath).exists()) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("KAAMO_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("KAAMO_KEY_ALIAS") ?: "kaamo"
                keyPassword = System.getenv("KAAMO_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.navigation:navigation-compose:2.8.3")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("androidx.fragment:fragment:1.8.5")
    implementation("com.truecaller.android.sdk:truecaller-sdk:3.0.0")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
