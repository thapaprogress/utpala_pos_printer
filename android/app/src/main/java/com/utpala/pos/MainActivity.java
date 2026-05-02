package com.utpala.pos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Register the custom SUNMI hardware plugin
        registerPlugin(SunmiHardwarePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
