import { useState } from 'react';
import { ListMusic, Plus, X } from 'lucide-react';
import { t } from '../services/i18n';
import type { Lang, Playlist, Track } from '../types/music';

interface PlaylistModalProps {
  lang: Lang;
  track: Track | null;
  playlists: Playlist[];
  onClose: () => void;
  onAddTrack: (playlistId: string, track: Track) => void;
  onCreatePlaylist: (name: string, initialTrack?: Track) => void;
}

export function PlaylistModal({
  lang,
  track,
  playlists,
  onClose,
  onAddTrack,
  onCreatePlaylist,
}: PlaylistModalProps) {
  const [name, setName] = useState('');
  const copy = t(lang);

  if (!track) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreatePlaylist(name.trim(), track);
    setName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#121420] border border-white/10 p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white">{copy.addToPlaylist}</h3>
            <p className="text-xs text-white/55 truncate max-w-[260px] mt-0.5">{track.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Existing playlists */}
        <div className="max-h-56 overflow-y-auto space-y-2 pe-1">
          {playlists.length === 0 ? (
            <p className="text-xs text-white/45 py-4 text-center">{copy.playlistsEmpty}</p>
          ) : (
            playlists.map((pl) => (
              <button
                key={pl.id}
                onClick={() => {
                  onAddTrack(pl.id, track);
                  onClose();
                }}
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/5 transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--accent-primary)]/30 to-[var(--accent-secondary)]/30 flex items-center justify-center shrink-0">
                    <ListMusic className="w-5 h-5 text-[var(--accent-primary)]" />
                  </div>
                  <div className="text-start min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{pl.name}</div>
                    <div className="text-xs text-white/50">
                      {pl.tracks.length} {copy.tracksCount}
                    </div>
                  </div>
                </div>
                <Plus className="w-4 h-4 text-white/60" />
              </button>
            ))
          )}
        </div>

        {/* Create new playlist */}
        <form onSubmit={handleCreate} className="pt-3 border-t border-white/10 space-y-2.5">
          <label className="block text-xs font-medium text-white/70">{copy.createPlaylist}</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={copy.playlistNamePlaceholder}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[var(--accent-primary)]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-sm font-bold hover:opacity-90 transition cursor-pointer"
            >
              {copy.create}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
