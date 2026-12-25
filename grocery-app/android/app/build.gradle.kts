import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Release signing is read from grocery-app/android/keystore.properties (git-ignored, never committed)
// or, on CI, from the BHAV_* environment variables. Without either the release build is unsigned.
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun signingValue(key: String, env: String): String? =
    keystoreProps.getProperty(key) ?: System.getenv(env)?.takeIf { it.isNotBlank() }
val signingStoreFile = signingValue("storeFile", "BHAV_KEYSTORE_FILE")

// The app's screens are the web app in grocery-app/web. It is copied into the APK's assets
// (under www/) at build time, so there is one copy of the app code for web and Android.
val webAppAssets = layout.buildDirectory.dir("generated/webapp")
val copyWebApp = tasks.register<Sync>("copyWebApp") {
    from(rootProject.file("../web"))
    into(webAppAssets.map { it.dir("www") })
}

android {
    namespace = "com.kbsc.bhavbook"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.kbsc.bhavbook"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
    }

    sourceSets["main"].assets.srcDir(webAppAssets)

    signingConfigs {
        if (signingStoreFile != null) {
            create("release") {
                storeFile = rootProject.file(signingStoreFile)
                storePassword = signingValue("storePassword", "BHAV_KEYSTORE_PASSWORD")
                keyAlias = signingValue("keyAlias", "BHAV_KEY_ALIAS")
                keyPassword = signingValue("keyPassword", "BHAV_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            isDebuggable = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    testOptions {
        unitTests.isIncludeAndroidResources = true
        unitTests.all { test ->
            // Optional: use a pre-downloaded Robolectric runtime (set ROBOLECTRIC_DEPS_DIR) to avoid network fetches.
            System.getenv("ROBOLECTRIC_DEPS_DIR")?.let {
                test.systemProperty("robolectric.offline", "true")
                test.systemProperty("robolectric.dependency.dir", it)
            }
        }
    }
    lint {
        // Security-relevant checks fail the build instead of only warning.
        error += listOf(
            "ExportedReceiver", "ExportedService", "ExportedContentProvider", "SetJavaScriptEnabled",
            "JavascriptInterface", "AddJavascriptInterface", "HardcodedDebugMode", "WorldReadableFiles",
            "WorldWriteableFiles", "UnsafeProtectedBroadcastReceiver", "TrustAllX509TrustManager",
            "BadHostnameVerifier", "SSLCertificateSocketFactoryGetInsecure", "PackagedPrivateKey",
        )
        checkReleaseBuilds = true
    }
}

tasks.named("preBuild") { dependsOn(copyWebApp) }

configurations.configureEach {
    // Not needed by this app; dropping it removes an exported (DUMP-protected) receiver,
    // so the launcher screen is the only component reachable from other apps.
    exclude(group = "androidx.profileinstaller", module = "profileinstaller")
}

dependencies {
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.activity:activity-ktx:1.11.0")
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.16")
    testImplementation("androidx.test:core:1.6.1")
}
