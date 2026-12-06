package com.mustafaelzoghby.awtarmusic;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BackgroundAudio")
public class BackgroundAudioPlugin extends Plugin {
    private static BackgroundAudioPlugin instance;

    @Override
    public void load() {
        super.load();
        instance = this;
    }

    public static void dispatchAction(String action) {
        if (instance != null) {
            JSObject payload = new JSObject();
            payload.put("action", action);
            instance.notifyListeners("mediaAction", payload);
        }
    }

    @PluginMethod
    public void startOrUpdate(PluginCall call) {
        String title = call.getString("title", "Awtar Music");
        String artist = call.getString("artist", "Playing");
        boolean isPlaying = Boolean.TRUE.equals(call.getBoolean("isPlaying", false));

        Intent intent = new Intent(getContext(), MusicPlaybackService.class);
        intent.setAction(MusicPlaybackService.ACTION_UPDATE);
        intent.putExtra(MusicPlaybackService.EXTRA_TITLE, title);
        intent.putExtra(MusicPlaybackService.EXTRA_ARTIST, artist);
        intent.putExtra(MusicPlaybackService.EXTRA_IS_PLAYING, isPlaying);

        ContextCompat.startForegroundService(getContext(), intent);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Intent intent = new Intent(getContext(), MusicPlaybackService.class);
        intent.setAction(MusicPlaybackService.ACTION_STOP);
        getContext().startService(intent);
        call.resolve();
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (
                ContextCompat.checkSelfPermission(
                    getContext(),
                    Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[] { Manifest.permission.POST_NOTIFICATIONS },
                    2042
                );
            }
        }
        call.resolve();
    }
}
