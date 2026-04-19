package com.vinatime.precision;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AutoClicker")
public class AutoClickerPlugin extends Plugin {

    @PluginMethod
    public void performClick(PluginCall call) {
        Integer x = call.getInt("x");
        Integer y = call.getInt("y");

        if (x == null || y == null) {
            call.reject("Must provide x and y coordinates");
            return;
        }

        if (AutoClickService.instance != null) {
            AutoClickService.instance.click(x, y);
            JSObject ret = new JSObject();
            ret.put("success", true);
            call.resolve(ret);
        } else {
            call.reject("ACCESSIBILITY_DISABLED");
        }
    }

    @PluginMethod
    public void checkAccessibility(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("enabled", AutoClickService.instance != null);
        call.resolve(ret);
    }
}
