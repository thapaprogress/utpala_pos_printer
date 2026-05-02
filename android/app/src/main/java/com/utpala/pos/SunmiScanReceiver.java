package com.utpala.pos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/**
 * Receives barcode/QR scan results from the SUNMI hardware scan head.
 * The scan data is forwarded to the WebView via a JavaScript event.
 */
public class SunmiScanReceiver extends BroadcastReceiver {
    private static final String TAG = "SunmiScanReceiver";

    // Callback interface for delivering scan results to the Activity/WebView
    public interface ScanResultCallback {
        void onScanResult(String data, String type);
    }

    private static ScanResultCallback sCallback;

    public static void setCallback(ScanResultCallback callback) {
        sCallback = callback;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        String action = intent.getAction();
        if ("com.sunmi.scanner.ACTION_DATA_CODE_RECEIVED".equals(action)) {
            String data = intent.getStringExtra("data");
            String type = intent.getStringExtra("source_byte");
            Log.d(TAG, "Scan received: " + data + " type: " + type);

            if (sCallback != null && data != null) {
                sCallback.onScanResult(data, type != null ? type : "UNKNOWN");
            }
        }
    }
}
