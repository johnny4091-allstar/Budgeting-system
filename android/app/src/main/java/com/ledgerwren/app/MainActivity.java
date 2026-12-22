package com.ledgerwren.app;

import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(LedgerwrenPlugin.class);
        super.onCreate(state);
        if (BuildConfig.TEST_UPDATES) WebView.setWebContentsDebuggingEnabled(true); // only in copies built for testing
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false); // keeps balances out of the recent apps list
    }
}
