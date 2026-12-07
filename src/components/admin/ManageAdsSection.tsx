'use client';

import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Check, ExternalLink, FileText, Image as ImageIcon, RefreshCw } from 'lucide-react';
import type { AdActionType, AdSlotRecord } from '@/lib/adSlots';

interface PublishedStoryOption {
  id: number;
  slug: string;
  title: string;
  category: string;
  imageUrl: string;
}

interface SlotDraftState {
  actionType: AdActionType;
  targetUrl: string;
  targetArticleId: number | null;
  imageUrl: string;
  isActive: boolean;
  selectedFileName: string;
  detectedSize: string;
  isUploading: boolean;
  isSaving: boolean;
  errorMsg: string;
}

type ManageAdsSubTab = 'all' | 'homepage' | 'category' | 'article' | 'author' | 'other';

function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      URL.revokeObjectURL(objectUrl);
      resolve({ width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image dimensions.'));
    };
    img.src = objectUrl;
  });
}

function validateAdImageForSlot(
  imgWidth: number,
  imgHeight: number,
  slotWidth: number,
  slotHeight: number,
  slotTitle: string
): string | null {
  if (!imgWidth || !imgHeight) {
    return 'Unable to read image dimensions. Please choose a valid image file.';
  }
  if (imgWidth < 120 || imgHeight < 60) {
    return `Image resolution (${imgWidth}×${imgHeight}px) is too small for ${slotTitle} (${slotWidth}×${slotHeight}px).`;
  }

  const slotRatio = slotWidth / slotHeight;
  const imgRatio = imgWidth / imgHeight;
  const ratioDiff = Math.abs(imgRatio - slotRatio) / slotRatio;

  if (slotRatio >= 1.5 && imgRatio < 1.1) {
    return `Image (${imgWidth}×${imgHeight}px) must be a horizontal banner matching ${slotTitle} (${slotWidth}×${slotHeight}px).`;
  }
  if (slotRatio <= 0.85 && imgRatio > 1.15) {
    return `Image (${imgWidth}×${imgHeight}px) must be a vertical/portrait graphic matching ${slotTitle} (${slotWidth}×${slotHeight}px).`;
  }
  if (ratioDiff > 0.5) {
    return `Image proportions (${imgWidth}×${imgHeight}px) do not match ${slotTitle} required dimensions (${slotWidth}×${slotHeight}px).`;
  }

  return null;
}

function toDraftMap(slots: AdSlotRecord[]): Record<string, SlotDraftState> {
  const map: Record<string, SlotDraftState> = {};
  for (const s of slots) {
    map[s.slotKey] = {
      actionType: s.actionType || 'external_url',
      targetUrl: s.targetUrl || '',
      targetArticleId: s.targetArticleId || null,
      imageUrl: s.imageUrl || '',
      isActive: Boolean(s.isActive),
      selectedFileName: '',
      detectedSize: '',
      isUploading: false,
      isSaving: false,
      errorMsg: '',
    };
  }
  return map;
}

export const ManageAdsSection: React.FC<{
  showToast: (text: string, type?: 'success' | 'error' | 'warning') => void;
}> = ({ showToast }) => {
  const [slots, setSlots] = useState<AdSlotRecord[]>([]);
  const [counts, setCounts] = useState({
    all: 8,
    homepage: 4,
    category: 2,
    article: 2,
    author: 0,
    other: 0,
  });
  const [publishedArticles, setPublishedArticles] = useState<PublishedStoryOption[]>([]);
  const [drafts, setDrafts] = useState<Record<string, SlotDraftState>>({});
  const [activeSubTab, setActiveSubTab] = useState<ManageAdsSubTab>('all');
  const [isLoading, setIsLoading] = useState(true);

  const loadAdsAndArticles = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/ads?includeArticles=1', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data?.success && Array.isArray(data.slots)) {
        setSlots(data.slots);
        setCounts(
          data.counts || {
            all: data.slots.length,
            homepage: data.slots.filter((s: AdSlotRecord) => s.slotCategory === 'homepage').length,
            category: data.slots.filter((s: AdSlotRecord) => s.slotCategory === 'category').length,
            article: data.slots.filter((s: AdSlotRecord) => s.slotCategory === 'article').length,
            author: 0,
            other: 0,
          }
        );
        setDrafts(toDraftMap(data.slots));
        if (Array.isArray(data.publishedArticles)) {
          setPublishedArticles(data.publishedArticles);
        }
      }
    } catch {
      showToast('Failed to load advertisement slots from database.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAdsAndArticles();
  }, []);

  const updateDraft = (slotKey: string, patch: Partial<SlotDraftState>) => {
    setDrafts((prev) => ({
      ...prev,
      [slotKey]: {
        ...(prev[slotKey] || {
          actionType: 'external_url',
          targetUrl: '',
          targetArticleId: null,
          imageUrl: '',
          isActive: true,
          selectedFileName: '',
          detectedSize: '',
          isUploading: false,
          isSaving: false,
          errorMsg: '',
        }),
        ...patch,
      },
    }));
  };

  const handleFileChange = async (slot: AdSlotRecord, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!acceptedTypes.includes(file.type)) {
      const msg = 'Unsupported image format. Please select a JPG, PNG, WebP, or GIF file.';
      updateDraft(slot.slotKey, { errorMsg: msg, selectedFileName: '' });
      showToast(msg, 'error');
      return;
    }

    updateDraft(slot.slotKey, { isUploading: true, errorMsg: '' });
    try {
      const dims = await readImageDimensions(file);
      const dimError = validateAdImageForSlot(
        dims.width,
        dims.height,
        slot.width,
        slot.height,
        slot.title
      );
      if (dimError) {
        updateDraft(slot.slotKey, {
          isUploading: false,
          errorMsg: dimError,
          selectedFileName: '',
        });
        showToast(dimError, 'error');
        return;
      }

      const fd = new FormData();
      fd.append('file', file);
      fd.append('preserveFormat', 'true');

      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        body: fd,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData?.success || !uploadData?.url) {
        throw new Error(uploadData?.error || 'Image upload failed.');
      }

      updateDraft(slot.slotKey, {
        imageUrl: uploadData.url,
        selectedFileName: file.name,
        detectedSize: `${dims.width} × ${dims.height}px`,
        isUploading: false,
        errorMsg: '',
      });
      showToast(`Uploaded banner image (${dims.width}×${dims.height}px) for ${slot.title}.`);
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to upload image.';
      updateDraft(slot.slotKey, { isUploading: false, errorMsg: errMsg });
      showToast(errMsg, 'error');
    }
  };

  const handleToggleActive = async (slot: AdSlotRecord) => {
    const draft = drafts[slot.slotKey];
    const nextActive = !(draft ? draft.isActive : slot.isActive);
    updateDraft(slot.slotKey, { isActive: nextActive, errorMsg: '' });

    try {
      const res = await fetch('/api/ads', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotKey: slot.slotKey,
          toggleOnly: true,
          isActive: nextActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        updateDraft(slot.slotKey, { isActive: !nextActive });
        showToast(data?.error || 'Failed to update slot status.', 'error');
        return;
      }
      if (Array.isArray(data.slots)) {
        setSlots(data.slots);
      }
      showToast(data.message || `${slot.title} ${nextActive ? 'activated' : 'paused'}.`);
    } catch {
      updateDraft(slot.slotKey, { isActive: !nextActive });
      showToast('Failed to update slot status.', 'error');
    }
  };

  const handleSaveSlot = async (slot: AdSlotRecord) => {
    const draft = drafts[slot.slotKey];
    if (!draft || draft.isSaving || draft.isUploading) return;

    updateDraft(slot.slotKey, { errorMsg: '' });

    // Client-side validation mirroring server validation
    if (draft.actionType === 'external_url') {
      const urlTrim = draft.targetUrl.trim();
      let validUrl = false;
      try {
        const parsed = new URL(urlTrim);
        validUrl = parsed.protocol === 'https:' && Boolean(parsed.hostname);
      } catch {}
      if (!validUrl) {
        const msg = 'Please enter a valid complete HTTPS URL (e.g. https://sponsoredlink.com).';
        updateDraft(slot.slotKey, { errorMsg: msg });
        showToast(msg, 'error');
        return;
      }
      if (!draft.imageUrl.trim()) {
        const msg = 'Please upload a banner graphic before saving.';
        updateDraft(slot.slotKey, { errorMsg: msg });
        showToast(msg, 'error');
        return;
      }
    } else if (draft.actionType === 'internal_article') {
      if (!draft.targetArticleId) {
        const msg = 'Please select a published story from Choose Published Story.';
        updateDraft(slot.slotKey, { errorMsg: msg });
        showToast(msg, 'error');
        return;
      }
    } else if (draft.actionType === 'image_upload') {
      if (!draft.imageUrl.trim()) {
        const msg = 'Please choose and upload an advertisement banner image.';
        updateDraft(slot.slotKey, { errorMsg: msg });
        showToast(msg, 'error');
        return;
      }
      if (draft.targetUrl.trim()) {
        let validOpt = false;
        try {
          const parsed = new URL(draft.targetUrl.trim());
          validOpt = parsed.protocol === 'https:' && Boolean(parsed.hostname);
        } catch {}
        if (!validOpt) {
          const msg = 'Optional destination URL must start with https://.';
          updateDraft(slot.slotKey, { errorMsg: msg });
          showToast(msg, 'error');
          return;
        }
      }
    }

    updateDraft(slot.slotKey, { isSaving: true });
    try {
      const res = await fetch('/api/ads', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotKey: slot.slotKey,
          actionType: draft.actionType,
          targetUrl: draft.targetUrl.trim(),
          targetArticleId: draft.targetArticleId,
          imageUrl: draft.imageUrl.trim(),
          isActive: draft.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        const msg = data?.error || 'Failed to save advertisement configuration.';
        updateDraft(slot.slotKey, { isSaving: false, errorMsg: msg });
        showToast(msg, 'error');
        return;
      }

      if (Array.isArray(data.slots)) {
        setSlots(data.slots);
        if (data.slot) {
          updateDraft(slot.slotKey, {
            actionType: data.slot.actionType,
            targetUrl: data.slot.targetUrl || '',
            targetArticleId: data.slot.targetArticleId || null,
            imageUrl: data.slot.imageUrl || '',
            isActive: Boolean(data.slot.isActive),
            isSaving: false,
            errorMsg: '',
          });
        } else {
          updateDraft(slot.slotKey, { isSaving: false, errorMsg: '' });
        }
      } else {
        updateDraft(slot.slotKey, { isSaving: false, errorMsg: '' });
      }
      showToast(data.message || `${slot.title} saved successfully.`);
    } catch {
      updateDraft(slot.slotKey, {
        isSaving: false,
        errorMsg: 'Network error while saving to database.',
      });
      showToast('Failed to save advertisement configuration.', 'error');
    }
  };

  const handleClearSlot = async (slot: AdSlotRecord) => {
    updateDraft(slot.slotKey, { isSaving: true, errorMsg: '' });
    try {
      const res = await fetch(`/api/ads?slotKey=${encodeURIComponent(slot.slotKey)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        updateDraft(slot.slotKey, { isSaving: false });
        showToast(data?.error || 'Failed to clear slot.', 'error');
        return;
      }
      if (Array.isArray(data.slots)) {
        setSlots(data.slots);
      }
      updateDraft(slot.slotKey, {
        imageUrl: '',
        targetUrl: '',
        targetArticleId: null,
        selectedFileName: '',
        detectedSize: '',
        isSaving: false,
        errorMsg: '',
      });
      showToast(data.message || `Cleared ${slot.title}.`);
    } catch {
      updateDraft(slot.slotKey, { isSaving: false });
      showToast('Failed to clear advertisement slot.', 'error');
    }
  };

  const filteredSlots = slots.filter((s) => {
    if (activeSubTab === 'all') return true;
    if (activeSubTab === 'author' || activeSubTab === 'other') return false;
    return s.slotCategory === activeSubTab;
  });

  const subTabs: Array<{ id: ManageAdsSubTab; label: string; count: number }> = [
    { id: 'all', label: 'ALL AD SLOTS', count: counts.all },
    { id: 'homepage', label: 'HOMEPAGE SLOTS', count: counts.homepage },
    { id: 'category', label: 'CATEGORY PAGE SLOTS', count: counts.category },
    { id: 'article', label: 'ARTICLE PAGE SLOTS', count: counts.article },
    { id: 'author', label: 'AUTHOR PAGE SLOTS', count: counts.author },
  ];

  const categoryBadgeLabel = (cat: AdSlotRecord['slotCategory']) => {
    if (cat === 'homepage') return 'HOMEPAGE';
    if (cat === 'category') return 'CATEGORY PAGE';
    return 'ARTICLE PAGE';
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div>
          <h2 className="font-serif font-bold text-lg sm:text-xl text-[#020618] my-0">
            Manage Ads
          </h2>
          <p className="text-xs text-slate-500 mt-1 my-0">
            Configure customized advertisement graphics or promote internal articles in predefined slots.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdsAndArticles}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Category Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-5 sm:gap-6 border-b border-slate-200 text-[11px] sm:text-xs font-bold tracking-wider uppercase mt-4 mb-6">
        {subTabs.map((tab) => {
          const isCurrent = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`pb-2.5 transition-colors cursor-pointer border-b-2 whitespace-nowrap ${
                isCurrent
                  ? 'border-[#EA580C] text-[#EA580C]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      {isLoading && slots.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">
          Loading advertisement slots...
        </div>
      ) : filteredSlots.length === 0 ? (
        <div className="py-14 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
          <div className="text-sm font-semibold text-slate-700">
            0 slots configured in this category
          </div>
          <p className="text-xs text-slate-500 mt-1 mb-0">
            Active placements are organized under Home Page (4), Category Page (2), and Article Page (2).
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredSlots.map((slot) => {
            const draft = drafts[slot.slotKey] || {
              actionType: slot.actionType,
              targetUrl: slot.targetUrl || '',
              targetArticleId: slot.targetArticleId || null,
              imageUrl: slot.imageUrl || '',
              isActive: slot.isActive,
              selectedFileName: '',
              detectedSize: '',
              isUploading: false,
              isSaving: false,
              errorMsg: '',
            };
            const inputId = `ad-file-${slot.slotKey}`;

            return (
              <div
                key={slot.slotKey}
                data-slot-key={slot.slotKey}
                className="p-5 sm:p-6 rounded-2xl border border-slate-200 bg-white shadow-2xs flex flex-col lg:flex-row gap-6"
              >
                {/* Left Column: Dimensions, Square-Corner Rectangular Preview, File Upload */}
                <div className="w-full lg:w-[300px] xl:w-[320px] shrink-0 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#EA580C]">
                      SLOT DIMENSIONS: {slot.width} × {slot.height}
                    </span>
                    <span className="text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 bg-slate-100 text-slate-600 border border-slate-200">
                      #{slot.slotNumber}
                    </span>
                  </div>

                  {/* Proportional Rectangular Preview with Square Corners */}
                  <div
                    style={{ aspectRatio: `${slot.width} / ${slot.height}` }}
                    className="w-full max-h-[240px] bg-[#edf2f7] border border-slate-300 rounded-none overflow-hidden flex flex-col items-center justify-center text-center relative"
                  >
                    {draft.imageUrl ? (
                      <img
                        src={draft.imageUrl}
                        alt={`${slot.title} preview`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="p-3 flex flex-col items-center justify-center">
                        <ImageIcon className="w-5 h-5 text-slate-400 mb-1" />
                        <span className="text-xs font-semibold text-slate-600 font-sans">
                          {slot.width} × {slot.height} Banner
                        </span>
                        <span className="text-[10.5px] text-slate-400 font-sans mt-0.5">
                          No graphic uploaded
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Upload Banner Image Control */}
                  <div className="mt-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      UPLOAD BANNER IMAGE
                    </div>
                    <div className="flex items-center gap-2.5">
                      <label
                        htmlFor={inputId}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer shrink-0 transition-colors"
                      >
                        <Upload className="w-3 h-3 text-slate-600" />
                        <span>{draft.isUploading ? 'Uploading...' : 'Choose File'}</span>
                      </label>
                      <input
                        id={inputId}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        disabled={draft.isUploading}
                        onChange={(e) => handleFileChange(slot, e)}
                        className="hidden"
                      />
                      <span className="text-[11px] text-slate-500 truncate min-w-0">
                        {draft.selectedFileName || (draft.imageUrl ? 'Banner graphic uploaded' : 'No file chosen')}
                      </span>
                    </div>
                    {draft.detectedSize && (
                      <div className="text-[10px] text-emerald-700 font-medium mt-1">
                        Verified size: {draft.detectedSize}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Title, Active Toggle, Target Action Type, Dynamic Destination, Save & Clear */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif font-bold text-base sm:text-[17px] text-[#020618] my-0">
                          {slot.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                          {categoryBadgeLabel(slot.slotCategory)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 mb-0">
                        {slot.description}
                      </p>
                    </div>

                    {/* ACTIVE Toggle */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          draft.isActive ? 'text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        {draft.isActive ? 'ACTIVE' : 'PAUSED'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={draft.isActive}
                        onClick={() => handleToggleActive(slot)}
                        className={`w-10 h-5.5 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
                          draft.isActive ? 'bg-[#EA580C] justify-end' : 'bg-slate-300 justify-start'
                        }`}
                        title={draft.isActive ? 'Pause Ad Slot' : 'Activate Ad Slot'}
                      >
                        <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs block" />
                      </button>
                    </div>
                  </div>

                  {/* Action Type + Target Field Row */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        TARGET ACTION TYPE
                      </label>
                      <select
                        value={draft.actionType}
                        onChange={(e) => {
                          const nextType = e.target.value as AdActionType;
                          updateDraft(slot.slotKey, {
                            actionType: nextType,
                            errorMsg: '',
                          });
                        }}
                        className="w-full px-3 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#EA580C] cursor-pointer"
                      >
                        <option value="">Select Option</option>
                        <option value="external_url">External Link URL</option>
                        <option value="internal_article">Internal Promoted Article</option>
                      </select>
                    </div>

                    {draft.actionType === 'external_url' && (
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          TARGET LINK URL
                        </label>
                        <div className="relative">
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="url"
                            value={draft.targetUrl}
                            onChange={(e) =>
                              updateDraft(slot.slotKey, { targetUrl: e.target.value, errorMsg: '' })
                            }
                            placeholder="https://sponsoredlink.com"
                            className="w-full pl-8 pr-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#EA580C]"
                          />
                        </div>
                      </div>
                    )}

                    {draft.actionType === 'internal_article' && (
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          CHOOSE PUBLISHED STORY
                        </label>
                        <div className="relative">
                          <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <select
                            aria-label="Choose Published Story"
                            value={draft.targetArticleId ? String(draft.targetArticleId) : ''}
                            onChange={(e) => {
                              const pickedId = e.target.value ? Number(e.target.value) : null;
                              const pickedArt = publishedArticles.find((a) => a.id === pickedId);
                              updateDraft(slot.slotKey, {
                                targetArticleId: pickedId,
                                imageUrl:
                                  draft.imageUrl || (pickedArt?.imageUrl && !pickedArt.imageUrl.includes('placeholder') ? pickedArt.imageUrl : ''),
                                errorMsg: '',
                              });
                            }}
                            className="w-full pl-8 pr-3 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#EA580C] cursor-pointer"
                          >
                            <option value="">-- Choose Published Story --</option>
                            {publishedArticles.map((art) => {
                              const label = `[${art.category}] ${art.title}`;
                              return (
                                <option key={art.id} value={art.id}>
                                  {label.length > 55 ? `${label.slice(0, 52)}...` : label}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      </div>
                    )}

                    {draft.actionType === 'image_upload' && (
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          BANNER DESTINATION URL (OPTIONAL)
                        </label>
                        <input
                          type="url"
                          value={draft.targetUrl}
                          onChange={(e) =>
                            updateDraft(slot.slotKey, { targetUrl: e.target.value, errorMsg: '' })
                          }
                          placeholder="Optional https://... click URL (or leave blank)"
                          className="w-full px-3 py-2.5 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#EA580C]"
                        />
                        <div className="mt-1.5 flex items-center gap-2 text-[10.5px] text-slate-500">
                          <label
                            htmlFor={inputId}
                            className="font-semibold text-[#EA580C] hover:underline cursor-pointer"
                          >
                            Choose File
                          </label>
                          <span>•</span>
                          <span>{draft.selectedFileName || 'No file chosen'}</span>
                          <span>• Required: {slot.width}×{slot.height}px</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {draft.errorMsg && (
                    <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-[11.5px] text-red-700 font-medium">
                      {draft.errorMsg}
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="text-[11px] text-slate-400">
                      {slot.imageUrl
                        ? slot.actionType === 'internal_article' && slot.targetArticleTitle
                          ? `Promoting: ${slot.targetArticleTitle.slice(0, 48)}${slot.targetArticleTitle.length > 48 ? '...' : ''}`
                          : slot.actionType === 'external_url' && slot.targetUrl
                          ? `Target: ${slot.targetUrl}`
                          : 'Static Banner Image Active'
                        : 'Slot currently displays dimension placeholder'}
                    </div>

                    <div className="flex items-center gap-2.5 ml-auto">
                      <button
                        type="button"
                        disabled={draft.isSaving || draft.isUploading}
                        onClick={() => handleClearSlot(slot)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>CLEAR IMAGE</span>
                      </button>

                      <button
                        type="button"
                        disabled={draft.isSaving || draft.isUploading}
                        onClick={() => handleSaveSlot(slot)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{draft.isSaving ? 'SAVING...' : 'SAVE AD CONFIG'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
