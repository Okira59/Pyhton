package com.okira.diptavan;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/** Yaklaşık 15 dakikada bir botun panel verisini kontrol eder, yeni sinyal/kapanış varsa bildirim gösterir. */
public class SignalJob extends JobService {
    static final String DATA = BuildConfig.DATA;
    static final String CHANNEL = "sinyaller";
    static final int JOB_ID = 1;
    // bildirim metinleri: panelde seçilen dil (tr, en, de, pl, uk, ja, fr)
    static final String[] LANGS = {"tr", "en", "de", "pl", "uk", "ja", "fr"};
    static final String[][] TXT = {
            {"Giriş: ", "Entry: ", "Einstieg: ", "Wejście: ", "Вхід: ", "エントリー: ", "Entrée : "},
            {" İŞLEM KAPANDI – ", " TRADE CLOSED – ", " TRADE GESCHLOSSEN – ", " POZYCJA ZAMKNIĘTA – ", " УГОДУ ЗАКРИТО – ", " 決済 – ", " TRADE CLÔTURÉ – "},
            {" sinyalleri", " signals", " Signale", " sygnały", " сигнали", " シグナル", " signaux"},
            {"İz süren stop (zirve kâr", "Trailing stop (peak profit", "Trailing-Stop (Spitzengewinn", "Trailing stop (szczyt zysku", "Трейлінг-стоп (пік прибутку", "トレーリングストップ (最大利益", "Stop suiveur (gain max"},
            {"zarar durdur", "stop loss", "Stop-Loss", "stop loss", "стоп-лос", "損切り", "stop loss"},
            {"anlık fiyat", "live price", "aktueller Kurs", "cena bieżąca", "поточна ціна", "現在値", "prix actuel"},
    };

    static int lang(Context c) {
        String l = c.getSharedPreferences("durum", MODE_PRIVATE).getString("lang", "tr");
        for (int i = 0; i < LANGS.length; i++) if (LANGS[i].equals(l)) return i;
        return 0;
    }

    static String reason(String r, int li) {
        for (int k = 3; k < TXT.length; k++) r = r.replace(TXT[k][0], TXT[k][li]);
        return r;
    }

    static void schedule(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js.getPendingJob(JOB_ID) != null) return;
        js.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(c, SignalJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(15 * 60 * 1000L)
                .setPersisted(true)
                .build());
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            try {
                check(this);
            } catch (Exception ignored) {
                // ağ hatası: sonraki çalışmada tekrar denenir
            }
            jobFinished(p, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;
    }

    static void check(Context c) throws Exception {
        JSONArray hist = new JSONObject(get(DATA + "?t=" + System.currentTimeMillis())).getJSONArray("history");
        SharedPreferences prefs = c.getSharedPreferences("durum", MODE_PRIVATE);
        long last = prefs.getLong("last_t", -1), max = last;
        for (int i = 0; i < hist.length(); i++) {
            JSONObject e = hist.getJSONObject(i);
            long t = e.getLong("t");
            if (t > max) max = t;
            if (last >= 0 && t > last) notify(c, (int) t + i, e);
        }
        prefs.edit().putLong("last_t", Math.max(max, 0)).apply();  // ilk çalışmada eski kayıtlar için bildirim gelmez; boş geçmiş de "görüldü" sayılır
    }

    static void notify(Context c, int id, JSONObject e) throws Exception {
        boolean buy = e.getInt("dir") == 1;
        boolean fut = "futures".equals(BuildConfig.KIND);
        String sym = fut ? e.getString("sym").replace("USDT", "") : "XAU/USD";
        boolean longShort = fut || "dip3".equals(BuildConfig.KIND);
        String side = longShort ? (buy ? "LONG" : "SHORT") : (buy ? "AL" : "SAT");
        int dp = e.optInt("dp", 2), li = lang(c);
        String title, text;
        if ("SINYAL".equals(e.getString("kind"))) {
            String what = "dip".equals(BuildConfig.KIND) ? (buy ? " (dip)" : " (tavan)") : "";
            title = (buy ? "🟢 " : "🔴 ") + side + what + " – " + sym;
            text = TXT[0][li] + fmt(e.getDouble("price"), dp);
        } else {
            double entry = e.getDouble("entry"), exit = e.getDouble("exit");
            // futures: $20 teminatlı işlemin $ sonucu; altın: 1 pip = 1 $
            double pnl = e.has("usd") ? e.getDouble("usd")
                    : fut ? e.getDouble("pct") * 0.2 : (buy ? 1 : -1) * (exit - entry);
            title = (pnl >= 0 ? "✅" : "❌") + TXT[1][li] + sym + " " + side;
            text = fmt(entry, dp) + " → " + fmt(exit, dp) + String.format(Locale.US, "  (%+.2f$)  ", pnl)
                    + reason(e.optString("reason"), li);
        }
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.app_name) + TXT[2][li], NotificationManager.IMPORTANCE_HIGH));
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(id, new Notification.Builder(c, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_notify_more)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build());
    }

    static String fmt(double v, int dp) {
        return String.format(Locale.US, "%." + dp + "f", v);
    }

    static String get(String url) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setConnectTimeout(15000);
        con.setReadTimeout(15000);
        try (InputStream in = con.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } finally {
            con.disconnect();
        }
    }
}
