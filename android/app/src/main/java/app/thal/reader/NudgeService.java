package app.thal.reader;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;

/**
 * Watches which app is in front, and nothing inside it. When it is one the reader chose,
 * their book slides up over it. Carrying on is always one tap, and buys ten quiet minutes.
 */
public class NudgeService extends Service {
    static final String PREFS = "nudge";
    static volatile boolean running = false;
    private static final long QUIET = 10 * 60_000L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Set<String> watched = new HashSet<>();
    private UsageStatsManager usage;
    private PowerManager power;
    private WindowManager windows;
    private View card;
    private String front = "";
    private long seenTo;
    private long quietUntil = 0;

    private final Runnable look = new Runnable() {
        @Override
        public void run() {
            boolean awake = power.isInteractive();
            if (awake) check();
            else hide();
            handler.postDelayed(this, awake ? 1500 : 6000);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        usage = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        power = (PowerManager) getSystemService(Context.POWER_SERVICE);
        windows = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        seenTo = System.currentTimeMillis() - 60_000;
        running = true;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0;
        ServiceCompat.startForeground(this, 1, notification(), type);
        watched.clear();
        try {
            JSONArray list = new JSONArray(prefs().getString("packages", "[]"));
            for (int i = 0; i < list.length(); i++) watched.add(list.getString(i));
        } catch (JSONException ignored) {
            // An unreadable list means nothing is watched.
        }
        handler.removeCallbacks(look);
        handler.post(look);
        return START_STICKY;
    }

    private SharedPreferences prefs() {
        return getSharedPreferences(PREFS, MODE_PRIVATE);
    }

    private Notification notification() {
        NotificationManager m = getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("nudge", getString(R.string.nudge_channel), NotificationManager.IMPORTANCE_MIN));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, "nudge")
            .setSmallIcon(R.drawable.ic_nudge)
            .setContentTitle(getString(R.string.nudge_running))
            .setContentText(prefs().getString("title", ""))
            .setContentIntent(open)
            .setOngoing(true)
            .build();
    }

    private void check() {
        long now = System.currentTimeMillis();
        UsageEvents events = usage.queryEvents(seenTo, now);
        if (events != null) {
            UsageEvents.Event e = new UsageEvents.Event();
            while (events.hasNextEvent()) {
                events.getNextEvent(e);
                // MOVE_TO_FOREGROUND has the same value as ACTIVITY_RESUMED on newer Android.
                if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) front = e.getPackageName();
            }
        }
        // Events can be written slightly late, so each look overlaps the one before.
        seenTo = now - 3000;
        if (!watched.contains(front)) hide();
        else if (card == null && SystemClock.elapsedRealtime() > quietUntil) show();
    }

    private void show() {
        if (!Settings.canDrawOverlays(this)) return;
        card = buildCard();
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.BOTTOM;
        p.windowAnimations = android.R.style.Animation_InputMethod;
        try {
            windows.addView(card, p);
        } catch (WindowManager.BadTokenException | SecurityException e) {
            card = null; // The permission was taken away between the check and now.
        }
    }

    private void hide() {
        if (card == null) return;
        windows.removeView(card);
        card = null;
    }

    private void rest() {
        quietUntil = SystemClock.elapsedRealtime() + QUIET;
        hide();
    }

    private void read() {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int book = prefs().getInt("bookId", 0);
        if (book > 0) i.setAction(Intent.ACTION_VIEW).setData(Uri.parse("thal://read/" + book));
        startActivity(i);
        rest();
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private TextView text(String s, float size, int color, Typeface face) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setTypeface(face);
        return t;
    }

    private Button button(int label, int fill, int ink, Runnable act) {
        Button b = new Button(this, null, 0);
        b.setText(label);
        b.setTextSize(16);
        b.setTextColor(ink);
        b.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(48));
        b.setPadding(dp(18), 0, dp(18), 0);
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setCornerRadius(dp(6));
        b.setBackground(g);
        b.setClickable(true);
        b.setOnClickListener(v -> act.run());
        return b;
    }

    private View buildCard() {
        int ink = Color.parseColor("#14241D");
        int stain;
        try {
            stain = Color.parseColor(prefs().getString("color", "#d42e57"));
        } catch (IllegalArgumentException e) {
            stain = Color.parseColor("#d42e57");
        }
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundColor(Color.parseColor("#EEF2EE"));

        // The side of the book is the top of the card, so it looks like the book was set down on the feed.
        box.addView(new PageEdge(this, prefs().getFloat("read", 0), stain), new LinearLayout.LayoutParams(-1, dp(34)));

        LinearLayout in = new LinearLayout(this);
        in.setOrientation(LinearLayout.VERTICAL);
        in.setPadding(dp(20), dp(16), dp(20), dp(28));
        in.addView(text(getString(R.string.nudge_ask), 24, ink, Typeface.create("sans-serif", Typeface.BOLD)));
        in.addView(text(prefs().getString("title", ""), 16, Color.parseColor("#51625A"), Typeface.DEFAULT));
        String line = prefs().getString("line", "");
        if (!line.isEmpty()) {
            TextView t = text(line, 18, ink, Typeface.SERIF);
            t.setMaxLines(3);
            t.setEllipsize(TextUtils.TruncateAt.END);
            t.setLineSpacing(0, 1.25f);
            t.setPadding(0, dp(12), 0, 0);
            in.addView(t);
        }
        LinearLayout row = new LinearLayout(this);
        row.setPadding(0, dp(18), 0, 0);
        row.addView(button(R.string.nudge_read, ink, Color.WHITE, this::read), new LinearLayout.LayoutParams(0, -2, 1));
        row.addView(button(R.string.nudge_go, Color.TRANSPARENT, ink, this::rest));
        in.addView(row);
        box.addView(in);
        return box;
    }

    /** Pages seen from the side: stained as far as they have been read. */
    private static class PageEdge extends View {
        private final float read;
        private final int stain;
        private final Paint paint = new Paint();

        PageEdge(Context c, float read, int stain) {
            super(c);
            this.read = Math.max(0, Math.min(1, read));
            this.stain = stain;
        }

        @Override
        protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), d = getResources().getDisplayMetrics().density;
            c.drawColor(Color.WHITE);
            paint.setColor(stain);
            c.drawRect(0, 0, w * read, h, paint);
            paint.setColor(Color.argb(38, 20, 36, 29));
            for (float x = 0; x < w; x += 3 * d) c.drawRect(x, 0, x + d, h, paint);
            for (int q = 1; q < 4; q++) {
                paint.setColor(read * 4 >= q ? Color.parseColor("#F2A900") : Color.parseColor("#51625A"));
                c.drawRect(w * q / 4 - 3 * d, 0, w * q / 4 + 3 * d, 9 * d, paint);
            }
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(look);
        hide();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
