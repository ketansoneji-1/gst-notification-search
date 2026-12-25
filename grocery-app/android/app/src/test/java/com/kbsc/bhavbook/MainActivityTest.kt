package com.kbsc.bhavbook

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class MainActivityTest {

    private val ctx: Context = ApplicationProvider.getApplicationContext()

    /** The build must copy grocery-app/web into the APK, otherwise the app opens blank. */
    @Test
    fun webAppIsPackaged() {
        val files = ctx.assets.list("www")!!.toSet()
        for (f in listOf("index.html", "styles.css", "core.js", "catalogue.js", "chart.js", "app.js")) {
            assertTrue("$f is missing from assets/www", f in files)
        }
        ctx.assets.open("www/fonts/anek-latin-latin-wdth-normal.woff2").use { assertTrue(it.read() >= 0) }
        val page = ctx.assets.open("www/index.html").bufferedReader().use { it.readText() }
        for (script in listOf("core.js", "catalogue.js", "chart.js", "app.js")) {
            assertTrue(page.contains("src=\"$script\""))
        }
    }

    @Test
    fun opensThePackagedAppAndNothingElse() {
        val activity = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        assertEquals(MainActivity.START_URL, shadowOf(activity.web).lastLoadedUrl)
        assertTrue(activity.web.settings.domStorageEnabled)
        assertFalse(activity.web.settings.allowFileAccess)
    }

    @Test
    fun asksForNoPermissions() {
        val info = ctx.packageManager.getPackageInfo(ctx.packageName, android.content.pm.PackageManager.GET_PERMISSIONS)
        val asked = info.requestedPermissions.orEmpty().filterNot { it.endsWith(".DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION") }
        assertTrue("Unexpected permissions: $asked", asked.isEmpty())
    }
}
