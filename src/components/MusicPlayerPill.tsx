import React from 'react';
import { Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';

interface MusicPlayerPillProps {
  hasMusic: boolean;
  musicTitle: string;
  isPlaying: boolean;
  isMuted: boolean;
  playbackBlocked?: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
}

export const MusicPlayerPill: React.FC<MusicPlayerPillProps> = ({
  hasMusic,
  musicTitle,
  isPlaying,
  isMuted,
  playbackBlocked = false,
  onTogglePlay,
  onToggleMute,
}) => {
  const showFallbackPrompt = hasMusic && playbackBlocked && !isPlaying;

  return (
    <div
      data-testid="music-player-bar"
      className="fixed top-3 left-3 sm:top-5 sm:left-5 z-40 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-white/85 backdrop-blur-md border border-[#E6CFC5] shadow-[0_8px_24px_-8px_rgba(122,74,56,0.2)]"
    >
      {/* Animated Music Icon / Bars */}
      <div
        aria-hidden="true"
        className="h-8 w-8 rounded-xl bg-[#FAD1DF]/60 text-[#C94162] flex items-center justify-center shrink-0"
      >
        {isPlaying && hasMusic && !isMuted ? (
          <div className="flex items-end gap-0.5 h-3.5">
            <span className="w-0.5 h-full bg-[#C94162] rounded-full animate-eq-1" />
            <span className="w-0.5 h-full bg-[#C94162] rounded-full animate-eq-2" />
            <span className="w-0.5 h-full bg-[#C94162] rounded-full animate-eq-3" />
          </div>
        ) : (
          <Music className="w-4 h-4" />
        )}
      </div>

      {/* Track status label */}
      <span
        className={`${
          showFallbackPrompt ? 'inline-block' : 'hidden sm:inline-block'
        } max-w-[140px] truncate text-xs font-medium text-[#5C3A31] px-1`}
      >
        {showFallbackPrompt
          ? 'Tap Play for music'
          : hasMusic
            ? musicTitle || 'Our Song'
            : 'No song added'}
      </span>

      {/* Play / Pause Button */}
      <button
        type="button"
        onClick={onTogglePlay}
        disabled={!hasMusic}
        aria-label={isPlaying ? 'Pause background music' : 'Play background music'}
        title={
          hasMusic
            ? isPlaying
              ? 'Pause music'
              : 'Play music'
            : 'Upload a song in Customization Studio'
        }
        className={`h-9 min-h-[36px] rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-default ${
          showFallbackPrompt
            ? 'px-2.5 bg-[#E65C7B] text-white hover:bg-[#D64969] shadow-xs'
            : 'w-9 min-w-[36px] text-[#4B2E26] hover:bg-[#FCE8EF]'
        }`}
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        {showFallbackPrompt && (
          <span className="text-xs font-semibold whitespace-nowrap">Play</span>
        )}
      </button>

      {/* Mute / Unmute Button */}
      <button
        type="button"
        onClick={onToggleMute}
        disabled={!hasMusic}
        aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
        title={isMuted ? 'Unmute' : 'Mute'}
        className="h-9 w-9 min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#4B2E26] hover:bg-[#FCE8EF] disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
      >
        {isMuted ? (
          <VolumeX className="w-4 h-4 text-[#B43F61]" />
        ) : (
          <Volume2 className="w-4 h-4" />
        )}
      </button>
    </div>
  );
};
