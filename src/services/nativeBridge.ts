import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

export type NativeMediaAction = 'play' | 'pause' | 'next' | 'prev' | 'stop';

interface BackgroundAudioPluginInterface {
  startOrUpdate(options: { title: string; artist: string; isPlaying: boolean }): Promise<void>;
  stop(): Promise<void>;
  requestNotificationPermission(): Promise<void>;
  addListener(
    eventName: 'mediaAction',
    listenerFunc: (data: { action: NativeMediaAction }) => void
  ): Promise<PluginListenerHandle>;
}

const BackgroundAudio = registerPlugin<BackgroundAudioPluginInterface>('BackgroundAudio');

export async function initNativeMobile(onHardwareBack: () => boolean): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#07090f' });
  } catch {
    // ignore if unsupported
  }

  try {
    await BackgroundAudio.requestNotificationPermission();
  } catch {
    // ignore
  }

  const listener = await CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onHardwareBack();
    if (!handled) {
      if (canGoBack) {
        window.history.back();
      } else {
        // Minimize instead of killing so background audio keeps playing!
        CapApp.minimizeApp().catch(() => {});
      }
    }
  });

  return () => {
    listener.remove().catch(() => {});
  };
}

export async function updateNativePlaybackNotification(payload: {
  title: string;
  artist: string;
  isPlaying: boolean;
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await BackgroundAudio.startOrUpdate(payload);
  } catch {
    // ignore
  }
}

export async function stopNativePlayback(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await BackgroundAudio.stop();
  } catch {
    // ignore
  }
}

export function subscribeNativeMediaActions(
  onAction: (action: NativeMediaAction) => void
): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }
  let handle: PluginListenerHandle | null = null;
  BackgroundAudio.addListener('mediaAction', (data) => {
    if (data?.action) {
      onAction(data.action);
    }
  })
    .then((h) => {
      handle = h;
    })
    .catch(() => {});

  return () => {
    handle?.remove().catch(() => {});
  };
}
