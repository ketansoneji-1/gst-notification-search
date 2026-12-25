# The web page calls these methods by name, so R8 must keep them.
-keepclassmembers class com.kbsc.bhavbook.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
}
