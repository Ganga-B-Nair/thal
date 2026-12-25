package app.thal.reader;

import android.Manifest;
import android.app.AppOpsManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.PermissionState;

/** Lets the web side of Thal control the scroll nudge. */
@CapacitorPlugin(name = "Nudge", permissions = @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class NudgePlugin extends Plugin {

    static boolean canSeeApps(Context c) {
        AppOpsManager ops = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
        int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("usage", canSeeApps(getContext()));
        r.put("overlay", Settings.canDrawOverlays(getContext()));
        r.put("running", NudgeService.running);
        call.resolve(r);
    }

    @PluginMethod
    public void askUsage(PluginCall call) {
        open(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS), call);
    }

    @PluginMethod
    public void askOverlay(PluginCall call) {
        open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName())), call);
    }

    private void open(Intent i, PluginCall call) {
        try {
            getActivity().startActivity(i);
            call.resolve();
        } catch (android.content.ActivityNotFoundException e) {
            call.reject("This phone does not offer that setting.");
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        // Without this permission the nudge still works, but its notification is hidden. So ask once and go on.
        if (Build.VERSION.SDK_INT >= 33 && !NudgeService.running && getPermissionState("notify") == PermissionState.PROMPT) {
            requestPermissionForAlias("notify", call, "begin");
            return;
        }
        begin(call);
    }

    @PermissionCallback
    private void begin(PluginCall call) {
        if (!canSeeApps(getContext()) || !Settings.canDrawOverlays(getContext())) {
            call.reject("Allow usage access and display over apps first.");
            return;
        }
        JSArray packages = call.getArray("packages", new JSArray());
        getContext().getSharedPreferences(NudgeService.PREFS, Context.MODE_PRIVATE).edit()
            .putString("packages", packages.toString())
            .putString("title", call.getString("title", ""))
            .putString("line", call.getString("line", ""))
            .putString("color", call.getString("color", "#d42e57"))
            .putInt("bookId", call.getInt("bookId", 0))
            .putFloat("read", call.getDouble("read", 0.0).floatValue())
            .apply();
        ContextCompat.startForegroundService(getContext(), new Intent(getContext(), NudgeService.class));
        NudgeService.running = true;
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), NudgeService.class));
        NudgeService.running = false;
        call.resolve();
    }
}
