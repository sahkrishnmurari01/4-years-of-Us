import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import type {
  AnniversaryConfig,
  MediaAssetUrls,
  PageId,
  StudioTab,
} from './types/anniversary';
import {
  GALLERY_SLOT_COUNT,
  createDefaultConfig,
  parseInitialPageFromSearch,
} from './utils/anniversaryState';
import {
  clearAllAnniversaryStorage,
  deleteMediaBlobFromStorage,
  importKeepsakeBundleToStorage,
  loadAnniversaryStorage,
  saveConfigToStorage,
  saveMediaBlobToStorage,
} from './utils/indexedDbStorage';
import type { KeepsakeBundle } from './utils/keepsakeBundle';
import {
  HEART_TRANSITION_LOCK_MS,
  canTriggerHeartTransition,
  getCelebrationBurstConfig,
  shouldStartMusicOnHeartClick,
  type CelebrationBurstConfig,
} from './utils/heartInteraction';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { CelebrationConfetti } from './components/CelebrationConfetti';
import { MusicPlayerPill } from './components/MusicPlayerPill';
import { PageWelcome } from './components/PageWelcome';
import { PageLoveLetter } from './components/PageLoveLetter';
import { PageMemoriesGallery } from './components/PageMemoriesGallery';
import { PageFinalSurprise } from './components/PageFinalSurprise';
import { LightboxModal, type LightboxItem } from './components/LightboxModal';
import { CustomizationPanel } from './components/CustomizationPanel';

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>(() =>
    typeof window !== 'undefined'
      ? parseInitialPageFromSearch(window.location.search)
      : 1
  );
  const [config, setConfig] = useState<AnniversaryConfig>(createDefaultConfig);
  const [mediaUrls, setMediaUrls] = useState<MediaAssetUrls>({
    photoUrls: Array.from({ length: GALLERY_SLOT_COUNT }, () => null),
    finalImageUrl: null,
    musicUrl: null,
  });

  // Studio modal hidden by default so the surprise recipient sees a pure romantic view
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('welcome');

  // Lightbox state ('gallery' or 'final')
  const [lightboxMode, setLightboxMode] = useState<'gallery' | 'final' | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Persistent background audio state across all 4 sequential pages
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const userPausedRef = useRef(false);

  // Heart transition lock + romantic celebration bursts
  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const burstCounterRef = useRef(0);
  const [celebrationBurst, setCelebrationBurst] =
    useState<CelebrationBurstConfig | null>(null);

  // Load persisted text + media blobs from IndexedDB on startup
  useEffect(() => {
    let active = true;
    loadAnniversaryStorage().then(({ config: loadedConfig, mediaUrls: loadedUrls }) => {
      if (!active) return;
      setConfig(loadedConfig);
      setMediaUrls(loadedUrls);
    });
    return () => {
      active = false;
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  // Preload newly uploaded audio without restarting or resetting on page changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!mediaUrls.musicUrl) {
      audio.pause();
      setIsPlaying(false);
      setPlaybackBlocked(false);
      return;
    }

    audio.loop = true;
    audio.muted = isMuted;
  }, [mediaUrls.musicUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const lockTransitionBriefly = useCallback(() => {
    isTransitioningRef.current = true;
    setIsTransitioning(true);
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      isTransitioningRef.current = false;
      setIsTransitioning(false);
      transitionTimerRef.current = null;
    }, HEART_TRANSITION_LOCK_MS);
  }, []);

  const triggerCelebration = useCallback((fromPage: PageId) => {
    burstCounterRef.current += 1;
    setCelebrationBurst(getCelebrationBurstConfig(fromPage, burstCounterRef.current));
  }, []);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !mediaUrls.musicUrl) return;

    if (!audio.paused) {
      userPausedRef.current = true;
      audio.pause();
      setIsPlaying(false);
      setPlaybackBlocked(false);
    } else {
      userPausedRef.current = false;
      audio.muted = isMuted;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setPlaybackBlocked(false);
          })
          .catch(() => {
            setIsPlaying(false);
            setPlaybackBlocked(true);
          });
      } else {
        setIsPlaying(true);
        setPlaybackBlocked(false);
      }
    }
  }, [isMuted, mediaUrls.musicUrl]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const handleBeginStory = () => {
    if (!canTriggerHeartTransition(isTransitioningRef.current)) return;

    const audio = audioRef.current;
    const shouldStart = shouldStartMusicOnHeartClick({
      page: 1,
      hasMusic: Boolean(mediaUrls.musicUrl),
      isAlreadyPlaying: Boolean(audio && !audio.paused),
      userPaused: userPausedRef.current,
      isTransitioning: isTransitioningRef.current,
    });

    // Lock transition immediately so rapid double-taps cannot duplicate or skip pages
    lockTransitionBriefly();
    triggerCelebration(1);

    // Call audio.play() synchronously inside the click handler for iOS Safari / Android Chrome / WhatsApp WebView
    if (shouldStart && audio) {
      audio.muted = isMuted;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setPlaybackBlocked(false);
          })
          .catch(() => {
            setIsPlaying(false);
            setPlaybackBlocked(true);
          });
      } else {
        setIsPlaying(true);
        setPlaybackBlocked(false);
      }
    }

    setCurrentPage(2);
    scrollToTop();
  };

  const handleHeartAdvance = (fromPage: 2 | 3) => {
    if (!canTriggerHeartTransition(isTransitioningRef.current)) return;

    lockTransitionBriefly();
    triggerCelebration(fromPage);
    setCurrentPage(fromPage === 2 ? 3 : 4);
    scrollToTop();
  };

  const handleNavigatePage = (nextPage: PageId) => {
    setCurrentPage(nextPage);
    scrollToTop();
  };

  const handleSaveConfig = async (nextConfig: AnniversaryConfig) => {
    setConfig(nextConfig);
    await saveConfigToStorage(nextConfig);
  };

  const handleUploadPhoto = async (index: number, file: File) => {
    const newUrl = await saveMediaBlobToStorage(`photo-${index}`, file, file.name);
    setMediaUrls((prev) => {
      const oldUrl = prev.photoUrls[index];
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      const nextUrls = [...prev.photoUrls];
      nextUrls[index] = newUrl;
      return { ...prev, photoUrls: nextUrls };
    });

    setConfig((prev) => {
      const nextConfig: AnniversaryConfig = {
        ...prev,
        photos: prev.photos.map((slot, idx) =>
          idx === index
            ? { ...slot, hasMedia: true, fileName: file.name }
            : slot
        ),
      };
      void saveConfigToStorage(nextConfig);
      return nextConfig;
    });
  };

  const handleRemovePhoto = async (index: number) => {
    await deleteMediaBlobFromStorage(`photo-${index}`);
    setMediaUrls((prev) => {
      const oldUrl = prev.photoUrls[index];
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      const nextUrls = [...prev.photoUrls];
      nextUrls[index] = null;
      return { ...prev, photoUrls: nextUrls };
    });

    setConfig((prev) => {
      const nextConfig: AnniversaryConfig = {
        ...prev,
        photos: prev.photos.map((slot, idx) =>
          idx === index
            ? { ...slot, hasMedia: false, fileName: undefined }
            : slot
        ),
      };
      void saveConfigToStorage(nextConfig);
      return nextConfig;
    });
  };

  const handleUploadFinalImage = async (file: File) => {
    const newUrl = await saveMediaBlobToStorage('final-image', file, file.name);
    setMediaUrls((prev) => {
      if (prev.finalImageUrl) URL.revokeObjectURL(prev.finalImageUrl);
      return { ...prev, finalImageUrl: newUrl };
    });

    setConfig((prev) => {
      const nextConfig: AnniversaryConfig = {
        ...prev,
        hasFinalImage: true,
        finalImageFileName: file.name,
      };
      void saveConfigToStorage(nextConfig);
      return nextConfig;
    });
  };

  const handleRemoveFinalImage = async () => {
    await deleteMediaBlobFromStorage('final-image');
    setMediaUrls((prev) => {
      if (prev.finalImageUrl) URL.revokeObjectURL(prev.finalImageUrl);
      return { ...prev, finalImageUrl: null };
    });

    setConfig((prev) => {
      const nextConfig: AnniversaryConfig = {
        ...prev,
        hasFinalImage: false,
        finalImageFileName: undefined,
      };
      void saveConfigToStorage(nextConfig);
      return nextConfig;
    });
  };

  const handleUploadMusic = async (file: File) => {
    const newUrl = await saveMediaBlobToStorage('bg-music', file, file.name);
    userPausedRef.current = false;
    setPlaybackBlocked(false);
    setMediaUrls((prev) => {
      if (prev.musicUrl) URL.revokeObjectURL(prev.musicUrl);
      return { ...prev, musicUrl: newUrl };
    });

    setConfig((prev) => {
      const nextConfig: AnniversaryConfig = {
        ...prev,
        hasMusic: true,
        musicTitle: file.name,
      };
      void saveConfigToStorage(nextConfig);
      return nextConfig;
    });
  };

  const handleRemoveMusic = async () => {
    await deleteMediaBlobFromStorage('bg-music');
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setMediaUrls((prev) => {
      if (prev.musicUrl) URL.revokeObjectURL(prev.musicUrl);
      return { ...prev, musicUrl: null };
    });

    setConfig((prev) => {
      const nextConfig: AnniversaryConfig = {
        ...prev,
        hasMusic: false,
        musicTitle: '',
      };
      void saveConfigToStorage(nextConfig);
      return nextConfig;
    });
  };

  const revokeCurrentObjectUrls = (urls: MediaAssetUrls) => {
    urls.photoUrls.forEach((u) => {
      if (u && u.startsWith('blob:')) URL.revokeObjectURL(u);
    });
    if (urls.finalImageUrl && urls.finalImageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(urls.finalImageUrl);
    }
    if (urls.musicUrl && urls.musicUrl.startsWith('blob:')) {
      URL.revokeObjectURL(urls.musicUrl);
    }
  };

  const handleImportBundle = async (
    bundle: KeepsakeBundle
  ): Promise<AnniversaryConfig> => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    userPausedRef.current = false;
    setIsPlaying(false);
    setPlaybackBlocked(false);
    revokeCurrentObjectUrls(mediaUrls);

    const { config: importedConfig, mediaUrls: importedUrls } =
      await importKeepsakeBundleToStorage(bundle);
    setConfig(importedConfig);
    setMediaUrls(importedUrls);
    return importedConfig;
  };

  const handleResetAll = async (): Promise<AnniversaryConfig> => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    userPausedRef.current = false;
    setIsPlaying(false);
    setPlaybackBlocked(false);
    await clearAllAnniversaryStorage();
    revokeCurrentObjectUrls(mediaUrls);

    const { config: freshConfig, mediaUrls: freshUrls } =
      await loadAnniversaryStorage();
    setConfig(freshConfig);
    setMediaUrls(freshUrls);
    return freshConfig;
  };

  const openStudioToTab = (tab: StudioTab) => {
    setStudioTab(tab);
    setStudioOpen(true);
  };

  // Build lightbox items list for active uploaded gallery photos
  const galleryLightboxEntries = useMemo(() => {
    const items: Array<{ slotIndex: number; item: LightboxItem }> = [];
    config.photos.forEach((slot, idx) => {
      const url = mediaUrls.photoUrls[idx];
      if (url) {
        items.push({
          slotIndex: idx,
          item: {
            url,
            caption: slot.caption,
            label: `Memory ${String(idx + 1).padStart(2, '0')} of 10`,
          },
        });
      }
    });
    return items;
  }, [config.photos, mediaUrls.photoUrls]);

  const activeLightboxItems: LightboxItem[] = useMemo(() => {
    if (lightboxMode === 'final' && mediaUrls.finalImageUrl) {
      return [
        {
          url: mediaUrls.finalImageUrl,
          caption: config.finalClosingLine,
          label: 'Final Surprise',
        },
      ];
    }
    if (lightboxMode === 'gallery') {
      return galleryLightboxEntries.map((entry) => entry.item);
    }
    return [];
  }, [
    config.finalClosingLine,
    galleryLightboxEntries,
    lightboxMode,
    mediaUrls.finalImageUrl,
  ]);

  const handleSelectPhotoForLightbox = (slotIdx: number) => {
    const entryIndex = galleryLightboxEntries.findIndex(
      (entry) => entry.slotIndex === slotIdx
    );
    if (entryIndex >= 0) {
      setLightboxMode('gallery');
      setLightboxIndex(entryIndex);
    }
  };

  return (
    <div className="relative min-h-screen w-full sunlit-canvas text-[#4B2E26] selection:bg-[#FAD1DF] selection:text-[#4B2E26]">
      {/* Persistent audio element across all four pages */}
      <audio
        ref={audioRef}
        src={mediaUrls.musicUrl ?? undefined}
        loop
        playsInline
        preload="auto"
        onPlay={() => {
          setIsPlaying(true);
          setPlaybackBlocked(false);
        }}
        onPause={() => {
          setIsPlaying(false);
        }}
        onError={() => {
          setIsPlaying(false);
          if (mediaUrls.musicUrl) {
            setPlaybackBlocked(true);
          }
        }}
      />

      <AmbientBackdrop />

      {/* 2-3s Romantic Celebration Confetti Overlay */}
      <CelebrationConfetti
        burst={celebrationBurst}
        onComplete={(completedId) => {
          setCelebrationBurst((current) =>
            current && current.id === completedId ? null : current
          );
        }}
      />

      {/* Persistent Music Controls */}
      <MusicPlayerPill
        hasMusic={Boolean(mediaUrls.musicUrl)}
        musicTitle={config.musicTitle}
        isPlaying={isPlaying}
        isMuted={isMuted}
        playbackBlocked={playbackBlocked}
        onTogglePlay={handleTogglePlay}
        onToggleMute={handleToggleMute}
      />

      {/* Discreet Settings Icon (hidden studio by default) */}
      <button
        type="button"
        onClick={() => setStudioOpen(true)}
        aria-label="Open customization studio"
        data-testid="open-studio-btn"
        title="Customize this surprise"
        className="fixed top-3 right-3 sm:top-5 sm:right-5 z-40 h-11 w-11 rounded-2xl bg-white/80 backdrop-blur-md border border-[#E6CFC5] text-[#6B463C] hover:text-[#4B2E26] hover:bg-white shadow-[0_8px_24px_-8px_rgba(122,74,56,0.18)] flex items-center justify-center transition-colors cursor-pointer"
      >
        <Settings className="w-5 h-5" />
      </button>

      {/* Main Sequential 4-Page Experience */}
      <main data-current-page={currentPage} className="relative z-10 w-full">
        {currentPage === 1 && (
          <PageWelcome
            config={config}
            onBeginStory={handleBeginStory}
            isTransitioning={isTransitioning}
          />
        )}

        {currentPage === 2 && (
          <PageLoveLetter
            config={config}
            onBack={() => handleNavigatePage(1)}
            onNext={() => handleHeartAdvance(2)}
            onOpenStudioTab={openStudioToTab}
            isTransitioning={isTransitioning}
          />
        )}

        {currentPage === 3 && (
          <PageMemoriesGallery
            config={config}
            photoUrls={mediaUrls.photoUrls}
            onUploadPhoto={handleUploadPhoto}
            onSelectPhotoForLightbox={handleSelectPhotoForLightbox}
            onBack={() => handleNavigatePage(2)}
            onNext={() => handleHeartAdvance(3)}
            isTransitioning={isTransitioning}
          />
        )}

        {currentPage === 4 && (
          <PageFinalSurprise
            config={config}
            finalImageUrl={mediaUrls.finalImageUrl}
            onUploadFinalImage={handleUploadFinalImage}
            onOpenFinalLightbox={() => {
              if (mediaUrls.finalImageUrl) {
                setLightboxMode('final');
                setLightboxIndex(0);
              }
            }}
            onBack={() => handleNavigatePage(3)}
            onReplay={() => handleNavigatePage(1)}
            onOpenStudioTab={openStudioToTab}
          />
        )}
      </main>

      {/* Fullscreen Photo Lightbox */}
      <LightboxModal
        items={activeLightboxItems}
        activeIndex={lightboxIndex}
        onClose={() => {
          setLightboxMode(null);
          setLightboxIndex(null);
        }}
        onNavigate={(nextIdx) => setLightboxIndex(nextIdx)}
      />

      {/* Hidden-by-Default Customization Studio */}
      <CustomizationPanel
        isOpen={studioOpen}
        activeTab={studioTab}
        onTabChange={setStudioTab}
        config={config}
        mediaUrls={mediaUrls}
        isMusicPlaying={isPlaying}
        onToggleMusicPreview={handleTogglePlay}
        onSaveConfig={handleSaveConfig}
        onUploadPhoto={handleUploadPhoto}
        onRemovePhoto={handleRemovePhoto}
        onUploadFinalImage={handleUploadFinalImage}
        onRemoveFinalImage={handleRemoveFinalImage}
        onUploadMusic={handleUploadMusic}
        onRemoveMusic={handleRemoveMusic}
        onImportBundle={handleImportBundle}
        onResetAll={handleResetAll}
        onPreviewPage={handleNavigatePage}
        onClose={() => setStudioOpen(false)}
      />
    </div>
  );
}
