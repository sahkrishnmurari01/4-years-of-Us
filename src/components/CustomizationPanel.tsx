import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudDownload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileUp,
  ImagePlus,
  Link2,
  LogOut,
  MessageCircle,
  Music,
  Pause,
  Play,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import type {
  AnniversaryConfig,
  MediaAssetUrls,
  PageId,
  PhotoFrameStyle,
  StudioTab,
} from '../types/anniversary';
import {
  countUploadedPhotos,
  isValidAudioFile,
  isValidImageFile,
} from '../utils/anniversaryState';
import {
  exportCurrentKeepsakeBundle,
} from '../utils/indexedDbStorage';
import {
  type KeepsakeBundle,
  formatByteSize,
  parseKeepsakeBundle,
} from '../utils/keepsakeBundle';
import {
  type CloudSurpriseSummary,
  buildShareUrl,
  buildWhatsAppShareUrl,
  formatFirebaseAuthError,
} from '../utils/cloudShareHelpers';
import {
  fetchLatestUserSurpriseSummary,
  getSavedPublishedShareId,
  publishSurpriseToCloud,
} from '../utils/cloudSurpriseService';

interface CustomizationPanelProps {
  isOpen: boolean;
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  config: AnniversaryConfig;
  mediaUrls: MediaAssetUrls;
  isMusicPlaying: boolean;
  onToggleMusicPreview: () => void;
  onSaveConfig: (nextConfig: AnniversaryConfig) => Promise<void>;
  onUploadPhoto: (index: number, file: File) => Promise<void>;
  onRemovePhoto: (index: number) => Promise<void>;
  onUploadFinalImage: (file: File) => Promise<void>;
  onRemoveFinalImage: () => Promise<void>;
  onUploadMusic: (file: File) => Promise<void>;
  onRemoveMusic: () => Promise<void>;
  onImportBundle: (bundle: KeepsakeBundle) => Promise<AnniversaryConfig>;
  onResetAll: () => Promise<AnniversaryConfig>;
  onPreviewPage: (page: PageId) => void;
  onClose: () => void;
  currentUser: User | null;
  authReady: boolean;
  cloudSummary: CloudSurpriseSummary | null;
  cloudSyncRevision: number;
  onRestoreCloudSurprise: (shareId: string) => Promise<AnniversaryConfig | null>;
  onCloudSummaryUpdated: (summary: CloudSurpriseSummary | null) => void;
}

const TABS: Array<{ id: StudioTab; label: string; page: PageId }> = [
  { id: 'welcome', label: '1. Welcome', page: 1 },
  { id: 'letter', label: '2. Letter', page: 2 },
  { id: 'memories', label: '3. Photos (10)', page: 3 },
  { id: 'music', label: 'Music', page: 1 },
  { id: 'final', label: '4. Final Page', page: 4 },
  { id: 'publish', label: 'Save & Share', page: 1 },
];

export const CustomizationPanel: React.FC<CustomizationPanelProps> = ({
  isOpen,
  activeTab,
  onTabChange,
  config,
  mediaUrls,
  isMusicPlaying,
  onToggleMusicPreview,
  onSaveConfig,
  onUploadPhoto,
  onRemovePhoto,
  onUploadFinalImage,
  onRemoveFinalImage,
  onUploadMusic,
  onRemoveMusic,
  onImportBundle,
  onResetAll,
  onPreviewPage,
  onClose,
  currentUser,
  authReady,
  cloudSummary,
  cloudSyncRevision,
  onRestoreCloudSurprise,
  onCloudSummaryUpdated,
}) => {
  const [draft, setDraft] = useState<AnniversaryConfig>(config);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [publishedShareId, setPublishedShareId] = useState<string | null>(() =>
    getSavedPublishedShareId()
  );
  const [isPublishingLink, setIsPublishingLink] = useState(false);
  const [isRestoringCloud, setIsRestoringCloud] = useState(false);
  const [publishProgress, setPublishProgress] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Sync publishedShareId when a signed-in device discovers an existing cloud surprise
  useEffect(() => {
    if (cloudSummary?.shareId) {
      setPublishedShareId((prev) => prev || cloudSummary.shareId);
    }
  }, [cloudSummary]);

  const latestConfigRef = React.useRef(config);
  latestConfigRef.current = config;

  // Refresh draft immediately when background cloud restore completes on a new device/phone
  useEffect(() => {
    if (cloudSyncRevision > 0) {
      setDraft(latestConfigRef.current);
    }
  }, [cloudSyncRevision]);

  const wasOpenRef = React.useRef(isOpen);

  // Sync draft when panel opens, is closed, or media flags change externally
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (!isOpen || justOpened) {
      setDraft(config);
      return;
    }

    setDraft((prev) => ({
      ...prev,
      hasFinalImage: config.hasFinalImage,
      finalImageFileName: config.finalImageFileName,
      hasMusic: config.hasMusic,
      musicTitle: prev.musicTitle || config.musicTitle,
      photos: config.photos.map((slot, idx) => ({
        ...slot,
        caption: prev.photos[idx] ? prev.photos[idx].caption : slot.caption,
        frameStyle: prev.photos[idx] ? prev.photos[idx].frameStyle : slot.frameStyle,
      })),
    }));
  }, [config, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmReset(false);
      setSaveFeedback(null);
      setErrorFeedback(null);
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleSave = async () => {
    setErrorFeedback(null);
    await onSaveConfig(draft);
    setSaveFeedback('All changes saved to your browser!');
    setTimeout(() => setSaveFeedback(null), 3000);
  };

  const handlePreview = async () => {
    await onSaveConfig(draft);
    const matchedTab = TABS.find((t) => t.id === activeTab);
    onPreviewPage(matchedTab?.page ?? 1);
    onClose();
  };

  const handlePhotoUploadInput = async (
    index: number,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isValidImageFile(file)) {
      setErrorFeedback('Please choose a valid image file (JPG, PNG, WebP, GIF).');
      return;
    }
    setErrorFeedback(null);
    await onUploadPhoto(index, file);
    setSaveFeedback(`Photo ${index + 1} saved!`);
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  const handleFinalUploadInput = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isValidImageFile(file)) {
      setErrorFeedback('Please choose a valid image file (JPG, PNG, WebP, GIF).');
      return;
    }
    setErrorFeedback(null);
    await onUploadFinalImage(file);
    setSaveFeedback('Final surprise photo saved!');
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  const handleMusicUploadInput = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isValidAudioFile(file)) {
      setErrorFeedback('Please choose a valid audio file (MP3, WAV, M4A, OGG).');
      return;
    }
    setErrorFeedback(null);
    await onUploadMusic(file);
    setDraft((prev) => ({ ...prev, hasMusic: true, musicTitle: file.name }));
    setSaveFeedback('Background music uploaded and saved!');
    setTimeout(() => setSaveFeedback(null), 2500);
  };

  const updatePhotoSlot = (
    index: number,
    patch: Partial<{ caption: string; frameStyle: PhotoFrameStyle }>
  ) => {
    setDraft((prev) => ({
      ...prev,
      photos: prev.photos.map((slot, idx) =>
        idx === index ? { ...slot, ...patch } : slot
      ),
    }));
  };

  const handleExportDefaultBundle = async () => {
    try {
      setIsExporting(true);
      setErrorFeedback(null);
      await onSaveConfig(draft);
      const { jsonBlob, byteSize } = await exportCurrentKeepsakeBundle(draft);
      const downloadUrl = URL.createObjectURL(jsonBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = 'keepsake-bundle.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 2000);
      setSaveFeedback(
        `Exported keepsake-bundle.json (${formatByteSize(byteSize)}) with all photos, song, and letters.`
      );
    } catch {
      setErrorFeedback('Could not export keepsake bundle. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportBundleFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      setErrorFeedback(null);
      const text = await file.text();
      const parsed = parseKeepsakeBundle(JSON.parse(text));
      if (!parsed) {
        setErrorFeedback('Invalid keepsake-bundle.json file.');
        return;
      }
      const importedConfig = await onImportBundle(parsed);
      setDraft(importedConfig);
      setSaveFeedback('Keepsake bundle restored into this browser!');
      setTimeout(() => setSaveFeedback(null), 3500);
    } catch {
      setErrorFeedback('Could not read that bundle file. Make sure it is a valid keepsake-bundle.json.');
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      setErrorFeedback(null);
      await signInWithPopup(auth, googleProvider);
      setSaveFeedback('Signed in! Syncing your cloud surprise...');
      setTimeout(() => setSaveFeedback(null), 3000);
    } catch (err) {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      const friendly = formatFirebaseAuthError(err, host);
      if (friendly) {
        setErrorFeedback(friendly);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handlePublishWhatsAppLink = async (forceNewId = false) => {
    if (!currentUser) {
      await handleGoogleSignIn();
      return;
    }

    try {
      setIsPublishingLink(true);
      setErrorFeedback(null);
      setPublishProgress('Saving your text changes...');
      await onSaveConfig(draft);

      const { shareId } = await publishSurpriseToCloud({
        config: draft,
        ownerId: currentUser.uid,
        existingShareId: forceNewId ? null : publishedShareId,
        onProgress: (stepText) => setPublishProgress(stepText),
      });

      setPublishedShareId(shareId);
      const refreshedSummary = await fetchLatestUserSurpriseSummary(currentUser.uid).catch(
        () => null
      );
      if (refreshedSummary) {
        onCloudSummaryUpdated(refreshedSummary);
      }
      setSaveFeedback('Saved to cloud & WhatsApp surprise link is ready!');
      setTimeout(() => setSaveFeedback(null), 4000);
    } catch (err) {
      const message =
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : 'Could not save to cloud. Please check your connection and try again.';
      setErrorFeedback(message);
    } finally {
      setIsPublishingLink(false);
      setPublishProgress(null);
    }
  };

  const handleRestoreFromCloudClick = async () => {
    const targetShareId = cloudSummary?.shareId || publishedShareId;
    if (!targetShareId) return;
    try {
      setIsRestoringCloud(true);
      setErrorFeedback(null);
      const restoredConfig = await onRestoreCloudSurprise(targetShareId);
      if (restoredConfig) {
        setDraft(restoredConfig);
        setPublishedShareId(targetShareId);
        setSaveFeedback('Loaded your saved photos, letters, and song onto this phone!');
        setTimeout(() => setSaveFeedback(null), 4000);
      } else {
        setErrorFeedback('No saved cloud surprise was found for this link.');
      }
    } catch {
      setErrorFeedback('Could not load from cloud. Please check your connection and try again.');
    } finally {
      setIsRestoringCloud(false);
    }
  };

  const shareUrl =
    publishedShareId && typeof window !== 'undefined'
      ? buildShareUrl(window.location.origin, window.location.pathname, publishedShareId)
      : null;

  const whatsappUrl = shareUrl
    ? buildWhatsAppShareUrl(shareUrl, draft.partnerOneName, draft.partnerTwoName)
    : null;

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!shareUrl || !supportsNativeShare) return;
    try {
      await navigator.share({
        title: `${draft.partnerOneName} ❤️ ${draft.partnerTwoName}`,
        text: `I made an anniversary surprise for you! Tap to open with music:`,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setErrorFeedback('Could not copy automatically — please select and copy the link.');
    }
  };

  const uploadedCount = countUploadedPhotos(config.photos);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customization Studio"
      data-testid="customization-panel"
      className="fixed inset-0 z-50 flex justify-end bg-[#301B16]/50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[#FFFDF9] text-[#4B2E26] shadow-2xl border-l border-[#E8D2C6] flex flex-col overflow-hidden"
      >
        {/* Top Studio Header */}
        <header className="px-5 sm:px-6 py-4 border-b border-[#EFE0D8] bg-[#FFF8F2] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#4B2E26]">
              Surprise Customization Studio
            </h2>
            <p className="text-xs sm:text-sm text-[#7C584E]">
              Personalize text, photos, and music. Everything saves locally in your
              browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customization panel"
            className="h-10 w-10 rounded-xl border border-[#E6CFC5] bg-white text-[#5C3A31] hover:bg-[#FCE8EF] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Tab Bar */}
        <nav
          aria-label="Customization sections"
          className="px-4 sm:px-6 py-2.5 border-b border-[#EFE0D8] bg-white flex items-center gap-1.5 overflow-x-auto shrink-0"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FAD1DF] text-[#4B2E26] shadow-xs'
                    : 'text-[#7C584E] hover:bg-[#FFF4EE] hover:text-[#4B2E26]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Feedback Banner */}
        {(saveFeedback || errorFeedback) && (
          <div
            role="status"
            className={`px-5 py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2 shrink-0 ${
              errorFeedback
                ? 'bg-[#FDE2E6] text-[#9E2A43]'
                : 'bg-[#EAF7EE] text-[#24663B]'
            }`}
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{errorFeedback || saveFeedback}</span>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-6">
          {/* TAB 1: WELCOME */}
          {activeTab === 'welcome' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B463C]">
                    First Name
                  </span>
                  <input
                    type="text"
                    value={draft.partnerOneName}
                    onChange={(e) =>
                      setDraft({ ...draft, partnerOneName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40"
                    placeholder="AVANTIKA"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B463C]">
                    Second Name
                  </span>
                  <input
                    type="text"
                    value={draft.partnerTwoName}
                    onChange={(e) =>
                      setDraft({ ...draft, partnerTwoName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40"
                    placeholder="GUNJAN"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Romantic Subtitle
                </span>
                <input
                  type="text"
                  value={draft.welcomeSubtitle}
                  onChange={(e) =>
                    setDraft({ ...draft, welcomeSubtitle: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40"
                  placeholder="Four Years, Countless Memories, One Forever."
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Tap Prompt Below Heart
                </span>
                <input
                  type="text"
                  value={draft.welcomeTapHint}
                  onChange={(e) =>
                    setDraft({ ...draft, welcomeTapHint: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40"
                  placeholder="Tap the heart to begin our story ❤️"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Top Keepsake Plaque Text (leave blank to hide)
                </span>
                <input
                  type="text"
                  value={draft.togetherDaysLabel}
                  onChange={(e) =>
                    setDraft({ ...draft, togetherDaysLabel: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40"
                  placeholder="Together for 4 Years · 1,461 Days"
                />
              </label>
            </div>
          )}

          {/* TAB 2: LOVE LETTER */}
          {activeTab === 'letter' && (
            <div className="space-y-5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Letter Heading
                </span>
                <input
                  type="text"
                  value={draft.loveLetterTitle}
                  onChange={(e) =>
                    setDraft({ ...draft, loveLetterTitle: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40"
                  placeholder="A Letter From My Heart"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Your Personal Love Letter (paragraphs &amp; line breaks preserved)
                </span>
                <textarea
                  rows={12}
                  value={draft.loveLetterBody}
                  onChange={(e) =>
                    setDraft({ ...draft, loveLetterBody: e.target.value })
                  }
                  placeholder="Write your heartfelt letter here... Press Enter twice to start a new paragraph."
                  className="w-full px-4 py-3 rounded-2xl border border-[#DFC7BD] bg-[#FFFDF9] font-serif text-base leading-relaxed text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40 resize-y"
                />
              </label>
            </div>
          )}

          {/* TAB 3: 10 GALLERY MEMORIES */}
          {activeTab === 'memories' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B463C]">
                    Gallery Heading
                  </span>
                  <input
                    type="text"
                    value={draft.memoriesTitle}
                    onChange={(e) =>
                      setDraft({ ...draft, memoriesTitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B463C]">
                    Gallery Subtitle
                  </span>
                  <input
                    type="text"
                    value={draft.memoriesSubtitle}
                    onChange={(e) =>
                      setDraft({ ...draft, memoriesSubtitle: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between text-xs font-medium text-[#7C584E] pt-1">
                <span>10 Memory Slots ({uploadedCount}/10 uploaded)</span>
                <span>Original aspect ratio preserved</span>
              </div>

              <div className="space-y-4">
                {draft.photos.slice(0, 10).map((slot, idx) => {
                  const previewUrl = mediaUrls.photoUrls[idx];
                  const num = String(idx + 1).padStart(2, '0');

                  return (
                    <div
                      key={slot.index}
                      className="p-4 rounded-2xl border border-[#EAD5CC] bg-[#FFFDF9] flex flex-col sm:flex-row gap-4 items-start"
                    >
                      {/* Thumbnail / Upload */}
                      <div className="w-full sm:w-32 shrink-0 flex flex-col gap-2">
                        <div className="h-28 w-full rounded-xl bg-[#FDF5EF] border border-[#E8D2C6] overflow-hidden flex items-center justify-center">
                          {previewUrl ? (
                            <img
                              src={previewUrl}
                              alt={`Memory ${num} preview`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-xs font-semibold text-[#9D7B70]">
                              Empty {num}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-[#FAD1DF]/70 hover:bg-[#FAD1DF] text-xs font-semibold text-[#4B2E26] cursor-pointer whitespace-nowrap">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{previewUrl ? 'Replace' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic"
                              aria-label={`Upload or replace memory ${num}`}
                              onChange={(e) => handlePhotoUploadInput(idx, e)}
                              className="sr-only"
                            />
                          </label>

                          {previewUrl && (
                            <button
                              type="button"
                              onClick={() => onRemovePhoto(idx)}
                              aria-label={`Remove photo ${num}`}
                              className="p-2 rounded-xl border border-[#E6CFC5] text-[#9E2A43] hover:bg-[#FDE2E6] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Caption & Frame Style */}
                      <div className="flex-1 w-full space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#4B2E26]">
                            Memory {num}
                          </span>
                          <select
                            aria-label={`Frame style for memory ${num}`}
                            value={slot.frameStyle}
                            onChange={(e) =>
                              updatePhotoSlot(idx, {
                                frameStyle: e.target.value as PhotoFrameStyle,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#DFC7BD] bg-white text-xs font-medium text-[#5C3A31]"
                          >
                            <option value="polaroid">Polaroid Frame</option>
                            <option value="scrapbook">Scrapbook Tape</option>
                            <option value="postcard">Romantic Card</option>
                          </select>
                        </div>

                        <label className="block space-y-1">
                          <span className="text-xs text-[#7C584E]">
                            Caption (optional)
                          </span>
                          <input
                            type="text"
                            value={slot.caption}
                            onChange={(e) =>
                              updatePhotoSlot(idx, { caption: e.target.value })
                            }
                            placeholder={`Add a sweet caption for Memory ${num}...`}
                            className="w-full px-3 py-2 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: BACKGROUND MUSIC */}
          {activeTab === 'music' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl border border-[#EAD5CC] bg-[#FFFDF9] space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-[#FAD1DF]/70 text-[#C94162] flex items-center justify-center shrink-0">
                    <Music className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#4B2E26] truncate">
                      {mediaUrls.musicUrl
                        ? draft.musicTitle || 'Uploaded Song'
                        : 'No background music uploaded yet'}
                    </p>
                    <p className="text-xs text-[#7C584E]">
                      Music plays smoothly across all four sections without restarting.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E65C7B] text-white text-sm font-semibold hover:bg-[#D64969] cursor-pointer whitespace-nowrap">
                    <Upload className="w-4 h-4" />
                    <span>
                      {mediaUrls.musicUrl ? 'Replace Audio File' : 'Upload Audio File'}
                    </span>
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac"
                      aria-label="Upload background music file"
                      onChange={handleMusicUploadInput}
                      className="sr-only"
                    />
                  </label>

                  {mediaUrls.musicUrl && (
                    <>
                      <button
                        type="button"
                        onClick={onToggleMusicPreview}
                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-sm font-semibold text-[#4B2E26] hover:bg-[#FFF4EE] cursor-pointer whitespace-nowrap"
                      >
                        {isMusicPlaying ? (
                          <>
                            <Pause className="w-4 h-4" />
                            <span>Pause Preview</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            <span>Play Preview</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await onRemoveMusic();
                          setDraft((prev) => ({
                            ...prev,
                            hasMusic: false,
                            musicTitle: '',
                          }));
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#E6CFC5] text-sm font-medium text-[#9E2A43] hover:bg-[#FDE2E6] cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {mediaUrls.musicUrl && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B463C]">
                    Display Song Title
                  </span>
                  <input
                    type="text"
                    value={draft.musicTitle}
                    onChange={(e) =>
                      setDraft({ ...draft, musicTitle: e.target.value })
                    }
                    placeholder="Our Special Song"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26]"
                  />
                </label>
              )}
            </div>
          )}

          {/* TAB 5: FINAL SURPRISE */}
          {activeTab === 'final' && (
            <div className="space-y-5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Final Section Heading
                </span>
                <input
                  type="text"
                  value={draft.finalTitle}
                  onChange={(e) =>
                    setDraft({ ...draft, finalTitle: e.target.value })
                  }
                  placeholder="And Finally..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26]"
                />
              </label>

              {/* Final Image Upload Card */}
              <div className="p-4 rounded-2xl border border-[#EAD5CC] bg-[#FFFDF9] space-y-3">
                <span className="text-xs font-semibold text-[#6B463C] block">
                  Final Surprise Photograph
                </span>
                <div className="h-44 w-full rounded-xl bg-[#FDF5EF] border border-[#E8D2C6] overflow-hidden flex items-center justify-center">
                  {mediaUrls.finalImageUrl ? (
                    <img
                      src={mediaUrls.finalImageUrl}
                      alt="Final surprise preview"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-center space-y-1 text-[#9D7B70]">
                      <ImagePlus className="w-6 h-6 mx-auto" />
                      <p className="text-xs">No final photograph uploaded yet</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[#FAD1DF]/80 hover:bg-[#FAD1DF] text-xs sm:text-sm font-semibold text-[#4B2E26] cursor-pointer whitespace-nowrap">
                    <Upload className="w-4 h-4" />
                    <span>
                      {mediaUrls.finalImageUrl ? 'Replace Photo' : 'Upload Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic"
                      aria-label="Upload or replace final surprise photo"
                      onChange={handleFinalUploadInput}
                      className="sr-only"
                    />
                  </label>

                  {mediaUrls.finalImageUrl && (
                    <button
                      type="button"
                      onClick={onRemoveFinalImage}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-[#E6CFC5] text-xs sm:text-sm font-medium text-[#9E2A43] hover:bg-[#FDE2E6] cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Final Message (paragraphs &amp; line breaks preserved)
                </span>
                <textarea
                  rows={8}
                  value={draft.finalMessage}
                  onChange={(e) =>
                    setDraft({ ...draft, finalMessage: e.target.value })
                  }
                  placeholder="Write your final romantic message here..."
                  className="w-full px-4 py-3 rounded-2xl border border-[#DFC7BD] bg-[#FFFDF9] font-serif text-base leading-relaxed text-[#4B2E26] focus:outline-none focus:ring-2 focus:ring-[#E65C7B]/40 resize-y"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#6B463C]">
                  Closing Line
                </span>
                <input
                  type="text"
                  value={draft.finalClosingLine}
                  onChange={(e) =>
                    setDraft({ ...draft, finalClosingLine: e.target.value })
                  }
                  placeholder="Happy 4 Years, My Love ❤️"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFC7BD] bg-white text-sm text-[#4B2E26]"
                />
              </label>
            </div>
          )}

          {/* TAB 6: SAVE & SHARE VIA WHATSAPP OR DEFAULT BUNDLE */}
          {activeTab === 'publish' && (
            <div className="space-y-5">
              {/* Primary Card: Instant Cloud Shareable WhatsApp Link */}
              <div
                data-testid="whatsapp-share-card"
                className="p-5 rounded-2xl border-2 border-[#ECCFD8] bg-gradient-to-br from-[#FFF9FB] to-[#FFFDF9] space-y-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-serif text-lg font-bold text-[#4B2E26]">
                      Send Surprise Link on WhatsApp
                    </h3>
                    <p className="text-xs sm:text-sm text-[#7C584E] leading-relaxed">
                      Save your photos, written letters, and song to a private link.
                      When she taps it in WhatsApp, she sees your complete surprise
                      website right away.
                    </p>
                  </div>

                  {currentUser && (
                    <button
                      type="button"
                      onClick={() => void signOut(auth)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6CFC5] bg-white text-[11px] font-medium text-[#7C584E] hover:text-[#4B2E26] shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>

                {/* Summary of Current Inputs */}
                <div className="grid grid-cols-2 gap-2.5 text-xs text-[#5C3A31] bg-white/80 p-3.5 rounded-xl border border-[#EFE0D8]">
                  <div>
                    Love Letter:{' '}
                    <strong className="text-[#4B2E26]">
                      {draft.loveLetterBody.trim() ? 'Written' : 'Empty'}
                    </strong>
                  </div>
                  <div>
                    Final Message:{' '}
                    <strong className="text-[#4B2E26]">
                      {draft.finalMessage.trim() ? 'Written' : 'Empty'}
                    </strong>
                  </div>
                  <div>
                    Gallery Photos:{' '}
                    <strong className="text-[#4B2E26] tabular-nums">
                      {uploadedCount} / 10
                    </strong>
                  </div>
                  <div>
                    Final Photo:{' '}
                    <strong className="text-[#4B2E26]">
                      {mediaUrls.finalImageUrl ? 'Added' : 'Not added'}
                    </strong>
                  </div>
                  <div className="col-span-2">
                    Background Song:{' '}
                    <strong className="text-[#4B2E26]">
                      {mediaUrls.musicUrl
                        ? draft.musicTitle || 'Added'
                        : 'Not added'}
                    </strong>
                  </div>
                </div>

                {!authReady ? (
                  <p className="text-xs text-[#8C685D]">Checking account status...</p>
                ) : !currentUser ? (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={isSigningIn}
                      data-testid="google-signin-btn"
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E65C7B] text-white text-sm font-semibold shadow-sm hover:bg-[#D64969] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Link2 className="w-4 h-4" />
                      <span>
                        {isSigningIn
                          ? 'Opening Google Sign-In...'
                          : 'Sign in with Google to Create Link'}
                      </span>
                    </button>
                    <p className="text-xs text-[#8C685D]">
                      Sign in once so only you can update your surprise link later. Your
                      partner does not need to sign in when opening the WhatsApp link.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {currentUser.email && (
                      <p className="text-xs text-[#6B463C]">
                        Signed in as <strong>{currentUser.email}</strong>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void handlePublishWhatsAppLink(false)}
                        disabled={isPublishingLink || isRestoringCloud}
                        data-testid="publish-whatsapp-link-btn"
                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E65C7B] text-white text-sm font-semibold shadow-sm hover:bg-[#D64969] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <Link2 className="w-4 h-4" />
                        <span>
                          {isPublishingLink
                            ? 'Saving to Cloud...'
                            : publishedShareId
                              ? 'Save & Update Cloud Link'
                              : 'Save to Cloud & Get Link'}
                        </span>
                      </button>

                      {(cloudSummary?.shareId || publishedShareId) &&
                        !isPublishingLink && (
                          <button
                            type="button"
                            onClick={() => void handleRestoreFromCloudClick()}
                            disabled={isRestoringCloud}
                            data-testid="restore-cloud-btn"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-xs sm:text-sm font-semibold text-[#4B2E26] hover:bg-[#FFF4EE] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                          >
                            <CloudDownload className="w-4 h-4 text-[#B43F61]" />
                            <span>
                              {isRestoringCloud
                                ? 'Loading...'
                                : 'Load Saved Cloud Data'}
                            </span>
                          </button>
                        )}

                      {publishedShareId && !isPublishingLink && (
                        <button
                          type="button"
                          onClick={() => void handlePublishWhatsAppLink(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-xs sm:text-sm font-medium text-[#5C3A31] hover:bg-[#FFF4EE] cursor-pointer whitespace-nowrap"
                        >
                          <span>Create New Link</span>
                        </button>
                      )}
                    </div>

                    {publishProgress && (
                      <p
                        role="status"
                        className="text-xs font-medium text-[#B43F61]"
                      >
                        {publishProgress}
                      </p>
                    )}

                    {shareUrl && whatsappUrl && (
                      <div
                        data-testid="ready-share-link-box"
                        className="p-3.5 rounded-xl bg-white border border-[#E6CFC5] space-y-3"
                      >
                        <div className="space-y-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#8C685D] block">
                            Your Shareable Surprise Link
                          </span>
                          <input
                            type="text"
                            readOnly
                            value={shareUrl}
                            onFocus={(e) => e.currentTarget.select()}
                            aria-label="Shareable WhatsApp surprise link"
                            className="w-full px-3 py-2 rounded-lg border border-[#EFE0D8] bg-[#FFFDF9] text-xs text-[#4B2E26] font-mono select-all"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="send-whatsapp-btn"
                            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#1F8A55] text-white text-sm font-semibold shadow-sm hover:bg-[#197246] whitespace-nowrap"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>Send on WhatsApp</span>
                          </a>

                          {supportsNativeShare && (
                            <button
                              type="button"
                              onClick={handleNativeShare}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-sm font-semibold text-[#4B2E26] hover:bg-[#FFF4EE] cursor-pointer whitespace-nowrap"
                            >
                              <Share2 className="w-4 h-4" />
                              <span>Share</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={handleCopyShareUrl}
                            data-testid="copy-share-link-btn"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-sm font-semibold text-[#4B2E26] hover:bg-[#FFF4EE] cursor-pointer whitespace-nowrap"
                          >
                            {copiedLink ? (
                              <>
                                <Check className="w-4 h-4 text-[#1F8A55]" />
                                <span>Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-4 h-4" />
                                <span>Copy Link</span>
                              </>
                            )}
                          </button>

                          <a
                            href={shareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-medium text-[#7C584E] hover:text-[#4B2E26] hover:bg-[#FFF4EE] whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Preview Link</span>
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Secondary Card: Export / Import File Backup */}
              <div className="p-5 rounded-2xl border border-[#EAD5CC] bg-[#FFFDF9] space-y-4">
                <div className="space-y-1">
                  <h3 className="font-serif text-base font-bold text-[#4B2E26]">
                    Backup or Site Default File (Optional)
                  </h3>
                  <p className="text-xs text-[#7C584E] leading-relaxed">
                    Download a portable backup file or commit{' '}
                    <code className="px-1 py-0.5 rounded bg-[#FCE8EF] text-[#4B2E26]">
                      public/keepsake-bundle.json
                    </code>{' '}
                    to make your inputs the default homepage on Vercel or GitHub.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExportDefaultBundle}
                    disabled={isExporting}
                    data-testid="export-bundle-btn"
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-sm font-semibold text-[#4B2E26] hover:bg-[#FFF4EE] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {isExporting
                        ? 'Bundling Media...'
                        : 'Download Default Bundle'}
                    </span>
                  </button>

                  <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-sm font-semibold text-[#4B2E26] hover:bg-[#FFF4EE] cursor-pointer whitespace-nowrap">
                    <FileUp className="w-4 h-4" />
                    <span>Import Bundle (.json)</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      aria-label="Import keepsake bundle JSON file"
                      onChange={handleImportBundleFile}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <footer className="px-5 sm:px-6 py-4 border-t border-[#EFE0D8] bg-[#FFF8F2] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-[#8C685D] hover:text-[#9E2A43] hover:bg-[#FDE2E6]/60 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const freshConfig = await onResetAll();
                    setDraft(freshConfig);
                    setConfirmReset(false);
                    setSaveFeedback('Reset to defaults.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#9E2A43] text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-[#6B463C] hover:bg-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#DFC7BD] bg-white text-sm font-semibold text-[#4B2E26] hover:bg-[#FFF4EE] cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-4 h-4" />
              <span>Preview</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              data-testid="studio-save-btn"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#E65C7B] text-white text-sm font-semibold shadow-sm hover:bg-[#D64969] cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
