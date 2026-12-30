'use client';

import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthContext';
import { AdDimensionBox } from '@/components/common/AdDimensionBox';
import {
  ArrowLeft,
  Eye,
  Save,
  Send,
  Loader2,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Subscript,
  Superscript,
  Link2,
  ListOrdered,
  List as ListIcon,
  Quote,
  Code,
  Image as ImageIcon,
  Settings,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  X,
  Check,
  AlertCircle,
  Clock,
  Mail,
  Upload,
  Sparkles,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Pencil,
  Trash2,
  ChevronUp,
  GripVertical,
  AlignLeft,
  AlignCenter,
  AlignRight,
  User,
  LogOut,
  Bookmark,
  CheckCircle2,
  Info,
  MoreVertical,
  Copy,
  RotateCcw,
  Play,
  Pause,
  ExternalLink,
} from 'lucide-react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';
import ProfileSettingsModal from '@/components/writer/ProfileSettingsModal';
import { MAIN_CATEGORIES, MAIN_CATEGORIES_20 } from '@/data/categoriesData';
import { convertImageToWebP } from '@/lib/imageUtils';
import { resolveArticleAuthor } from '@/lib/authorUtils';

const WEBSITE_CATEGORIES = MAIN_CATEGORIES.map((c) => c.name);

const CATEGORY_SUBCATEGORIES_MAP: Record<string, string[]> = MAIN_CATEGORIES.reduce((acc, cat) => {
  acc[cat.name] = cat.subcategories.map((s) => s.name);
  return acc;
}, {} as Record<string, string[]>);

const PRESET_EDITORIAL_IMAGES = [
  { name: 'Business Leadership', url: '/images/topic-hero-leaders.jpg' },
  { name: 'Strategy & Growth', url: '/images/topic-sub-1.jpg' },
  { name: 'Innovation & AI', url: '/images/topic-sub-2.jpg' },
  { name: 'Mentorship', url: '/images/hero-mentor.jpg' },
  { name: 'Startups & Ventures', url: '/images/related-introvert.png' },
  { name: 'Operations & Scaling', url: '/images/related-founders-warehouse.png' },
];

const PREVIEW_SIDEBAR_ARTICLES = [
  {
    id: 'preview-side-1',
    title: 'Apple, Amazon and Microsoft Want These New AI Gadgets on Your Holiday Wish List',
    category: 'Breaking Business News',
    time: '3 hours ago',
  },
  {
    id: 'preview-side-2',
    title: 'America Finally Got a New Sunscreen. Europeans Have Been Sporting It Since 1999.',
    category: 'Research and Insights',
    time: '4 hours ago',
  },
  {
    id: 'preview-side-3',
    title: "This Popular Pickleball Franchisor Filed for Bankruptcy. Its Founder Says, 'I Own It'",
    category: 'Startups and Entrepreneurship',
    time: '4 hours ago',
  },
  {
    id: 'preview-side-4',
    title: 'AI Is Changing Your Company Culture Whether You Planned for It or Not.',
    category: 'Leadership',
    time: '5 hours ago',
  },
  {
    id: 'preview-side-5',
    title: "Creators Are Handing Their Video Edits to AI. Here's Where It Starts to Backfire.",
    category: 'Technology and AI',
    time: '6 hours ago',
  },
  {
    id: 'preview-side-6',
    title: "He Leads a $240 Billion Food Giant. Here's the Difficult Management Rule He Follows.",
    category: 'Markets and Investing',
    time: '7 hours ago',
  },
];

const PREVIEW_RELATED_CONTENT = [
  {
    id: 'prev-rel-1',
    category: 'BUILDING A BUSINESS',
    title: "An Introvert's Case for Skipping Small Talk and Building Real Connections",
    author: 'AYTEKIN TANK',
    imageUrl: '/images/related-introvert.png',
  },
  {
    id: 'prev-rel-2',
    category: 'BUILDING A BUSINESS',
    title: 'Autonomous Enterprise AI: How Small Teams Build Billion-Dollar Products',
    author: 'STAFF CONTRIBUTOR',
    imageUrl: '/images/coding-agents.jpg',
  },
  {
    id: 'prev-rel-3',
    category: 'BUSINESS NEWS',
    title: "He Leads a $240 Billion Food Giant. Here’s the Difficult Management Rule He Follows.",
    author: 'SHERIN SHIBU',
    imageUrl: '/images/related-food-giant.png',
  },
  {
    id: 'prev-rel-4',
    category: 'BUILDING A BUSINESS',
    title: 'How This Trio Built a Multi-Million Dollar Supply Chain Powerhouse From a Garage',
    author: 'JASON FEIFER',
    imageUrl: '/images/related-founders-warehouse.png',
  },
  {
    id: 'prev-rel-5',
    category: 'LEADERSHIP',
    title: "Taking the Leap: What Great Leaders Do When the Path Ahead Isn't Clear",
    author: 'TERRY RICE',
    imageUrl: '/images/related-jumping-cliff.png',
  },
  {
    id: 'prev-rel-6',
    category: 'TECHNOLOGY',
    title: 'AI Is Changing Your Company Culture Whether You Planned for It or Not',
    author: 'AMANDA BREEN',
    imageUrl: '/images/related-robot-hands.png',
  },
];

const INITIAL_ALL_CATEGORIES: string[] = MAIN_CATEGORIES.map((c) => c.name);

// Helper: Extract plain text from HTML string
function extractPlainTextFromHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// Requirement 3: Focus Keyword - Identify 2 relevant, meaningful words representing the main topic
function generateFocusKeyword(heading: string, description: string): string {
  const STOP_WORDS = new Set([
    'the', 'is', 'and', 'of', 'for', 'a', 'an', 'in', 'on', 'at', 'to', 'by', 'with', 'from',
    'as', 'that', 'this', 'these', 'those', 'it', 'its', 'are', 'was', 'were', 'be', 'been',
    'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'shall', 'should',
    'can', 'could', 'may', 'might', 'must', 'or', 'but', 'nor', 'not', 'no', 'so', 'yet',
    'if', 'then', 'else', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each',
    'few', 'more', 'most', 'other', 'some', 'such', 'than', 'too', 'very', 'just', 'into',
    'about', 'over', 'after', 'before', 'between', 'under', 'above', 'out', 'up', 'down',
    'off', 'again', 'further', 'once', 'here', 'there', 'what', 'which', 'who', 'whom',
    'their', 'theirs', 'them', 'they', 'our', 'ours', 'we', 'us', 'you', 'your', 'yours',
    'he', 'him', 'his', 'she', 'her', 'hers', 'my', 'mine', 'me', 'new', 'get', 'like',
    'also', 'across', 'per', 'via', 'well', 'much', 'many', 'own', 'same', 'make', 'made'
  ]);

  const cleanWords = (text: string) =>
    (text || '')
      .replace(/[^\w\s-]/gi, ' ')
      .split(/\s+/)
      .map((w) => w.trim().replace(/^[-_]+|[-_]+$/g, ''))
      .filter((w) => w.length > 2 && !/^\d+$/.test(w));

  const headingWords = cleanWords(heading);
  const descWords = cleanWords(description);

  // Check for meaningful 2-word consecutive phrases (bigrams) in text
  const combinedText = `${heading} ${description}`;
  const rawTokens = combinedText
    .replace(/[^\w\s]/gi, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);

  const bigramCounts: Record<string, { phrase: string; score: number; firstPos: number }> = {};
  for (let i = 0; i < rawTokens.length - 1; i++) {
    const w1 = rawTokens[i].toLowerCase();
    const w2 = rawTokens[i + 1].toLowerCase();
    if (!STOP_WORDS.has(w1) && !STOP_WORDS.has(w2) && w1.length > 2 && w2.length > 2 && !/^\d+$/.test(w1) && !/^\d+$/.test(w2)) {
      const key = `${w1} ${w2}`;
      const capitalized = `${rawTokens[i].charAt(0).toUpperCase() + rawTokens[i].slice(1).toLowerCase()} ${rawTokens[i + 1].charAt(0).toUpperCase() + rawTokens[i + 1].slice(1).toLowerCase()}`;
      if (!bigramCounts[key]) {
        bigramCounts[key] = { phrase: capitalized, score: i < 15 ? 4 : 2, firstPos: i };
      } else {
        bigramCounts[key].score += 2;
      }
    }
  }

  const sortedBigrams = Object.values(bigramCounts).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.firstPos - b.firstPos;
  });

  if (sortedBigrams.length > 0) {
    return sortedBigrams[0].phrase;
  }

  const headingWordSet = new Set(headingWords.map((w) => w.toLowerCase()));
  const descWordSet = new Set(descWords.map((w) => w.toLowerCase()));

  const scores: Record<string, { word: string; score: number; order: number }> = {};
  let orderIndex = 0;

  headingWords.forEach((w) => {
    const lower = w.toLowerCase();
    if (STOP_WORDS.has(lower)) return;
    if (!scores[lower]) {
      scores[lower] = {
        word: w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        score: 0,
        order: orderIndex++,
      };
    }
    scores[lower].score += 3;
    if (descWordSet.has(lower)) {
      scores[lower].score += 5;
    }
  });

  descWords.forEach((w) => {
    const lower = w.toLowerCase();
    if (STOP_WORDS.has(lower)) return;
    if (!scores[lower]) {
      scores[lower] = {
        word: w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        score: 0,
        order: orderIndex++,
      };
    }
    scores[lower].score += 1;
    if (headingWordSet.has(lower) && scores[lower].score < 8) {
      scores[lower].score += 5;
    }
  });

  const sortedCandidates = Object.values(scores).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.order - b.order;
  });

  if (sortedCandidates.length >= 2) {
    return `${sortedCandidates[0].word} ${sortedCandidates[1].word}`;
  } else if (sortedCandidates.length === 1) {
    return sortedCandidates[0].word;
  }
  return 'Search Results';
}

// Suggest two relevant focus keywords based on article heading and content
function generateFocusKeywordsList(heading: string, description: string): string[] {
  const primary = generateFocusKeyword(heading, description);
  const words = (heading + ' ' + description)
    .replace(/[^\w\s]/gi, ' ')
    .split(/\s+/)
    .map((w) => w.trim().replace(/^[-_]+|[-_]+$/g, ''))
    .filter((w) => w.length > 3 && !/^\d+$/.test(w));

  const uniqueWords: string[] = [];
  words.forEach((w) => {
    const formatted = w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    if (!uniqueWords.includes(formatted) && !primary.toLowerCase().includes(formatted.toLowerCase())) {
      uniqueWords.push(formatted);
    }
  });

  const secondary = uniqueWords.length >= 2 ? `${uniqueWords[0]} ${uniqueWords[1]}` : (uniqueWords[0] || 'Market Insights');
  return [primary, secondary];
}

// Requirement 2: Card Summary - Extract short meaningful summary from description, ending in "..." at word boundary
function generateCardSummary(description: string, fallbackContent: string = ''): string {
  const text = (description || fallbackContent || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';

  const maxLen = 140;
  if (text.length <= maxLen) {
    return text;
  }

  let cutIndex = text.lastIndexOf(' ', maxLen);
  if (cutIndex < 80) {
    cutIndex = text.indexOf(' ', maxLen);
    if (cutIndex === -1 || cutIndex > 160) cutIndex = maxLen;
  }

  let truncated = text.substring(0, cutIndex).trim().replace(/[,;:.!?-]+$/, '');
  // Strip trailing prepositions/conjunctions/stop words
  truncated = truncated.replace(/\s+(to|and|or|of|in|for|with|at|by|from|as|that|the|a|an)$/i, '').trim().replace(/[,;:.!?-]+$/, '');
  return `${truncated}...`;
}

// Requirement 4: Meta Description - Concise summary within 150-160 characters ending in "..."
function generateMetaDescription(description: string, fallbackContent: string = ''): string {
  const text = (description || fallbackContent || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';

  const maxLen = 140;
  if (text.length <= maxLen) {
    return text;
  }

  let cutIndex = text.lastIndexOf(' ', maxLen);
  if (cutIndex < 80) {
    cutIndex = text.indexOf(' ', maxLen);
    if (cutIndex === -1 || cutIndex > 160) cutIndex = maxLen;
  }

  const truncated = text.substring(0, cutIndex).trim().replace(/[,;:.!?]+$/, '');
  return `${truncated}...`;
}

function WriterEditorMain() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, logout, updateUser, openLogin, setAuthBlockedNotice } = useAuth();

  const [mounted, setMounted] = useState(false);
  const [showProfileSettingsModal, setShowProfileSettingsModal] = useState(false);

  // Article Core Fields
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const subtitleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const initialDraftLoadedRef = useRef(false);

  const autoResizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    autoResizeTextarea(titleTextareaRef.current);
  }, [title]);

  useEffect(() => {
    autoResizeTextarea(subtitleTextareaRef.current);
  }, [subtitle]);

  const [authorName, setAuthorName] = useState('');
  const [mainCategory, setMainCategory] = useState(MAIN_CATEGORIES[0].name);
  const [allCategories, setAllCategories] = useState<string[]>(INITIAL_ALL_CATEGORIES);
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('');
  const [selectedSubCategories, setSelectedSubCategories] = useState<string[]>([]);

  // Synchronized Categories using Navigation Menu (MAIN_CATEGORIES_20) as Single Source of Truth
  const activeMainCatObj = useMemo(() => {
    if (!mainCategory) return null;
    return (
      MAIN_CATEGORIES_20.find((c) => c.name.toLowerCase() === mainCategory.trim().toLowerCase()) ||
      MAIN_CATEGORIES_20.find((c) => c.aliases?.some((a) => a.toLowerCase() === mainCategory.trim().toLowerCase())) ||
      MAIN_CATEGORIES_20.find((c) => c.slug.toLowerCase() === mainCategory.trim().toLowerCase()) ||
      MAIN_CATEGORIES_20.find((c) => c.subcategories.some((s) => s.name.toLowerCase() === mainCategory.trim().toLowerCase())) ||
      null
    );
  }, [mainCategory]);

  const currentSubcategories = useMemo(() => {
    return activeMainCatObj ? activeMainCatObj.subcategories : [];
  }, [activeMainCatObj]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const tagInputRef = useRef<HTMLInputElement>(null);
  const [readDuration, setReadDuration] = useState('5 min read');
  const [featuredImageUrl, setFeaturedImageUrl] = useState<string>('');
  const [homepagePlacement, setHomepagePlacement] = useState<string>('none');
  const [newsletterBanner, setNewsletterBanner] = useState<string>('auto');
  const [showEmailDistModal, setShowEmailDistModal] = useState(false);
  const [distEmails, setDistEmails] = useState<string[]>([]);
  const [broadcastToSubscribers, setBroadcastToSubscribers] = useState(true);
  const [isSavingRecipients, setIsSavingRecipients] = useState(false);
  const [newDistEmail, setNewDistEmail] = useState('');

  // Rich Text Editor State & Content
  const editorRef = useRef<HTMLDivElement>(null);
  const [htmlContent, setHtmlContent] = useState('');
  const [isEditorEmpty, setIsEditorEmpty] = useState(true);
  const savedRangeRef = useRef<Range | null>(null);

  // Floating Image Toolbar State (Reference Image 4)
  const [selectedImageFigure, setSelectedImageFigure] = useState<HTMLElement | null>(null);
  const [toolbarPosition, setToolbarPosition] = useState<{ top: number; left: number } | null>(null);
  const [imageBounds, setImageBounds] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const [selectedImageProps, setSelectedImageProps] = useState<{
    src: string;
    alt: string;
    caption: string;
    credit: string;
    size: 'small' | 'medium' | 'full';
    alignment: 'left' | 'center' | 'no_wrap' | 'right';
  } | null>(null);

  // Sidebar Layout & Tabs State (Reference Image 5)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeSidebarTab, setActiveSidebarTab] = useState<'details' | 'seo'>('details');
  const [isMainCatExpanded, setIsMainCatExpanded] = useState(true);
  const [isSubCatExpanded, setIsSubCatExpanded] = useState(true);

  // Link Insertion & Editing Modal State
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [linkOpenNewTab, setLinkOpenNewTab] = useState(true);
  const [currentLinkElement, setCurrentLinkElement] = useState<HTMLAnchorElement | null>(null);

  // Active Toolbar Formatting Tracking
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    subscript: false,
    superscript: false,
    insertOrderedList: false,
    insertUnorderedList: false,
    link: false,
    blockquote: false,
    code: false,
  });

  // Dedicated Toggle Section States for Quote Card & Code Section
  const [isQuoteActive, setIsQuoteActive] = useState(false);
  const [isCodeActive, setIsCodeActive] = useState(false);
  const quoteContentRef = useRef<string>('');
  const codeContentRef = useRef<string>('');
  const lastToggledQuoteElRef = useRef<HTMLElement | null>(null);
  const lastToggledCodeElRef = useRef<HTMLElement | null>(null);

  // Dynamic Database Categories & Subcategories State
  const [mainCategoriesList, setMainCategoriesList] = useState<string[]>(WEBSITE_CATEGORIES);
  const [subCategoriesMap, setSubCategoriesMap] = useState<Record<string, string[]>>(CATEGORY_SUBCATEGORIES_MAP);

  // Image In-Place Edit Tracking Refs
  const editingImageFigureRef = useRef<HTMLElement | null>(null);
  const editingImageIdRef = useRef<string | null>(null);
  const draggedFigureRef = useRef<HTMLElement | null>(null);

  // SEO Fields
  const [cardSummary, setCardSummary] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [isGeneratingSeo, setIsGeneratingSeo] = useState(false);

  // SEO Manual Edit Tracking (Requirement 5: Do not overwrite manually edited SEO fields)
  const [isCardSummaryEdited, setIsCardSummaryEdited] = useState(false);
  const [isFocusKeywordEdited, setIsFocusKeywordEdited] = useState(false);
  const [isMetaDescriptionEdited, setIsMetaDescriptionEdited] = useState(false);
  const [suggestedKeywords, setSuggestedKeywords] = useState<string[]>([]);
  const [showPreviewMenu, setShowPreviewMenu] = useState(false);

  // Focus Keyword Analysis Checkers
  const isTitleKeywordMatch = useMemo(() => {
    if (!focusKeyword.trim() || !title.trim()) return false;
    const cleanKw = focusKeyword.trim().toLowerCase();
    const cleanTitle = title.trim().toLowerCase();
    return cleanTitle.includes(cleanKw);
  }, [focusKeyword, title]);

  const isMetaDescKeywordMatch = useMemo(() => {
    if (!focusKeyword.trim() || !metaDescription.trim()) return false;
    const cleanKw = focusKeyword.trim().toLowerCase();
    const cleanDesc = metaDescription.trim().toLowerCase();
    return cleanDesc.includes(cleanKw);
  }, [focusKeyword, metaDescription]);

  // Preview Insights & Quality Stats
  const wordCount = useMemo(() => {
    const text = (editorRef.current?.innerText || extractPlainTextFromHtml(htmlContent)).trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  }, [htmlContent]);

  const hasHeadings = useMemo(() => {
    return /<h[1-6][^>]*>/i.test(htmlContent);
  }, [htmlContent]);

  const contentScore = useMemo(() => {
    let score = 25;
    if (title.trim().length >= 15) score += 20;
    if (focusKeyword.trim()) score += 15;
    if (isTitleKeywordMatch) score += 15;
    if (isMetaDescKeywordMatch) score += 15;
    if (metaDescription.trim().length >= 50 && metaDescription.trim().length <= 160) score += 10;
    return Math.min(100, score);
  }, [title, focusKeyword, isTitleKeywordMatch, isMetaDescKeywordMatch, metaDescription]);

  // Insert/Edit Image Modal State
  const [showImageModal, setShowImageModal] = useState(false);
  const [modalImageUrl, setModalImageUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isInsertingImage, setIsInsertingImage] = useState(false);
  const [imageKeywords, setImageKeywords] = useState<string[]>([]);
  const [imageKeywordInput, setImageKeywordInput] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [imageCredit, setImageCredit] = useState('');
  const [activeImageCaption, setActiveImageCaption] = useState('');
  const [activeImageCredit, setActiveImageCredit] = useState('');
  const [imageSize, setImageSize] = useState<'small' | 'medium' | 'full'>('full');
  const [imageAlignment, setImageAlignment] = useState<'left' | 'center' | 'no_wrap' | 'right'>('center');
  const [sizeDropdownOpen, setSizeDropdownOpen] = useState(false);
  const [alignDropdownOpen, setAlignDropdownOpen] = useState(false);
  const modalFileInputRef = useRef<HTMLInputElement>(null);

  // Preview Modal & Submission State
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewAudioPlaying, setPreviewAudioPlaying] = useState(false);
  const [previewBookmarked, setPreviewBookmarked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<'draft' | 'submit' | 'approve' | 'reject' | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);
  const [editingArticleId, setEditingArticleId] = useState<string | number | null>(null);
  const [loadedArticleStatus, setLoadedArticleStatus] = useState<string>('');
  const [loadedRejectionReason, setLoadedRejectionReason] = useState<string>('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReasonInput, setRejectReasonInput] = useState('');

  const getPreviewData = () => {
    const currentContent = editorRef.current ? editorRef.current.innerHTML : htmlContent;
    let contentImg = '';
    if (editorRef.current) {
      contentImg = editorRef.current.querySelector('img')?.getAttribute('src') || '';
    }
    if (!contentImg && currentContent) {
      const m = currentContent.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (m && m[1]) contentImg = m[1];
    }
    const resolvedImg = contentImg || featuredImageUrl || '';
    const resolvedAuthor = resolveArticleAuthor({
      authorName: user?.writerName || user?.name || authorName.trim(),
      authorAvatar: user?.avatar,
      authorBio: user?.bio,
      authorLinkedinUrl: (user?.role === 'writer' || (user?.name || '').toLowerCase().includes('samra'))
        ? 'https://www.linkedin.com/in/fathima-samra-8823b634a'
        : user?.linkedinUrl,
    });

    return {
      title: title.trim() || 'Untitled Article Headline',
      subtitle: subtitle.trim() || cardSummary.trim() || '',
      category: mainCategory || 'BUILDING A BUSINESS',
      subCategories: selectedSubCategories,
      author: {
        name: resolvedAuthor.name,
        avatar: resolvedAuthor.avatar,
        title: resolvedAuthor.title,
        bio: resolvedAuthor.bio,
        linkedinUrl: resolvedAuthor.linkedinUrl,
      },
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase(),
      imageUrl: resolvedImg,
      imageCaption: activeImageCaption || imageCaption || '',
      imageCredit: activeImageCredit || imageCredit || '',
      content: currentContent || '<p class="text-slate-400 italic">No article body written yet.</p>',
      tags: tags.length > 0 ? tags : ['BUSINESS', 'STARTUPS', 'LEADERSHIP'],
    };
  };

  const handleTogglePreviewAudio = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (previewAudioPlaying) {
      window.speechSynthesis.cancel();
      setPreviewAudioPlaying(false);
      return;
    }
    window.speechSynthesis.cancel();
    const textToSpeak = `${title.trim() || 'Untitled Article Headline'}. ${subtitle.trim() || cardSummary.trim() || ''}. Reported by ${authorName.trim() || user?.writerName || user?.name || 'Staff Contributor'}.`;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = 1.0;
    utterance.lang = 'en-US';
    utterance.onend = () => setPreviewAudioPlaying(false);
    utterance.onerror = () => setPreviewAudioPlaying(false);
    window.speechSynthesis.speak(utterance);
    setPreviewAudioPlaying(true);
  };

  const handleClosePreview = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPreviewAudioPlaying(false);
    setShowPreviewModal(false);
  };

  const handleOpenPreview = () => {
    const data = getPreviewData();
    try {
      localStorage.setItem('entrepreneur_article_preview', JSON.stringify(data));
    } catch (e) {
      console.error(e);
    }
    setShowPreviewModal(true);
  };

  const showToast = (text: any, type: 'success' | 'error' | 'warning' = 'success') => {
    const safeText = typeof text === 'string' ? text : (text?.message || (text ? String(text) : 'An error occurred'));
    setToastMessage({ text: safeText, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    setMounted(true);

    // Verify active session & account block status on protected writer route
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then(async (data) => {
        if (data?.blocked || !data?.authenticated || !data?.user) {
          await logout();
          if (data?.blocked) {
            setAuthBlockedNotice(
              data?.error ||
                'Your account has been blocked by the administrator. Please contact the administrator for assistance.'
            );
            openLogin();
          }
          router.replace('/');
        }
      })
      .catch(() => {});

    const idParam = searchParams.get('id') || searchParams.get('slug');
    if (idParam) {
      loadArticleById(idParam);
    }

    if (searchParams.get('sidebar') === 'collapsed') {
      setSidebarCollapsed(true);
    }
    if (searchParams.get('tab') === 'seo') {
      setActiveSidebarTab('seo');
    }
    if (searchParams.get('modal') === 'image') {
      setShowImageModal(true);
      if (searchParams.get('dropdown') === 'size') {
        setSizeDropdownOpen(true);
      }
    }
    if (searchParams.get('preview') === 'true') {
      setShowPreviewModal(true);
    }

    if (idParam) {
      loadArticleById(idParam);
      return;
    }

    // Always start empty when opening "Create New Post" without an idParam
    try {
      localStorage.removeItem('entrepreneur_writer_draft');
    } catch (_) {}
    setTitle('');
    setSubtitle('');
    setHtmlContent('');
    setIsEditorEmpty(true);
    setFeaturedImageUrl('');
    setImageCaption('');
    setImageCredit('');
    setActiveImageCaption('');
    setActiveImageCredit('');
    setSelectedImageFigure(null);
    setSelectedImageProps(null);
    setImageBounds(null);
    setToolbarPosition(null);
    setModalImageUrl('');
    setSelectedSubCategories([]);
    setTags([]);
    setCardSummary('');
    setFocusKeyword('');
    setMetaDescription('');
    setEditingArticleId(null);
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
    }
  }, [searchParams]);

  // Hydrate initial author name from logged in user if not set or updated
  useEffect(() => {
    if (user?.name) {
      setAuthorName(user.name);
    } else if (user?.writerName) {
      setAuthorName(user.writerName);
    }
  }, [user?.name, user?.writerName]);

  // Dynamic Category Loading from Database: Load ALL categories and subcategories
  useEffect(() => {
    const fetchDynamicCategories = async () => {
      try {
        const res = await fetch('/api/categories');
        const data = await res.json();
        if (data?.success) {
          const catSet = new Set<string>(INITIAL_ALL_CATEGORIES);

          if (Array.isArray(data.categories) && data.categories.length > 0) {
            data.categories.forEach((cat: any) => {
              if (cat.name && typeof cat.name === 'string') {
                catSet.add(cat.name);
              }
              if (cat.parent_name && typeof cat.parent_name === 'string') {
                catSet.add(cat.parent_name);
              }
            });
          }

          if (Array.isArray(data.mainCategories)) {
            data.mainCategories.forEach((m: any) => {
              if (m.name) catSet.add(m.name);
              if (Array.isArray(m.subcategories)) {
                m.subcategories.forEach((s: any) => {
                  const sName = typeof s === 'string' ? s : s?.name;
                  if (sName) catSet.add(sName);
                });
              }
            });
          }

          if (catSet.size > 0) {
            setAllCategories(Array.from(catSet));
          }
        }
      } catch (err) {
        console.error('Error loading dynamic categories:', err);
      }
    };

    fetchDynamicCategories();
  }, []);

  // Requirement 5: Dynamic SEO Updates when heading or description changes (debounced by 500ms to eliminate typing lag)
  useEffect(() => {
    if (!mounted) return;
    const timer = setTimeout(() => {
      const descriptionSource = subtitle.trim() || extractPlainTextFromHtml(htmlContent);

      if (!isCardSummaryEdited && descriptionSource) {
        setCardSummary(generateCardSummary(descriptionSource));
      }
      if (!isFocusKeywordEdited && (title.trim() || descriptionSource)) {
        setFocusKeyword(generateFocusKeyword(title, descriptionSource));
      }
      if (!isMetaDescriptionEdited && descriptionSource) {
        setMetaDescription(generateMetaDescription(descriptionSource));
      }
      if (title.trim() || descriptionSource) {
        setSuggestedKeywords(generateFocusKeywordsList(title, descriptionSource));
      }
      if (title.trim()) {
        setMetaTitle(`${title.trim()} | United States Today`);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [title, subtitle, htmlContent, mounted, isCardSummaryEdited, isFocusKeywordEdited, isMetaDescriptionEdited]);

  // Auto-persist draft to draft storage on change (debounced by 1200ms and sanitized to avoid freezing the browser)
  useEffect(() => {
    if (!mounted) return;
    const timer = setTimeout(() => {
      try {
        const existingStr = localStorage.getItem('entrepreneur_writer_draft');
        const existing = existingStr ? JSON.parse(existingStr) : {};
        const rawContent = editorRef.current ? editorRef.current.innerHTML : htmlContent;
        // Strip large base64 data URLs exceeding 50KB to prevent browser freezing and storage quota overflow
        const safeContent = rawContent ? rawContent.replace(/src="data:image\/[^;]+;base64,[^"]{50000,}"/g, 'src=""') : '';
        const safeFeaturedImage = (featuredImageUrl && featuredImageUrl.length > 50000) ? '' : featuredImageUrl;
        localStorage.setItem(
          'entrepreneur_writer_draft',
          JSON.stringify({
            ...existing,
            title,
            subtitle,
            htmlContent: safeContent,
            featuredImageUrl: safeFeaturedImage,
            authorName,
            mainCategory,
            selectedSubCategories,
            tags,
            cardSummary,
            focusKeyword,
            metaDescription,
            updatedAt: new Date().toISOString(),
          })
        );
      } catch {}
    }, 1200);

    return () => clearTimeout(timer);
  }, [title, subtitle, htmlContent, featuredImageUrl, mainCategory, selectedSubCategories, authorName, tags, cardSummary, focusKeyword, metaDescription, mounted]);

  const loadArticleById = async (idOrSlug: string) => {
    try {
      const res = await fetch(`/api/articles?slug=${encodeURIComponent(idOrSlug)}`);
      const data = await res.json();
      if (data?.success && data?.data?.length > 0) {
        const art = data.data[0];
        setEditingArticleId(art.dbId || art.id);
        if (art.status) setLoadedArticleStatus(String(art.status).toLowerCase());
        if (art.rejectionReason) setLoadedRejectionReason(String(art.rejectionReason));
        setTitle(art.title || '');
        setSubtitle(art.excerpt || '');
        if (art.authorName || art.author?.name) {
          setAuthorName(art.authorName || art.author?.name);
        }
        if (art.category) setMainCategory(art.category);
        if (art.subCategories) {
          if (Array.isArray(art.subCategories)) {
            setSelectedSubCategories(art.subCategories);
          } else if (typeof art.subCategories === 'string') {
            try {
              setSelectedSubCategories(JSON.parse(art.subCategories));
            } catch {
              setSelectedSubCategories(art.subCategories.split(',').map((s: string) => s.trim()));
            }
          }
        }
        if (art.tags) {
          if (Array.isArray(art.tags)) {
            setTags(art.tags);
          } else if (typeof art.tags === 'string') {
            try {
              setTags(JSON.parse(art.tags));
            } catch {
              setTags(art.tags.split(',').map((t: string) => t.trim()).filter(Boolean));
            }
          }
        }
        if (art.cardSummary) {
          setCardSummary(art.cardSummary);
          setIsCardSummaryEdited(true);
        }
        if (art.focusKeyword) {
          setFocusKeyword(art.focusKeyword);
          setIsFocusKeywordEdited(true);
        }
        if (art.metaDescription) {
          setMetaDescription(art.metaDescription);
          setIsMetaDescriptionEdited(true);
        }
        setDistEmails(Array.isArray(art.targetedEmails) ? art.targetedEmails : []);
        setBroadcastToSubscribers(
          art.broadcastToSubscribers !== undefined ? Boolean(art.broadcastToSubscribers) : true
        );
        setFeaturedImageUrl(art.imageUrl || '');
        if (art.readTime) setReadDuration(art.readTime);
        if (art.placement !== undefined) {
          setHomepagePlacement((art.placement || 'none').toLowerCase().trim());
        }
        if (art.newsletterBanner || art.newsletter_banner) {
          setNewsletterBanner(art.newsletterBanner || art.newsletter_banner);
        }
        if (art.content) {
          setHtmlContent(art.content);
          setIsEditorEmpty(false);
          setTimeout(() => {
            if (editorRef.current) {
              editorRef.current.innerHTML = art.content;
              normalizeEditorBlocks(editorRef.current);
              editorRef.current.querySelectorAll('figure.article-image-figure').forEach((f) => {
                f.setAttribute('draggable', 'true');
                (f as HTMLElement).style.cursor = 'grab';
                const img = f.querySelector('img');
                if (img) {
                  img.setAttribute('draggable', 'true');
                  (img as HTMLElement).style.cursor = 'grab';
                }
              });
            }
          }, 150);
        }
        showToast('Existing article loaded for editing.');
      }
    } catch (err) {
      console.error('Failed to load article:', err);
    }
  };

  const handleEditorInput = () => {
    if (!editorRef.current) return;
    editorRef.current.querySelectorAll('figure.article-image-figure').forEach((f) => {
      if (!f.getAttribute('draggable')) {
        f.setAttribute('draggable', 'true');
        (f as HTMLElement).style.cursor = 'grab';
      }
      const img = f.querySelector('img');
      if (img && !img.getAttribute('draggable')) {
        img.setAttribute('draggable', 'true');
        (img as HTMLElement).style.cursor = 'grab';
      }
    });
    const content = editorRef.current.innerHTML;
    const text = (editorRef.current.innerText || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\n/g, '')
      .replace(/\r/g, '')
      .trim();
    const hasMediaOrBlock =
      content.includes('<img') ||
      content.includes('<blockquote') ||
      content.includes('<pre') ||
      content.includes('<ol') ||
      content.includes('<ul');
    const isEmpty = text.length === 0 && !hasMediaOrBlock;
    setHtmlContent(content);
    setIsEditorEmpty(isEmpty);

    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    let insideQuote = false;
    let insideCode = false;
    if (sel && sel.anchorNode && editorRef.current?.contains(sel.anchorNode)) {
      let el: Node | null = sel.anchorNode;
      if (el.nodeType === Node.TEXT_NODE) el = el.parentNode;
      if ((el as HTMLElement)?.closest?.('blockquote')) insideQuote = true;
      if ((el as HTMLElement)?.closest?.('pre')) insideCode = true;
    }
    setIsQuoteActive(insideQuote);
    setIsCodeActive(insideCode);

    const fullText = (title + ' ' + subtitle + ' ' + text).trim();
    const wordCount = fullText.split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.ceil(wordCount / 180));
    setReadDuration(`${minutes} min read`);
  };

  const updateActiveFormats = () => {
    if (typeof window === 'undefined') return;
    try {
      const isBold = document.queryCommandState('bold');
      const isItalic = document.queryCommandState('italic');
      const isUnderline = document.queryCommandState('underline');
      const isStrike = document.queryCommandState('strikeThrough');
      const isSub = document.queryCommandState('subscript');
      const isSuper = document.queryCommandState('superscript');
      let isOL = document.queryCommandState('insertOrderedList');
      let isUL = document.queryCommandState('insertUnorderedList');

      let isLink = false;
      let insideQuote = false;
      let insideCode = false;

      const sel = window.getSelection();
      if (sel && sel.anchorNode && editorRef.current?.contains(sel.anchorNode)) {
        let el: Node | null = sel.anchorNode;
        if (el.nodeType === Node.TEXT_NODE) el = el.parentNode;
        if ((el as HTMLElement)?.closest?.('blockquote')) insideQuote = true;
        if ((el as HTMLElement)?.closest?.('pre')) insideCode = true;
        while (el && el !== editorRef.current) {
          const tag = (el as HTMLElement).tagName?.toLowerCase();
          if (tag === 'a') isLink = true;
          if (tag === 'ol') isOL = true;
          if (tag === 'ul') isUL = true;
          el = el.parentNode;
        }
      }

      setIsQuoteActive(insideQuote);
      setIsCodeActive(insideCode);

      setActiveFormats({
        bold: isBold,
        italic: isItalic,
        underline: isUnderline,
        strikeThrough: isStrike,
        subscript: isSub,
        superscript: isSuper,
        insertOrderedList: isOL,
        insertUnorderedList: isUL,
        link: isLink,
        blockquote: insideQuote,
        code: insideCode,
      });
    } catch {}
  };

  const saveSelectionRange = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0);
    }
    updateActiveFormats();
  };

  const ensureEditorSelection = () => {
    if (!editorRef.current) return null;
    editorRef.current.focus();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0);
      return sel;
    }
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return sel;
    }
    return sel;
  };

  const executeFormatting = (command: string, value: string | undefined = undefined) => {
    if (editorRef.current) {
      ensureEditorSelection();
      document.execCommand(command, false, value);
      handleEditorInput();
      setTimeout(updateActiveFormats, 50);
    }
  };

  // Full-featured Link Modal Handlers
  const openLinkModal = () => {
    saveSelectionRange();
    const sel = window.getSelection();
    let selectedText = '';
    let existingAnchor: HTMLAnchorElement | null = null;

    if (sel && sel.rangeCount > 0) {
      selectedText = sel.toString();
      let node: Node | null = sel.anchorNode;
      if (node && node.nodeType === Node.TEXT_NODE) {
        node = node.parentNode;
      }
      while (node && node !== editorRef.current) {
        if ((node as HTMLElement).tagName?.toLowerCase() === 'a') {
          existingAnchor = node as HTMLAnchorElement;
          break;
        }
        node = node?.parentNode || null;
      }
    }

    if (existingAnchor) {
      setCurrentLinkElement(existingAnchor);
      setLinkUrl(existingAnchor.getAttribute('href') || '');
      setLinkText(existingAnchor.textContent || selectedText);
      setLinkOpenNewTab(existingAnchor.getAttribute('target') === '_blank');
    } else {
      setCurrentLinkElement(null);
      setLinkUrl('');
      setLinkText(selectedText);
      setLinkOpenNewTab(true);
    }

    setShowLinkModal(true);
  };

  const handleApplyLink = () => {
    let cleanUrl = linkUrl.trim();
    if (!cleanUrl) {
      showToast('Please enter a valid URL.', 'warning');
      return;
    }
    if (cleanUrl.toLowerCase().startsWith('javascript:')) {
      showToast('JavaScript links are not permitted for security reasons.', 'error');
      return;
    }
    if (
      !cleanUrl.startsWith('http://') &&
      !cleanUrl.startsWith('https://') &&
      !cleanUrl.startsWith('mailto:') &&
      !cleanUrl.startsWith('#') &&
      !cleanUrl.startsWith('/')
    ) {
      cleanUrl = 'https://' + cleanUrl;
    }

    if (currentLinkElement) {
      currentLinkElement.setAttribute('href', cleanUrl);
      if (linkOpenNewTab) {
        currentLinkElement.setAttribute('target', '_blank');
        currentLinkElement.setAttribute('rel', 'noopener noreferrer');
      } else {
        currentLinkElement.removeAttribute('target');
        currentLinkElement.removeAttribute('rel');
      }
      if (linkText.trim()) {
        currentLinkElement.textContent = linkText.trim();
      }
      currentLinkElement.className = 'text-blue-600 underline hover:text-blue-800 transition-colors cursor-pointer';
      handleEditorInput();
      setShowLinkModal(false);
      showToast('Link updated successfully.');
      setTimeout(updateActiveFormats, 50);
      return;
    }

    if (editorRef.current) {
      editorRef.current.focus();
      if (savedRangeRef.current) {
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(savedRangeRef.current);
        }
      }

      const sel = window.getSelection();
      const hasSelection = sel && !sel.isCollapsed && sel.toString().length > 0;

      if (hasSelection) {
        document.execCommand('createLink', false, cleanUrl);
        if (editorRef.current) {
          const links = editorRef.current.querySelectorAll('a');
          links.forEach((a) => {
            if (a.getAttribute('href') === cleanUrl) {
              a.className = 'text-blue-600 underline hover:text-blue-800 transition-colors cursor-pointer';
              if (linkOpenNewTab) {
                a.setAttribute('target', '_blank');
                a.setAttribute('rel', 'noopener noreferrer');
              }
            }
          });
        }
      } else {
        const textToDisplay = linkText.trim() || cleanUrl;
        const targetAttr = linkOpenNewTab ? ' target="_blank" rel="noopener noreferrer"' : '';
        const linkHtml = `<a href="${cleanUrl}" class="text-blue-600 underline hover:text-blue-800 transition-colors cursor-pointer"${targetAttr}>${textToDisplay}</a>&nbsp;`;
        document.execCommand('insertHTML', false, linkHtml);
      }

      handleEditorInput();
      setShowLinkModal(false);
      showToast('Link inserted successfully.');
      setTimeout(updateActiveFormats, 50);
    }
  };

  const handleRemoveLink = () => {
    if (currentLinkElement) {
      const text = currentLinkElement.textContent || '';
      const textNode = document.createTextNode(text);
      currentLinkElement.parentNode?.replaceChild(textNode, currentLinkElement);
      handleEditorInput();
      setShowLinkModal(false);
      showToast('Link removed.');
      setTimeout(updateActiveFormats, 50);
    } else {
      executeFormatting('unlink');
      setShowLinkModal(false);
      showToast('Link removed.');
      setTimeout(updateActiveFormats, 50);
    }
  };

  // Requirement: Toggle Quote Card Section at exact cursor position
  const toggleQuoteSection = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();

    const sel = window.getSelection();
    let range: Range | null = null;
    if (sel && sel.rangeCount > 0 && editorRef.current.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else if (savedRangeRef.current && editorRef.current.contains(savedRangeRef.current.commonAncestorContainer)) {
      range = savedRangeRef.current;
    }

    // Check if cursor is currently inside an existing quote block
    let existingQuote: HTMLElement | null = null;
    if (range) {
      let node: Node | null = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
      existingQuote = (node as HTMLElement)?.closest?.('blockquote') || null;
    }

    // If not directly inside, check last toggled quote element if it still exists in editor
    if (!existingQuote && lastToggledQuoteElRef.current && editorRef.current.contains(lastToggledQuoteElRef.current)) {
      existingQuote = lastToggledQuoteElRef.current;
    }

    if (existingQuote) {
      // TOGGLE OFF: remove blockquote and restore original content as paragraph(s)
      quoteContentRef.current = existingQuote.innerHTML;
      const text = existingQuote.innerText?.trim() || existingQuote.textContent?.trim() || '';
      const p = document.createElement('p');
      p.innerHTML = text ? text.replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br>') : '<br>';

      existingQuote.parentNode?.replaceChild(p, existingQuote);
      lastToggledQuoteElRef.current = null;
      setIsQuoteActive(false);

      // Place cursor in restored paragraph
      const newRange = document.createRange();
      newRange.selectNodeContents(p);
      newRange.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(newRange);
      savedRangeRef.current = newRange;

      handleEditorInput();
      showToast('Quote section removed and restored to text.');
      setTimeout(updateActiveFormats, 50);
      return;
    }

    // TOGGLE ON: Format current paragraph or selection as quote block in-place
    let targetBlock: HTMLElement | null = null;
    if (range) {
      let node: Node | null = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
      targetBlock = ((node as HTMLElement)?.closest?.('p, div, h1, h2, h3, h4, h5, h6, li') as HTMLElement | null) || null;
      if (targetBlock && !editorRef.current.contains(targetBlock)) targetBlock = null;
      if (targetBlock === editorRef.current) targetBlock = null;
    }

    const quoteEl = document.createElement('blockquote');
    quoteEl.id = 'writer-quote-section';
    quoteEl.className = 'quote-section border-l-[3px] border-[#EA580C] pl-4 py-1.5 my-3 text-slate-800 font-serif text-base';
    quoteEl.setAttribute('contenteditable', 'true');

    if (range && !range.collapsed && range.toString().trim()) {
      const fragment = range.extractContents();
      const p = document.createElement('p');
      p.appendChild(fragment);
      quoteEl.appendChild(p);
      range.insertNode(quoteEl);
    } else if (targetBlock && targetBlock.parentNode) {
      const content = targetBlock.innerHTML.trim() ? targetBlock.innerHTML : '<br>';
      quoteEl.innerHTML = `<p>${content}</p>`;
      targetBlock.parentNode.replaceChild(quoteEl, targetBlock);
    } else {
      quoteEl.innerHTML = '<p><br></p>';
      if (range) {
        range.insertNode(quoteEl);
      } else {
        editorRef.current.appendChild(quoteEl);
      }
    }

    lastToggledQuoteElRef.current = quoteEl;
    setIsQuoteActive(true);

    const pInside = quoteEl.querySelector('p') || quoteEl;
    const newRange = document.createRange();
    newRange.selectNodeContents(pInside);
    newRange.collapse(false);
    sel?.removeAllRanges();
    sel?.addRange(newRange);
    savedRangeRef.current = newRange;

    handleEditorInput();
    showToast('Quote section formatted.');
    setTimeout(updateActiveFormats, 50);
  };

  // Requirement: Toggle Code Block Section at exact cursor position
  const toggleCodeSection = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();

    const sel = window.getSelection();
    let range: Range | null = null;
    if (sel && sel.rangeCount > 0 && editorRef.current.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else if (savedRangeRef.current && editorRef.current.contains(savedRangeRef.current.commonAncestorContainer)) {
      range = savedRangeRef.current;
    }

    // Check if cursor is currently inside a code block
    let existingCode: HTMLElement | null = null;
    if (range) {
      let node: Node | null = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
      existingCode = (node as HTMLElement)?.closest?.('pre') || null;
    }

    // If not directly inside, check last toggled code element
    if (!existingCode && lastToggledCodeElRef.current && editorRef.current.contains(lastToggledCodeElRef.current)) {
      existingCode = lastToggledCodeElRef.current;
    }

    if (existingCode) {
      // TOGGLE OFF: remove pre and restore original content as paragraph
      codeContentRef.current = existingCode.innerHTML;
      const text = existingCode.textContent?.trim() || '';
      const p = document.createElement('p');
      p.innerHTML = text ? text.replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br>') : '<br>';

      existingCode.parentNode?.replaceChild(p, existingCode);
      lastToggledCodeElRef.current = null;
      setIsCodeActive(false);

      // Place cursor in restored paragraph
      const newRange = document.createRange();
      newRange.selectNodeContents(p);
      newRange.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(newRange);
      savedRangeRef.current = newRange;

      handleEditorInput();
      showToast('Code block removed and restored to text.');
      setTimeout(updateActiveFormats, 50);
      return;
    }

    // TOGGLE ON: Format current paragraph or selection as code block in-place
    let targetBlock: HTMLElement | null = null;
    if (range) {
      let node: Node | null = range.startContainer;
      if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
      targetBlock = ((node as HTMLElement)?.closest?.('p, div, h1, h2, h3, h4, h5, h6, li') as HTMLElement | null) || null;
      if (targetBlock && !editorRef.current.contains(targetBlock)) targetBlock = null;
      if (targetBlock === editorRef.current) targetBlock = null;
    }

    const codeEl = document.createElement('pre');
    codeEl.id = 'writer-code-section';
    codeEl.className = 'code-section bg-slate-50 border border-slate-200 text-slate-800 p-2.5 sm:p-3 rounded-md font-mono text-xs sm:text-sm my-3 overflow-x-auto whitespace-pre';
    codeEl.setAttribute('contenteditable', 'true');

    if (range && !range.collapsed && range.toString().trim()) {
      const fragment = range.extractContents();
      const codeTag = document.createElement('code');
      codeTag.appendChild(fragment);
      codeEl.appendChild(codeTag);
      range.insertNode(codeEl);
    } else if (targetBlock && targetBlock.parentNode) {
      const content = targetBlock.textContent?.trim() || targetBlock.innerHTML.trim() || '<br>';
      codeEl.innerHTML = `<code>${content}</code>`;
      targetBlock.parentNode.replaceChild(codeEl, targetBlock);
    } else {
      codeEl.innerHTML = '<code><br></code>';
      if (range) {
        range.insertNode(codeEl);
      } else {
        editorRef.current.appendChild(codeEl);
      }
    }

    lastToggledCodeElRef.current = codeEl;
    setIsCodeActive(true);

    const codeInside = codeEl.querySelector('code') || codeEl;
    const newRange = document.createRange();
    newRange.selectNodeContents(codeInside);
    newRange.collapse(false);
    sel?.removeAllRanges();
    sel?.addRange(newRange);
    savedRangeRef.current = newRange;

    handleEditorInput();
    showToast('Code block formatted.');
    setTimeout(updateActiveFormats, 50);
  };

  // Requirement 6: Numbered and Bullet List toggle functions & selection handling
  const applyListFormatting = (listType: 'ol' | 'ul') => {
    if (!editorRef.current) return;
    ensureEditorSelection();
    const command = listType === 'ol' ? 'insertOrderedList' : 'insertUnorderedList';
    document.execCommand(command, false);

    // Ensure generated ol/ul have appropriate list classes
    const lists = editorRef.current.querySelectorAll(listType);
    lists.forEach((l) => {
      l.classList.add(listType === 'ol' ? 'editor-ordered-list' : 'editor-unordered-list');
    });

    handleEditorInput();
    setTimeout(updateActiveFormats, 50);
  };

  const toggleOrderedList = () => applyListFormatting('ol');
  const toggleUnorderedList = () => applyListFormatting('ul');

  // List Enter & Double Enter Handling (Pressing Enter creates next list item, double enter exits list)
  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter') {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        let node: Node | null = range.startContainer;
        if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
        const li = (node as HTMLElement)?.closest?.('li');
        if (li && (li.textContent === '' || li.textContent === '\n') && li.parentElement) {
          e.preventDefault();
          const parentList = li.parentElement;
          const p = document.createElement('p');
          p.innerHTML = '<br>';
          if (parentList.nextSibling) {
            parentList.parentNode?.insertBefore(p, parentList.nextSibling);
          } else {
            parentList.parentNode?.appendChild(p);
          }
          li.remove();
          if (parentList.children.length === 0) {
            parentList.remove();
          }
          const newRange = document.createRange();
          newRange.setStart(p, 0);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          handleEditorInput();
          setTimeout(updateActiveFormats, 50);
          return;
        }
      }
    }
    setTimeout(updateActiveFormats, 50);
  };

  // Image & Link selection inside editor
  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    // Ignore clicks inside the floating toolbar or open modals
    if (target.closest('.floating-image-toolbar') || target.closest('[role="dialog"]')) {
      return;
    }

    // Requirement 1: Link Redirection when clicking anchor tag
    const anchor = target.closest('a') as HTMLAnchorElement | null;
    if (anchor && editorRef.current?.contains(anchor)) {
      const href = anchor.getAttribute('href');
      if (href && href !== '#' && !href.startsWith('javascript:')) {
        const targetAttr = anchor.getAttribute('target') || '_blank';
        window.open(href, targetAttr, 'noopener,noreferrer');
        showToast(`Redirecting to ${href}...`, 'success');
        return;
      }
    }

    const figure = target.closest('figure.article-image-figure') as HTMLElement | null;

    if (figure && editorRef.current?.contains(figure)) {
      figure.setAttribute('draggable', 'true');
      figure.style.cursor = 'grab';
      if (!figure.dataset.imageId) {
        figure.dataset.imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
      }
      setSelectedImageFigure(figure);
      editingImageFigureRef.current = figure;
      editingImageIdRef.current = figure.dataset.imageId;

      const img = figure.querySelector('img');
      if (img) {
        img.setAttribute('draggable', 'true');
        (img as HTMLElement).style.cursor = 'grab';
      }
      const figcaption = figure.querySelector('figcaption');
      const captionSpan = figure.querySelector('.image-caption');
      const creditSpan = figure.querySelector('.image-credit');

      let parsedCaption = captionSpan ? captionSpan.textContent || '' : '';
      let parsedCredit = creditSpan ? creditSpan.textContent || '' : '';

      if (!parsedCaption && !parsedCredit && figcaption) {
        parsedCaption = figcaption.innerText || '';
      }

      let cleanCredit = parsedCredit.trim();
      if (cleanCredit.startsWith('(') && cleanCredit.endsWith(')')) {
        cleanCredit = cleanCredit.slice(1, -1).trim();
      }
      if (/^photo:\s*/i.test(cleanCredit)) {
        cleanCredit = cleanCredit.replace(/^photo:\s*/i, '').trim();
      }

      const size = (figure.dataset.size as 'small' | 'medium' | 'full') || 'medium';
      const align = (figure.dataset.align as 'left' | 'center' | 'no_wrap' | 'right') || 'center';

      const extractedCaption = figure.dataset.caption !== undefined ? figure.dataset.caption : parsedCaption;
      const extractedCredit = figure.dataset.credit !== undefined ? figure.dataset.credit : cleanCredit;

      setActiveImageCaption(extractedCaption);
      setActiveImageCredit(extractedCredit);
      setImageCaption(extractedCaption);
      setImageCredit(extractedCredit);

      setSelectedImageProps({
        src: img?.getAttribute('src') || '',
        alt: img?.getAttribute('alt') || '',
        caption: extractedCaption,
        credit: extractedCredit,
        size,
        alignment: align,
      });

      const targetEl = figure;
      const targetRect = targetEl.getBoundingClientRect();
      const container = editorRef.current.parentElement || editorRef.current;
      const containerRect = container.getBoundingClientRect();
      const bounds = {
        top: targetRect.top - containerRect.top,
        left: targetRect.left - containerRect.left,
        width: targetRect.width,
        height: targetRect.height,
      };
      setImageBounds(bounds);

      setToolbarPosition({
        top: Math.max(8, bounds.top - 46),
        left: Math.max(8, Math.min(bounds.left, containerRect.width - 340)),
      });
    } else {
      setSelectedImageFigure(null);
      setImageBounds(null);
      setToolbarPosition(null);
      setSelectedImageProps(null);
      setActiveImageCaption('');
      setActiveImageCredit('');
    }
    updateActiveFormats();
  };

  const updateImageSelectionBounds = (fig: HTMLElement) => {
    if (!editorRef.current) return;
    const targetRect = fig.getBoundingClientRect();
    const container = editorRef.current.parentElement || editorRef.current;
    const containerRect = container.getBoundingClientRect();
    const bounds = {
      top: targetRect.top - containerRect.top,
      left: targetRect.left - containerRect.left,
      width: targetRect.width,
      height: targetRect.height,
    };
    setImageBounds(bounds);

    setToolbarPosition({
      top: Math.max(8, bounds.top - 46),
      left: Math.max(8, Math.min(bounds.left, containerRect.width - 340)),
    });
  };

  useEffect(() => {
    if (!selectedImageFigure) return;
    const handleScrollOrResize = () => {
      if (selectedImageFigure && editorRef.current?.contains(selectedImageFigure)) {
        updateImageSelectionBounds(selectedImageFigure);
      }
    };
    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [selectedImageFigure]);

  const updateFigureCaptionAndCredit = (fig: HTMLElement, captionText: string, creditText: string) => {
    fig.dataset.caption = captionText;
    fig.dataset.credit = creditText;

    const captionSafe = captionText.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rawCredit = creditText.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;');

    let formattedCredit = '';
    if (rawCredit) {
      if (rawCredit.startsWith('(') && rawCredit.endsWith(')')) {
        formattedCredit = rawCredit.toUpperCase();
      } else if (/^photo:\s*/i.test(rawCredit)) {
        formattedCredit = `(${rawCredit.toUpperCase()})`;
      } else {
        formattedCredit = `(PHOTO: ${rawCredit.toUpperCase()})`;
      }
    }

    let figcaption = fig.querySelector('figcaption');
    if (!captionSafe && !formattedCredit) {
      if (figcaption) figcaption.remove();
    } else {
      if (!figcaption) {
        figcaption = document.createElement('figcaption');
        fig.appendChild(figcaption);
      }
      figcaption.className = 'flex items-center justify-between text-[11px] text-slate-500 mt-0.5 px-0.5 w-full font-sans select-none';
      figcaption.style.cssText = 'margin-top: 3px !important; margin-bottom: 0 !important; padding: 0 !important; display: flex !important; align-items: center !important; justify-content: space-between !important; width: 100% !important;';
      figcaption.innerHTML = `
        <span class="image-caption text-left text-slate-600 font-normal truncate max-w-[60%]">${captionSafe}</span>
        <span class="image-credit text-right text-slate-400 font-medium tracking-wide truncate max-w-[40%]">${formattedCredit}</span>
      `;
    }
    handleEditorInput();
  };

  const handleSidebarCaptionChange = (val: string) => {
    setActiveImageCaption(val);
    setImageCaption(val);
    if (selectedImageFigure && editorRef.current?.contains(selectedImageFigure)) {
      updateFigureCaptionAndCredit(selectedImageFigure, val, activeImageCredit);
    }
  };

  const handleSidebarCreditChange = (val: string) => {
    setActiveImageCredit(val);
    setImageCredit(val);
    if (selectedImageFigure && editorRef.current?.contains(selectedImageFigure)) {
      updateFigureCaptionAndCredit(selectedImageFigure, activeImageCaption, val);
    }
  };

  const getFigureStyle = (alignment: string, size: string) => {
    let maxWidth = '480px';
    let width = '100%';
    if (size === 'small') {
      maxWidth = '260px';
    } else if (size === 'medium') {
      maxWidth = '480px';
    } else if (size === 'full') {
      maxWidth = '100%';
      width = '100%';
    }

    let float = 'none';
    let clear = 'both';
    let display = 'block';
    let margin = '1.5rem auto';

    if (alignment === 'left') {
      float = 'left';
      clear = 'none';
      display = 'block';
      margin = '0.5rem 1.5rem 1rem 0';
    } else if (alignment === 'right') {
      float = 'right';
      clear = 'none';
      display = 'block';
      margin = '0.5rem 0 1rem 1.5rem';
    } else if (alignment === 'center') {
      float = 'none';
      clear = 'both';
      display = 'block';
      margin = '1.5rem auto';
    } else if (alignment === 'no_wrap') {
      float = 'none';
      clear = 'both';
      display = 'block';
      margin = '1.5rem auto 1.5rem 0';
    }

    return `display: ${display} !important; float: ${float} !important; clear: ${clear} !important; margin: ${margin} !important; width: ${width} !important; max-width: ${maxWidth} !important; height: fit-content !important; padding: 0 !important; box-sizing: border-box !important;`;
  };

  const handleUpdateImageSize = (size: 'small' | 'medium' | 'full') => {
    if (!selectedImageFigure) return;
    selectedImageFigure.dataset.size = size;

    selectedImageFigure.classList.remove('max-w-[250px]', 'max-w-[260px]', 'max-w-[450px]', 'max-w-[480px]', 'w-full', 'max-w-none', 'w-fit');
    if (size === 'small') {
      selectedImageFigure.classList.add('max-w-[260px]', 'w-fit');
    } else if (size === 'medium') {
      selectedImageFigure.classList.add('max-w-[480px]', 'w-fit');
    } else {
      selectedImageFigure.classList.add('w-full', 'max-w-none');
    }

    const alignment = (selectedImageFigure.dataset.align as 'left' | 'center' | 'no_wrap' | 'right') || 'center';
    selectedImageFigure.style.cssText = getFigureStyle(alignment, size);

    setSelectedImageProps((prev) => (prev ? { ...prev, size } : null));
    handleEditorInput();
    updateImageSelectionBounds(selectedImageFigure);
    setTimeout(() => {
      if (selectedImageFigure) updateImageSelectionBounds(selectedImageFigure);
    }, 40);
    showToast(`Image size updated to ${size.toUpperCase()}`);
  };

  const handleUpdateImageAlignment = (alignment: 'left' | 'center' | 'no_wrap' | 'right') => {
    if (!selectedImageFigure) return;
    selectedImageFigure.dataset.align = alignment;

    selectedImageFigure.classList.remove(
      'float-left',
      'mr-6',
      'mb-4',
      'my-2',
      'float-right',
      'ml-6',
      'mx-auto',
      'text-center',
      'clear-both',
      'my-6',
      'block',
      'w-fit'
    );

    const size = (selectedImageFigure.dataset.size as 'small' | 'medium' | 'full') || 'medium';

    if (alignment === 'left') {
      selectedImageFigure.classList.add('float-left', 'mr-6', 'mb-4', 'my-2', 'w-fit');
    } else if (alignment === 'right') {
      selectedImageFigure.classList.add('float-right', 'ml-6', 'mb-4', 'my-2', 'w-fit');
    } else if (alignment === 'no_wrap') {
      selectedImageFigure.classList.add('my-6', 'block', 'clear-both', 'w-fit');
    } else {
      selectedImageFigure.classList.add('my-6', 'block', 'clear-both', 'mx-auto', 'text-center', 'w-fit');
    }

    selectedImageFigure.style.cssText = getFigureStyle(alignment, size);

    setSelectedImageProps((prev) => (prev ? { ...prev, alignment } : null));
    handleEditorInput();
    updateImageSelectionBounds(selectedImageFigure);
    setTimeout(() => {
      if (selectedImageFigure) updateImageSelectionBounds(selectedImageFigure);
    }, 40);
    showToast(`Image alignment updated to ${alignment}`);
  };

  const normalizeEditorBlocks = (editor: HTMLElement) => {
    const childNodes = Array.from(editor.childNodes);
    let currentInlineNodes: Node[] = [];

    const flushInlineNodes = () => {
      if (currentInlineNodes.length === 0) return;
      const rawHtml = currentInlineNodes
        .map((n) => {
          if (n.nodeType === Node.TEXT_NODE) {
            return (n.textContent || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          }
          return (n as HTMLElement).outerHTML || '';
        })
        .join('');

      const paragraphs = rawHtml.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
      const firstNode = currentInlineNodes[0];

      if (paragraphs.length > 0) {
        paragraphs.forEach((pText) => {
          const p = document.createElement('p');
          p.className = 'my-3';
          p.innerHTML = pText.replace(/\n/g, '<br>');
          editor.insertBefore(p, firstNode);
        });
      }

      currentInlineNodes.forEach((n) => n.parentNode?.removeChild(n));
      currentInlineNodes = [];
    };

    for (const node of childNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        const tag = el.tagName.toLowerCase();
        if (
          ['figure', 'p', 'div', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'pre'].includes(tag)
        ) {
          flushInlineNodes();
        } else {
          currentInlineNodes.push(node);
        }
      } else if (node.nodeType === Node.TEXT_NODE) {
        if (node.textContent && node.textContent.trim().length > 0) {
          currentInlineNodes.push(node);
        } else {
          node.parentNode?.removeChild(node);
        }
      }
    }
    flushInlineNodes();
  };

  const handleMoveImage = (direction: 'up' | 'down') => {
    if (!selectedImageFigure || !editorRef.current) return;
    const editor = editorRef.current;
    let figure = selectedImageFigure;

    // Elevate figure to direct child of editorRef if nested
    if (figure.parentElement && figure.parentElement !== editor && editor.contains(figure.parentElement)) {
      const parentBlock = figure.parentElement;
      editor.insertBefore(figure, parentBlock);
      if (parentBlock.tagName === 'P' && !parentBlock.textContent?.trim() && !parentBlock.querySelector('img')) {
        parentBlock.remove();
      }
    }

    normalizeEditorBlocks(editor);

    if (direction === 'up') {
      let target = figure.previousElementSibling as HTMLElement | null;
      while (
        target &&
        target.tagName === 'P' &&
        !target.textContent?.trim() &&
        !target.querySelector('img') &&
        target.previousElementSibling
      ) {
        const emptyP = target;
        target = target.previousElementSibling as HTMLElement | null;
        emptyP.remove();
      }
      if (target && editor.contains(target)) {
        editor.insertBefore(figure, target);
        handleEditorInput();
        updateImageSelectionBounds(figure);
        setTimeout(() => {
          updateImageSelectionBounds(figure);
        }, 30);
      }
    } else {
      let target = figure.nextElementSibling as HTMLElement | null;
      while (
        target &&
        target.tagName === 'P' &&
        !target.textContent?.trim() &&
        !target.querySelector('img') &&
        target.nextElementSibling
      ) {
        const emptyP = target;
        target = target.nextElementSibling as HTMLElement | null;
        emptyP.remove();
      }
      if (target && editor.contains(target)) {
        if (target.nextSibling) {
          editor.insertBefore(figure, target.nextSibling);
        } else {
          editor.appendChild(figure);
        }
        handleEditorInput();
        updateImageSelectionBounds(figure);
        setTimeout(() => {
          updateImageSelectionBounds(figure);
        }, 30);
      }
    }
  };

  const handleDeleteSelectedImage = () => {
    if (!selectedImageFigure) return;
    selectedImageFigure.remove();
    setSelectedImageFigure(null);
    setImageBounds(null);
    setToolbarPosition(null);
    setSelectedImageProps(null);
    handleEditorInput();
    showToast('Image removed from article.');
  };

  const handleEditSelectedImage = () => {
    if (!selectedImageProps) return;
    if (selectedImageFigure) {
      if (!selectedImageFigure.dataset.imageId) {
        selectedImageFigure.dataset.imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
      }
      editingImageFigureRef.current = selectedImageFigure;
      editingImageIdRef.current = selectedImageFigure.dataset.imageId;
    }
    setModalImageUrl(selectedImageProps.src);
    setImageCaption(selectedImageProps.caption);
    setImageCredit(selectedImageProps.credit);
    setImageSize(selectedImageProps.size);
    setImageAlignment(selectedImageProps.alignment);
    setShowImageModal(true);
  };

  // Image Drag and Drop Helpers: Above, Below, Left, Right
  const getEditorBlockChild = (node: HTMLElement | null): HTMLElement | null => {
    if (!editorRef.current || !node) return null;
    let curr: HTMLElement | null = node;
    while (curr && curr.parentElement && curr.parentElement !== editorRef.current) {
      curr = curr.parentElement;
    }
    if (curr && curr.parentElement === editorRef.current) {
      return curr;
    }
    return null;
  };

  const clearDropIndicators = () => {
    if (!editorRef.current) return;
    const allTargets = editorRef.current.querySelectorAll('.drag-drop-target-active');
    allTargets.forEach((el) => {
      el.classList.remove(
        'drag-drop-target-active',
        'border-t-4',
        'border-b-4',
        'border-l-4',
        'border-r-4',
        'border-[#1642D0]',
        'border-solid',
        'transition-all'
      );
    });
  };

  const handleEditorDragStart = (e: React.DragEvent<HTMLElement>) => {
    const figure = ((e.target as HTMLElement).closest('figure.article-image-figure') || selectedImageFigure) as HTMLElement | null;
    if (figure && editorRef.current?.contains(figure)) {
      draggedFigureRef.current = figure;
      e.dataTransfer.setData('text/plain', figure.getAttribute('data-image-id') || 'figure');
      e.dataTransfer.effectAllowed = 'move';
      figure.style.opacity = '0.4';
      figure.style.cursor = 'grabbing';
    }
  };

  const handleEditorDragEnd = () => {
    if (draggedFigureRef.current) {
      draggedFigureRef.current.style.opacity = '1';
      draggedFigureRef.current.style.cursor = 'grab';
      draggedFigureRef.current = null;
    }
    clearDropIndicators();
  };

  const handleEditorDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!draggedFigureRef.current || !editorRef.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const targetEl = getEditorBlockChild(e.target as HTMLElement);
    if (!targetEl || targetEl === draggedFigureRef.current) {
      clearDropIndicators();
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const relY = (e.clientY - rect.top) / Math.max(rect.height, 1);

    clearDropIndicators();
    targetEl.classList.add('drag-drop-target-active', 'border-solid', 'border-[#1642D0]', 'transition-all');

    if (relX < 0.25) {
      targetEl.classList.add('border-l-4');
    } else if (relX > 0.75) {
      targetEl.classList.add('border-r-4');
    } else if (relY < 0.5) {
      targetEl.classList.add('border-t-4');
    } else {
      targetEl.classList.add('border-b-4');
    }
  };

  const handleEditorDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const figure = draggedFigureRef.current;
    if (!figure || !editorRef.current) return;
    e.preventDefault();
    figure.style.opacity = '1';
    figure.style.cursor = 'grab';

    const targetEl = getEditorBlockChild(e.target as HTMLElement);
    clearDropIndicators();
    draggedFigureRef.current = null;

    if (!targetEl || targetEl === figure) {
      if (editorRef.current.contains(e.target as Node) && targetEl !== figure) {
        editorRef.current.appendChild(figure);
        normalizeEditorBlocks(editorRef.current);
        handleEditorInput();
        setSelectedImageFigure(figure);
        updateImageSelectionBounds(figure);
        showToast('Image moved Below', 'success');
      }
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const relY = (e.clientY - rect.top) / Math.max(rect.height, 1);

    const size = (figure.dataset.size as 'small' | 'medium' | 'full') || 'medium';

    figure.classList.remove(
      'float-left', 'mr-6', 'mb-4', 'my-2',
      'float-right', 'ml-6',
      'mx-auto', 'text-center', 'clear-both', 'my-6', 'block', 'w-fit'
    );

    if (relX < 0.25) {
      // Drop LEFT: Wrap Text Right
      const appliedSize = size === 'full' ? 'medium' : size;
      figure.dataset.align = 'left';
      figure.dataset.size = appliedSize;
      figure.classList.add('float-left', 'mr-6', 'mb-4', 'my-2', 'w-fit');
      figure.style.cssText = getFigureStyle('left', appliedSize);
      editorRef.current.insertBefore(figure, targetEl);
      showToast('Image positioned to Left (Wrap Text Right)', 'success');
    } else if (relX > 0.75) {
      // Drop RIGHT: Wrap Text Left
      const appliedSize = size === 'full' ? 'medium' : size;
      figure.dataset.align = 'right';
      figure.dataset.size = appliedSize;
      figure.classList.add('float-right', 'ml-6', 'mb-4', 'my-2', 'w-fit');
      figure.style.cssText = getFigureStyle('right', appliedSize);
      editorRef.current.insertBefore(figure, targetEl);
      showToast('Image positioned to Right (Wrap Text Left)', 'success');
    } else if (relY < 0.5) {
      // Drop ABOVE: Centered block
      figure.dataset.align = 'center';
      figure.classList.add('my-6', 'block', 'clear-both', 'mx-auto', 'text-center', 'w-fit');
      figure.style.cssText = getFigureStyle('center', size);
      editorRef.current.insertBefore(figure, targetEl);
      showToast('Image moved Above', 'success');
    } else {
      // Drop BELOW: Centered block
      figure.dataset.align = 'center';
      figure.classList.add('my-6', 'block', 'clear-both', 'mx-auto', 'text-center', 'w-fit');
      figure.style.cssText = getFigureStyle('center', size);
      if (targetEl.nextSibling) {
        editorRef.current.insertBefore(figure, targetEl.nextSibling);
      } else {
        editorRef.current.appendChild(figure);
      }
      showToast('Image moved Below', 'success');
    }

    normalizeEditorBlocks(editorRef.current);
    handleEditorInput();
    setSelectedImageFigure(figure);
    updateImageSelectionBounds(figure);
    setTimeout(() => {
      updateImageSelectionBounds(figure);
    }, 40);
  };

  const handleToggleSubCategory = (sub: string) => {
    if (selectedSubCategories.includes(sub)) {
      setSelectedSubCategories((prev) => prev.filter((s) => s !== sub));
    } else {
      if (selectedSubCategories.length >= 5) {
        showToast('You can select a maximum of 5 sub-categories.', 'warning');
        return;
      }
      setSelectedSubCategories((prev) => [...prev, sub]);
    }
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const rawVal = e.currentTarget ? e.currentTarget.value : tagInput;
      const trimmed = (rawVal || '').trim().replace(/^#/, '');
      if (trimmed && !tags.includes(trimmed)) {
        if (tags.length >= 10) {
          showToast('Maximum 10 tags allowed.', 'warning');
          return;
        }
        setTags((prev) => [...prev, trimmed]);
        setTagInput('');
        if (e.currentTarget) e.currentTarget.value = '';
      }
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      // Allow backspace to pop last tag back into input for quick editing
      const lastTag = tags[tags.length - 1];
      setTags((prev) => prev.slice(0, -1));
      setTagInput(lastTag);
    }
  };

  const handleTagBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const rawVal = e.currentTarget ? e.currentTarget.value : tagInput;
    const trimmed = (rawVal || '').trim().replace(/^#/, '');
    if (trimmed && !tags.includes(trimmed)) {
      if (tags.length < 10) {
        setTags((prev) => [...prev, trimmed]);
        setTagInput('');
        if (e.currentTarget) e.currentTarget.value = '';
      }
    }
  };

  const handleEditTag = (tagToEdit: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToEdit));
    setTagInput(tagToEdit);
    setTimeout(() => {
      tagInputRef.current?.focus();
    }, 50);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleImageKeywordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const trimmed = imageKeywordInput.trim().replace(/^#/, '');
      if (trimmed && !imageKeywords.includes(trimmed)) {
        if (imageKeywords.length >= 4) {
          showToast('Maximum 4 keywords per image.', 'warning');
          return;
        }
        setImageKeywords((prev) => [...prev, trimmed]);
        setImageKeywordInput('');
      }
    }
  };

  const handleRemoveImageKeyword = (kwToRemove: string) => {
    setImageKeywords((prev) => prev.filter((k) => k !== kwToRemove));
  };

  const handleModalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/') && !/\.(jpg|jpeg|png|webp|gif|avif|jfif|bmp|tiff?|heic|heif|ico)$/i.test(file.name)) {
      showToast('Please select a valid image file (JPG, PNG, WebP, AVIF, etc.).', 'error');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('Image file size must be less than 20MB.', 'error');
      return;
    }

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data?.url) {
        setUploadedFileName(file.name);
        setModalImageUrl(data.url);
        showToast('Image uploaded to Backblaze B2 successfully!', 'success');
      } else {
        showToast(data?.error || 'Failed to upload image.', 'error');
      }
    } catch {
      showToast('Failed to upload image. Please try again.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleInsertImageIntoEditor = async () => {
    let finalUrl = modalImageUrl.trim();
    if (!finalUrl) {
      showToast('Please provide an image URL or choose a file.', 'error');
      return;
    }

    setIsInsertingImage(true);
    try {
      // Auto-convert non-webp data URLs into WebP
      if (finalUrl.startsWith('data:image/') && !finalUrl.startsWith('data:image/webp')) {
        try {
          const { webpDataUrl } = await convertImageToWebP(finalUrl);
          finalUrl = webpDataUrl;
        } catch (_) {}
      } else if (/^https?:\/\//i.test(finalUrl) || finalUrl.startsWith('/')) {
        // Wait for remote/uploaded image to finish loading before closing the modal
        await new Promise<void>((resolve) => {
          const img = new window.Image();
          const timer = setTimeout(resolve, 15000);
          img.onload = () => {
            clearTimeout(timer);
            resolve();
          };
          img.onerror = () => {
            clearTimeout(timer);
            resolve();
          };
          img.src = finalUrl;
        });
      }

    let sizeClass = 'max-w-[450px] w-fit';
    if (imageSize === 'small') {
      sizeClass = 'max-w-[250px] w-fit';
    } else if (imageSize === 'full') {
      sizeClass = 'w-full max-w-none';
    }

    let alignClass = 'my-6 block clear-both mx-auto text-center w-fit';
    if (imageAlignment === 'left') {
      alignClass = 'float-left mr-6 mb-4 my-2 text-left w-fit';
    } else if (imageAlignment === 'right') {
      alignClass = 'float-right ml-6 mb-4 my-2 text-right w-fit';
    } else if (imageAlignment === 'no_wrap') {
      alignClass = 'my-6 block clear-both text-left w-fit';
    }

    const captionSafe = imageCaption.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rawCredit = imageCredit.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Format credit cleanly: e.g. "122445" -> "(PHOTO: 122445)"
    let formattedCredit = '';
    if (rawCredit) {
      if (rawCredit.startsWith('(') && rawCredit.endsWith(')')) {
        formattedCredit = rawCredit;
      } else if (/^photo:\s*/i.test(rawCredit)) {
        formattedCredit = `(${rawCredit.toUpperCase()})`;
      } else {
        formattedCredit = `(PHOTO: ${rawCredit})`;
      }
    }

    const altSafe = (captionSafe || imageKeywords.join(', ') || title.trim() || 'Article Image').replace(/"/g, '&quot;');

    let figureInlineStyle = getFigureStyle(imageAlignment, imageSize);

    const captionMarkup = (captionSafe || formattedCredit)
      ? `<figcaption class="flex items-center justify-between text-[11px] text-slate-500 w-full font-sans select-none" style="margin-top: 2px !important; margin-bottom: 0 !important; padding: 0 !important; display: flex !important; align-items: center !important; justify-content: space-between !important; width: 100% !important;"><span class="image-caption text-left text-slate-600 font-normal truncate max-w-[60%]">${captionSafe}</span><span class="image-credit text-right text-slate-400 font-medium tracking-wide truncate max-w-[40%]">${formattedCredit}</span></figcaption>`
      : '';

    const targetFigure =
      editingImageFigureRef.current ||
      (editingImageIdRef.current && editorRef.current?.querySelector(`figure[data-image-id="${editingImageIdRef.current}"]`) as HTMLElement | null) ||
      (selectedImageFigure && editorRef.current?.contains(selectedImageFigure) ? selectedImageFigure : null);

    if (targetFigure && editorRef.current?.contains(targetFigure)) {
      targetFigure.dataset.size = imageSize;
      targetFigure.dataset.align = imageAlignment;
      targetFigure.dataset.caption = captionSafe;
      targetFigure.dataset.credit = rawCredit;
      targetFigure.className = `article-image-figure group relative cursor-pointer ${alignClass} ${sizeClass} select-none`;
      targetFigure.style.cssText = figureInlineStyle;
      const img = targetFigure.querySelector('img');
      if (img) {
        img.src = finalUrl;
        img.alt = altSafe;
        img.style.cssText = 'margin: 0 !important; padding: 0 !important; display: block !important;';
      }
      const figcaption = targetFigure.querySelector('figcaption');
      if (figcaption) {
        if (captionMarkup) {
          figcaption.className = 'flex items-center justify-between text-[11px] text-slate-500 w-full font-sans select-none';
          figcaption.style.cssText = 'margin-top: 2px !important; margin-bottom: 0 !important; padding: 0 !important; display: flex !important; align-items: center !important; justify-content: space-between !important; width: 100% !important;';
          figcaption.innerHTML = `<span class="image-caption text-left text-slate-600 font-normal truncate max-w-[60%]">${captionSafe}</span><span class="image-credit text-right text-slate-400 font-medium tracking-wide truncate max-w-[40%]">${formattedCredit}</span>`;
        } else {
          figcaption.remove();
        }
      } else if (captionMarkup) {
        targetFigure.insertAdjacentHTML('beforeend', captionMarkup);
      }

      if (!featuredImageUrl || (selectedImageProps && featuredImageUrl === selectedImageProps.src)) {
        setFeaturedImageUrl(finalUrl);
      }

      editingImageFigureRef.current = null;
      editingImageIdRef.current = null;
      setSelectedImageFigure(targetFigure);
      setSelectedImageProps({
        src: finalUrl,
        alt: altSafe,
        caption: captionSafe,
        credit: rawCredit,
        size: imageSize,
        alignment: imageAlignment,
      });

      handleEditorInput();
      updateImageSelectionBounds(targetFigure);
      setShowImageModal(false);
      showToast('Image updated successfully in place!', 'success');
      return;
    }

    const newImageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const figureMarkup = `<figure class="article-image-figure group relative cursor-grab active:cursor-grabbing ${alignClass} ${sizeClass} select-none" draggable="true" data-image-id="${newImageId}" data-size="${imageSize}" data-align="${imageAlignment}" data-caption="${captionSafe}" data-credit="${rawCredit}" contenteditable="false" style="${figureInlineStyle}"><img src="${finalUrl}" alt="${altSafe}" draggable="true" class="rounded-none w-full h-auto block object-cover shadow-2xs border border-slate-200 pointer-events-auto cursor-grab active:cursor-grabbing" style="margin: 0 !important; padding: 0 !important; display: block !important;" />${captionMarkup}</figure><p><br></p>`;

    if (editorRef.current) {
      editorRef.current.focus();
      if (savedRangeRef.current) {
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(savedRangeRef.current);
        }
      }
      document.execCommand('insertHTML', false, figureMarkup);

      if (!editorRef.current.innerHTML.includes(finalUrl)) {
        editorRef.current.innerHTML += figureMarkup;
      }
      handleEditorInput();
    }

    if (!featuredImageUrl) {
      setFeaturedImageUrl(finalUrl);
    }

    editingImageFigureRef.current = null;
    editingImageIdRef.current = null;
    setShowImageModal(false);
    setModalImageUrl('');
    setUploadedFileName('');
    setImageKeywords([]);
    setImageCaption('');
    setImageCredit('');
    setTimeout(() => {
      const inserted = editorRef.current?.querySelector(`figure[data-image-id="${newImageId}"]`) as HTMLElement | null;
      if (inserted) {
        setSelectedImageFigure(inserted);
        setActiveImageCaption(captionSafe);
        setActiveImageCredit(rawCredit);
        setSelectedImageProps({
          src: finalUrl,
          alt: altSafe,
          caption: captionSafe,
          credit: rawCredit,
          size: imageSize,
          alignment: imageAlignment,
        });
        updateImageSelectionBounds(inserted);
      }
      }, 60);
      showToast('Image inserted into article body!', 'success');
    } finally {
      setIsInsertingImage(false);
    }
  };

  const handleAutoGenerateSEO = () => {
    const descriptionSource =
      subtitle.trim() ||
      (editorRef.current ? extractPlainTextFromHtml(editorRef.current.innerHTML) : extractPlainTextFromHtml(htmlContent));

    if (!title.trim() && !descriptionSource) {
      showToast('Please enter an article title or description first before generating SEO.', 'error');
      return;
    }

    setIsGeneratingSeo(true);

    const generatedKeyword = generateFocusKeyword(title, descriptionSource);
    const generatedSummary = generateCardSummary(descriptionSource, title);
    const generatedMetaDesc = generateMetaDescription(descriptionSource, title);

    setFocusKeyword(generatedKeyword);
    setCardSummary(generatedSummary);
    setMetaDescription(generatedMetaDesc);
    setSuggestedKeywords(generateFocusKeywordsList(title, descriptionSource));
    setMetaTitle(title.trim() ? `${title.trim()} | United States Today` : 'Article | United States Today');

    // Reset manual edit tracking so user gets fresh auto-synced values
    setIsCardSummaryEdited(false);
    setIsFocusKeywordEdited(false);
    setIsMetaDescriptionEdited(false);

    setTimeout(() => {
      setIsGeneratingSeo(false);
      showToast('SEO fields auto-generated successfully!', 'success');
    }, 400);
  };

  const handleSaveDraft = async () => {
    if (!title.trim()) {
      showToast('Please enter an article headline/title to save draft.', 'error');
      return;
    }

    setIsSubmitting(true);
    setSubmittingAction('draft');
    const currentHtml = editorRef.current ? editorRef.current.innerHTML : htmlContent;
    let contentImg = '';
    if (editorRef.current) {
      contentImg = editorRef.current.querySelector('img')?.getAttribute('src') || '';
    }
    if (!contentImg && currentHtml) {
      const m = currentHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (m && m[1]) contentImg = m[1];
    }
    const latestImage = contentImg || featuredImageUrl || '';
    if (latestImage && latestImage !== featuredImageUrl) {
      setFeaturedImageUrl(latestImage);
    }

    try {
      localStorage.setItem(
        'entrepreneur_writer_draft',
        JSON.stringify({
          title: title.trim(),
          subtitle: subtitle.trim(),
          authorName: authorName.trim(),
          mainCategory,
          selectedSubCategories,
          tags,
          readDuration,
          featuredImageUrl: latestImage,
          htmlContent: currentHtml,
          cardSummary,
          focusKeyword,
          metaDescription,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }

    try {
      const payload: any = {
        title: title.trim(),
        category: mainCategory,
        excerpt: subtitle.trim() || cardSummary.trim() || title.trim(),
        content: currentHtml || subtitle.trim() || title.trim(),
        imageUrl: latestImage || '',
        status: 'draft',
        rejectionReason: null,
        placement: homepagePlacement,
        authorName: authorName.trim() || user?.writerName || user?.name || 'Samra Thasneem',
        authorEmail: user?.email,
        authorId: user?.id,
        submittedByUserId: user?.id,
        submittedByEmail: user?.email,
        readTime: readDuration,
        tags,
        subCategories: selectedSubCategories,
        cardSummary: cardSummary.trim(),
        focusKeyword: focusKeyword.trim(),
        metaDescription: metaDescription.trim(),
        targetedEmails: distEmails,
        broadcastToSubscribers,
      };

      if (editingArticleId) {
        payload.id = editingArticleId;
        payload.dbId = editingArticleId;
      }

      const res = await fetch('/api/articles', {
        method: editingArticleId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data?.success) {
        localStorage.removeItem('entrepreneur_writer_draft');
        showToast('Draft saved successfully! Redirecting...', 'success');
        setTimeout(() => {
          if (user?.role === 'admin' && loadedArticleStatus === 'published') {
            router.push('/admin');
          } else {
            router.push('/writer/dashboard?tab=draft');
          }
        }, 1000);
      } else {
        showToast(data?.error || 'Failed to save draft to server.', 'error');
      }
    } catch {
      showToast('Network error while saving draft.', 'error');
    } finally {
      setIsSubmitting(false);
      setSubmittingAction(null);
    }
  };

  const handleSubmitForReview = async () => {
    const isHeldContributor = Boolean(
      user?.role === 'writer' &&
        (user?.writerType === 'contributor' || user?.quota?.writerType === 'contributor') &&
        (user?.accountHold || user?.quota?.isOnHold)
    );
    if (isHeldContributor) {
      showToast(
        'Your contributor account is currently on hold because the weekly 5-article quota was not met. You cannot submit articles.',
        'error'
      );
      return;
    }

    if (!title.trim()) {
      showToast('Please enter an article headline/title.', 'error');
      return;
    }

    const currentHtml = editorRef.current ? editorRef.current.innerHTML : htmlContent;
    const plainText = editorRef.current
      ? editorRef.current.innerText.replace(/\u00a0/g, ' ').replace(/&nbsp;/g, ' ').trim()
      : htmlContent.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\u00a0/g, ' ').trim();
    let contentImg = '';
    if (editorRef.current) {
      contentImg = editorRef.current.querySelector('img')?.getAttribute('src') || '';
    }
    if (!contentImg && currentHtml) {
      const m = currentHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (m && m[1]) contentImg = m[1];
    }
    const latestImage = contentImg || featuredImageUrl || '';

    const hasDescription = plainText.length > 0 || Boolean(subtitle && subtitle.trim().length > 0) || Boolean(cardSummary && cardSummary.trim().length > 0);
    const hasImage = Boolean(latestImage && latestImage.trim() !== '' && !latestImage.includes('placeholder'));

    if (!hasDescription && !hasImage) {
      showToast('Both an image and a description are required before submitting for review.', 'error');
      return;
    }

    if (!hasImage) {
      showToast('Please add at least one image before submitting your article for review.', 'error');
      return;
    }

    if (!hasDescription) {
      showToast('Please enter a description before submitting for review.', 'error');
      return;
    }

    if (latestImage && latestImage !== featuredImageUrl) {
      setFeaturedImageUrl(latestImage);
    }

    setIsSubmitting(true);
    setSubmittingAction('submit');
    try {
      const payload: any = {
        title: title.trim(),
        category: mainCategory,
        excerpt: subtitle.trim() || cardSummary.trim() || title.trim(),
        content: currentHtml,
        imageUrl: latestImage,
        status: 'pending_review',
        rejectionReason: null,
        authorName: authorName.trim() || user?.writerName || user?.name || 'Samra Thasneem',
        authorEmail: user?.email,
        authorId: user?.id,
        submittedByUserId: user?.id,
        submittedByEmail: user?.email,
        readTime: readDuration,
        tags,
        subCategories: selectedSubCategories,
        cardSummary: cardSummary.trim(),
        focusKeyword: focusKeyword.trim(),
        metaDescription: metaDescription.trim(),
        targetedEmails: distEmails,
        broadcastToSubscribers,
      };

      if (editingArticleId) {
        payload.id = editingArticleId;
        payload.dbId = editingArticleId;
      }

      const res = await fetch('/api/articles', {
        method: editingArticleId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data?.success) {
        localStorage.removeItem('entrepreneur_writer_draft');
        try {
          const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
          const meData = await meRes.json();
          if (meData?.authenticated && meData?.user) {
            updateUser(meData.user);
          }
        } catch {}
        showToast('Article submitted for review successfully! Redirecting...', 'success');
        setTimeout(() => {
          router.push('/writer/dashboard?tab=pending_review');
        }, 1000);
      } else {
        showToast(data?.error || 'Failed to submit article.', 'error');
      }
    } catch {
      showToast('Network error while submitting article.', 'error');
    } finally {
      setIsSubmitting(false);
      setSubmittingAction(null);
    }
  };

  const handleApproveAndPublish = async () => {
    if (!title.trim()) {
      showToast('Please enter an article headline/title.', 'error');
      return;
    }

    const currentHtml = editorRef.current ? editorRef.current.innerHTML : htmlContent;
    let contentImg = '';
    if (editorRef.current) {
      contentImg = editorRef.current.querySelector('img')?.getAttribute('src') || '';
    }
    if (!contentImg && currentHtml) {
      const m = currentHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (m && m[1]) contentImg = m[1];
    }
    const latestImage = contentImg || featuredImageUrl || '';

    if (latestImage && latestImage !== featuredImageUrl) {
      setFeaturedImageUrl(latestImage);
    }

    setIsSubmitting(true);
    setSubmittingAction('approve');
    try {
      const payload: any = {
        title: title.trim(),
        category: mainCategory,
        excerpt: subtitle.trim() || cardSummary.trim() || title.trim(),
        content: currentHtml || subtitle.trim() || title.trim(),
        imageUrl: latestImage,
        status: 'published',
        publishedAt: new Date().toISOString(),
        placement: homepagePlacement,
        newsletterBanner: newsletterBanner,
        authorName: authorName.trim() || user?.writerName || user?.name || 'Samra Thasneem',
        authorEmail: user?.email,
        authorId: user?.id,
        submittedByUserId: user?.id,
        submittedByEmail: user?.email,
        readTime: readDuration,
        tags,
        subCategories: selectedSubCategories,
        cardSummary: cardSummary.trim(),
        focusKeyword: focusKeyword.trim(),
        metaDescription: metaDescription.trim(),
        targetedEmails: distEmails,
        broadcastToSubscribers,
      };

      if (editingArticleId) {
        payload.id = editingArticleId;
        payload.dbId = editingArticleId;
      }

      const res = await fetch('/api/articles', {
        method: editingArticleId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data?.success) {
        localStorage.removeItem('entrepreneur_writer_draft');
        const fromTab = searchParams.get('from');
        const isFromPublished = fromTab === 'published' || loadedArticleStatus === 'published';
        const nlInfo = data?.newsletterDelivery;
        if (nlInfo?.triggered && nlInfo.sentCount > 0) {
          showToast(
            `${isFromPublished ? 'Article updated & published' : 'Article approved & published'}! Newsletter sent to ${nlInfo.sentCount} recipient(s).`,
            'success'
          );
        } else {
          showToast(
            isFromPublished
              ? 'Article updated and published successfully! Redirecting...'
              : 'Article approved and published successfully! Redirecting...',
            'success'
          );
        }
        setTimeout(() => {
          if (isFromPublished) {
            router.push('/admin?tab=published');
          } else {
            router.push('/admin');
          }
        }, 800);
      } else {
        showToast(data?.error || 'Failed to publish article.', 'error');
      }
    } catch {
      showToast('Network error while publishing article.', 'error');
    } finally {
      setIsSubmitting(false);
      setSubmittingAction(null);
    }
  };

  // Reject to Trash - Opens Modal
  const handleRejectToTrash = () => {
    setRejectReasonInput('');
    setShowRejectModal(true);
  };

  const handleConfirmRejectToTrash = async () => {
    const idToUse = editingArticleId || searchParams.get('id') || searchParams.get('slug');
    if (!idToUse) {
      router.push('/admin');
      return;
    }
    setIsSubmitting(true);
    setSubmittingAction('reject');
    try {
      const trimmedReason = rejectReasonInput.trim();
      // Reject article and move to Writer Dashboard Rejected section
      const res = await fetch('/api/articles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: idToUse,
          dbId: editingArticleId,
          slug: searchParams.get('id') || searchParams.get('slug') || idToUse,
          status: 'rejected',
          rejectionReason: trimmedReason || '',
        }),
      });
      const data = await res.json().catch(() => ({ success: res.ok }));
      if (res.ok && data?.success !== false) {
        setShowRejectModal(false);
        showToast('Article rejected and moved to Writer Dashboard Rejected section.', 'success');
        setTimeout(() => {
          router.push('/admin');
        }, 800);
      } else {
        showToast(data?.error || 'Failed to reject article.', 'error');
      }
    } catch {
      showToast('Network error while processing article.', 'error');
    } finally {
      setIsSubmitting(false);
      setSubmittingAction(null);
    }
  };

  const currentSlug = (title || 'new-business-headline')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-slate-800 antialiased selection:bg-[#EA580C] selection:text-white">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed top-16 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-2xl text-white font-medium text-xs tracking-wide transition-all animate-in slide-in-from-top-3 ${
            toastMessage.type === 'error'
              ? 'bg-red-600'
              : toastMessage.type === 'warning'
              ? 'bg-amber-600'
              : 'bg-emerald-600'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : toastMessage.type === 'warning' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Check className="w-4 h-4 shrink-0" />
          )}
          <span>{typeof toastMessage.text === 'string' ? toastMessage.text : ((toastMessage.text as any)?.message || String(toastMessage.text || ''))}</span>
        </div>
      )}

      {/* 1. TOP STICKY DARK NAV BAR matching Reference Image 1 */}
      <header className="sticky top-0 z-40 bg-[#0B132B] text-white px-3 sm:px-5 lg:px-6 py-3.5 shadow-md border-b border-slate-800">
        <div className="w-full max-w-[1680px] mx-auto flex items-center justify-between gap-4">
          
          {/* Left: CANCEL button + Dynamic Real-time Headline */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <button
              onClick={() => {
                const fromTab = searchParams.get('from');
                if (user?.role === 'admin') {
                  if (fromTab === 'published' || loadedArticleStatus === 'published') {
                    router.push('/admin?tab=published');
                  } else {
                    router.push('/admin');
                  }
                } else if (loadedArticleStatus === 'rejected') {
                  router.push('/writer/dashboard?tab=rejected');
                } else if (loadedArticleStatus === 'draft') {
                  router.push('/writer/dashboard?tab=draft');
                } else {
                  router.push('/writer/dashboard');
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>CANCEL</span>
            </button>

            <div className="h-4 w-px bg-slate-700/80 mx-1 shrink-0" />

            {/* Dynamic Headline Preview */}
            <span
              suppressHydrationWarning
              className="text-[11px] font-mono font-medium tracking-wider text-slate-300 uppercase truncate max-w-[420px] sm:max-w-[550px] lg:max-w-[650px]"
            >
              {mounted && (!user || user?.role !== 'writer') && (loadedArticleStatus === 'published' || loadedArticleStatus === 'pending_review')
                ? `REVIEWING: ${title.trim() ? title.toUpperCase() : 'NEW BUSINESS HEADLINE'}`
                : (title.trim() ? title.toUpperCase() : 'NEW BUSINESS HEADLINE')}
            </span>
          </div>

          {/* Right Action Controls: PREVIEW, REJECT TO TRASH, APPROVE & PUBLISH */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0" suppressHydrationWarning>
            {/* PREVIEW Button */}
            <button
              type="button"
              onClick={handleOpenPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>PREVIEW</span>
            </button>

            {mounted && (!user || user?.role !== 'writer') && (loadedArticleStatus === 'published' || loadedArticleStatus === 'pending_review') ? (
              <>
                {/* REJECT TO TRASH (Red Button) */}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleRejectToTrash}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submittingAction === 'reject' ? (
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  )}
                  <span>{submittingAction === 'reject' ? 'Loading...' : 'REJECT TO TRASH'}</span>
                </button>

                {/* APPROVE & PUBLISH or UPDATE & PUBLISH (Green Button) */}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleApproveAndPublish}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submittingAction === 'approve' ? (
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  )}
                  <span>
                    {submittingAction === 'approve'
                      ? 'Loading...'
                      : loadedArticleStatus === 'published'
                      ? 'UPDATE & PUBLISH'
                      : 'APPROVE & PUBLISH'}
                  </span>
                </button>
              </>
            ) : mounted ? (
              <>
                {/* SAVE DRAFT Button */}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={isSubmitting}
                  className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer border border-slate-700 disabled:opacity-50 shadow-2xs"
                >
                  {submittingAction === 'draft' ? (
                    <span className="w-3.5 h-3.5 border-2 border-slate-200 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span className={submittingAction === 'draft' ? 'inline' : 'hidden sm:inline'}>
                    {submittingAction === 'draft' ? 'Loading...' : 'Save Draft'}
                  </span>
                </button>

                {/* SUBMIT FOR REVIEW (Bright Orange Button — locked if Contributor is on Hold) */}
                {(() => {
                  const isSubmitLocked = Boolean(
                    user?.role === 'writer' &&
                      (user?.writerType === 'contributor' || user?.quota?.writerType === 'contributor') &&
                      (user?.accountHold || user?.quota?.isOnHold)
                  );
                  return (
                    <button
                      type="button"
                      onClick={handleSubmitForReview}
                      disabled={isSubmitting || isSubmitLocked}
                      title={isSubmitLocked ? 'Account on hold: weekly 5-article quota missed' : undefined}
                      className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-lg text-white text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 shadow-md ${
                        isSubmitLocked
                          ? 'bg-slate-600 opacity-60 cursor-not-allowed'
                          : 'bg-[#EA580C] hover:bg-[#C2410C] cursor-pointer disabled:opacity-50'
                      }`}
                    >
                      {submittingAction === 'submit' ? (
                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isSubmitLocked
                          ? 'Account On Hold'
                          : submittingAction === 'submit'
                          ? 'Loading...'
                          : 'Submit for Review'}
                      </span>
                    </button>
                  );
                })()}
              </>
            ) : null}

          </div>

        </div>
      </header>

      {/* 2. MAIN 2-COLUMN ARTICLE EDITOR AREA (Clean White Canvas) */}
      <main className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 lg:px-6 py-5 sm:py-7 flex-1">
        <div className="flex flex-col lg:flex-row gap-4 lg:gap-5 items-start justify-center relative">

          {/* Left Column: First Box (Article Editor Canvas) - FIXED SIZE AND POSITION (Never resizes on toggle) */}
          <div className="w-full lg:w-[860px] xl:w-[940px] 2xl:w-[980px] shrink-0 flex flex-col gap-5 relative">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs flex flex-col gap-5 min-h-[920px] lg:min-h-[960px] relative text-slate-800">
              
              {/* Toggle Article Settings Button (Exact matching Reference Image 1 marking 1) */}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((prev) => !prev)}
                aria-expanded={!sidebarCollapsed}
                aria-controls="article-settings-sidebar"
                className={`absolute top-5 w-8 h-8 bg-white border border-slate-300 hover:border-slate-400 rounded-lg shadow-xs flex items-center justify-center text-slate-700 hover:text-slate-900 transition-all cursor-pointer z-30 ${
                  sidebarCollapsed ? 'right-4' : '-right-4'
                }`}
                title={sidebarCollapsed ? 'Open Article Settings' : 'Hide Article Settings'}
                aria-label="Toggle Article Settings"
              >
                {!sidebarCollapsed ? (
                  <PanelRightClose className="w-4 h-4 text-slate-700" />
                ) : (
                  <PanelRightOpen className="w-4 h-4 text-slate-700" />
                )}
              </button>

              {/* HORIZONTAL RICH TEXT TOOLBAR - Sticky with dedicated top spacing & solid backdrop to prevent text overlap */}
              <div className="sticky top-[57px] sm:top-[61px] z-20 bg-white -mx-6 sm:-mx-8 px-6 sm:px-8 pt-3 sm:pt-4 pb-3 sm:pb-3.5 border-b border-slate-100 shadow-[0_4px_12px_-4px_rgba(0,0,0,0.05)]">
                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 p-2 bg-slate-50 border border-slate-200/90 rounded-xl text-slate-600 shadow-xs">
                
                {/* Group 1: Undo & Redo */}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => executeFormatting('undo')}
                  title="Undo"
                  className="p-1.5 hover:bg-white hover:text-slate-900 rounded-md transition-colors cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => executeFormatting('redo')}
                  title="Redo"
                  className="p-1.5 hover:bg-white hover:text-slate-900 rounded-md transition-colors cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>

                {/* Divider */}
                <span className="w-[1px] h-4 bg-slate-300 mx-1 select-none" />

                {/* Group 2: B, I, U (Strikethrough, Subscript, Superscript removed per Requirement 3) */}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => executeFormatting('bold')}
                  title="Bold"
                  className={`p-1.5 rounded-md transition-colors font-bold cursor-pointer ${
                    activeFormats.bold ? 'bg-slate-200 text-[#1642D0] shadow-2xs' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => executeFormatting('italic')}
                  title="Italic"
                  className={`p-1.5 rounded-md transition-colors italic cursor-pointer ${
                    activeFormats.italic ? 'bg-slate-200 text-[#1642D0] shadow-2xs' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => executeFormatting('underline')}
                  title="Underline"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    activeFormats.underline ? 'bg-slate-200 text-[#1642D0] shadow-2xs' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <UnderlineIcon className="w-4 h-4" />
                </button>

                {/* Divider */}
                <span className="w-[1px] h-4 bg-slate-300 mx-1 select-none" />

                {/* Group 3: Link & Lists (Numbered & Bulleted Lists per Requirement 6) */}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={openLinkModal}
                  title="Insert or Edit Link"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    activeFormats.link ? 'bg-slate-200 text-[#1642D0] shadow-2xs' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <Link2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={toggleUnorderedList}
                  title="Bulleted List"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    activeFormats.insertUnorderedList ? 'bg-slate-200 text-[#1642D0] shadow-2xs' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <ListIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={toggleOrderedList}
                  title="Numbered List"
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    activeFormats.insertOrderedList ? 'bg-slate-200 text-[#1642D0] shadow-2xs' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <ListOrdered className="w-4 h-4" />
                </button>

                {/* Divider */}
                <span className="w-[1px] h-4 bg-slate-300 mx-1 select-none" />

                {/* Group 4: Toggle Quote Section (3rd Icon) & Toggle Code Section (4th Icon) */}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={toggleQuoteSection}
                  title="Toggle Quote Section"
                  aria-pressed={isQuoteActive}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    isQuoteActive ? 'bg-slate-200 text-[#1642D0] shadow-2xs font-bold' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <Quote className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={toggleCodeSection}
                  title="Toggle Code Section"
                  aria-pressed={isCodeActive}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    isCodeActive ? 'bg-slate-200 text-[#1642D0] shadow-2xs font-bold' : 'hover:bg-white hover:text-slate-900 text-slate-600'
                  }`}
                >
                  <Code className="w-4 h-4" />
                </button>

                {/* Divider */}
                <span className="w-[1px] h-4 bg-slate-300 mx-1 select-none" />

                {/* Group 5: INSERT IMAGE (Cream/Orange Accent Button matching Reference Image 1) */}
                <button
                  type="button"
                  data-testid="toolbar-insert-image-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    saveSelectionRange();
                    setSelectedImageFigure(null);
                    editingImageFigureRef.current = null;
                    editingImageIdRef.current = null;
                    setModalImageUrl('');
                    setUploadedFileName('');
                    setImageCaption('');
                    setImageCredit('');
                    setActiveImageCaption('');
                    setActiveImageCredit('');
                    setImageKeywords([]);
                    setImageKeywordInput('');
                    setImageSize('full');
                    setShowImageModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FFEDD5] hover:bg-[#FFEDD5] text-[#EA580C] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-2xs"
                >
                  <ImageIcon className="w-4 h-4 text-[#EA580C]" />
                  <span>Insert Image</span>
                </button>

                </div>
              </div>

              {/* Title Field: "Add Title..." in large bold serif font with automatic word-wrapping */}
              <div>
                <textarea
                  ref={titleTextareaRef}
                  rows={1}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    autoResizeTextarea(e.target);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      subtitleTextareaRef.current?.focus();
                    }
                  }}
                  placeholder="Add Title..."
                  className="w-full text-3xl sm:text-4xl font-serif font-bold text-slate-900 placeholder:text-slate-300 border-none outline-none focus:ring-0 px-0 py-1 bg-transparent resize-none overflow-hidden block"
                  style={{
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    overflowWrap: 'anywhere',
                    maxWidth: '100%',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Subheading Field: "Add Subheading / Deck..." in italic serif font with automatic word-wrapping */}
              <div>
                <textarea
                  ref={subtitleTextareaRef}
                  rows={1}
                  value={subtitle}
                  onChange={(e) => {
                    setSubtitle(e.target.value);
                    autoResizeTextarea(e.target);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      editorRef.current?.focus();
                    }
                  }}
                  placeholder="Add Subheading / Deck..."
                  className="w-full text-lg sm:text-xl font-serif italic text-slate-700 placeholder:text-slate-300 border-none outline-none focus:ring-0 px-0 py-1 bg-transparent resize-none overflow-hidden block"
                  style={{
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    overflowWrap: 'anywhere',
                    maxWidth: '100%',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Rich Body Content Area: White canvas with floating image toolbar on image click */}
              <div className="relative flex-1 min-h-[480px] flex flex-col" onClick={handleEditorClick}>
                
                {/* Blue Selection Box with 4 Corner Handles matching Reference Image 4 */}
                {selectedImageFigure && imageBounds && (
                  <div
                    className="pointer-events-none absolute z-20 border-2 border-blue-500 rounded-xs"
                    style={{
                      top: `${imageBounds.top}px`,
                      left: `${imageBounds.left}px`,
                      width: `${imageBounds.width}px`,
                      height: `${imageBounds.height}px`,
                    }}
                  >
                    <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-white border-2 border-blue-500 rounded-full shadow-2xs" />
                    <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-white border-2 border-blue-500 rounded-full shadow-2xs" />
                    <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-white border-2 border-blue-500 rounded-full shadow-2xs" />
                    <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border-2 border-blue-500 rounded-full shadow-2xs" />
                  </div>
                )}

                {/* Floating Image Toolbar matching Reference Image 4 */}
                {selectedImageFigure && toolbarPosition && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    style={{ top: `${toolbarPosition.top}px`, left: `${toolbarPosition.left}px` }}
                    className="floating-image-toolbar absolute z-30 bg-[#0B132B] text-white px-3 py-1.5 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-2.5 text-xs animate-in fade-in duration-150 whitespace-nowrap"
                  >
                    {/* Edit Image Button */}
                    <button
                      type="button"
                      data-testid="floating-edit-image-btn"
                      onClick={handleEditSelectedImage}
                      className="bg-[#EA580C] hover:bg-[#C2410C] text-white px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit Image</span>
                    </button>

                    {/* Size Selector */}
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 select-none">
                      SIZE
                    </span>
                    <div className="flex items-center gap-1 font-bold text-xs">
                      <button
                        type="button"
                        onClick={() => handleUpdateImageSize('small')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                          selectedImageProps?.size === 'small' ? 'text-[#EA580C] font-extrabold' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateImageSize('medium')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                          selectedImageProps?.size === 'medium' ? 'text-[#EA580C] font-extrabold' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateImageSize('full')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                          selectedImageProps?.size === 'full' ? 'text-[#EA580C] font-extrabold' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        FULL
                      </button>
                    </div>

                    <span className="w-[1px] h-4 bg-slate-700 select-none" />

                    {/* Alignment Selector */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleUpdateImageAlignment('left')}
                        title="Left (Wrap Text Right)"
                        className={`p-1 cursor-pointer transition-colors rounded ${
                          selectedImageProps?.alignment === 'left' ? 'text-[#EA580C] bg-white/10' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <AlignLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateImageAlignment('center')}
                        title="Center (No Wrap)"
                        className={`p-1 cursor-pointer transition-colors rounded ${
                          selectedImageProps?.alignment === 'center' ? 'text-[#EA580C] bg-white/10' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <AlignCenter className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpdateImageAlignment('right')}
                        title="Right (Wrap Text Left)"
                        className={`p-1 cursor-pointer transition-colors rounded ${
                          selectedImageProps?.alignment === 'right' ? 'text-[#EA580C] bg-white/10' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <AlignRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="w-[1px] h-4 bg-slate-700 select-none" />

                    {/* Move Up / Move Down */}
                    <button
                      type="button"
                      onClick={() => handleMoveImage('up')}
                      title="Move Up"
                      className="p-1 text-slate-300 hover:text-white cursor-pointer transition-colors"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveImage('down')}
                      title="Move Down"
                      className="p-1 text-slate-300 hover:text-white cursor-pointer transition-colors"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    <span className="w-[1px] h-4 bg-slate-700 select-none" />

                    {/* Delete Image */}
                    <button
                      type="button"
                      onClick={handleDeleteSelectedImage}
                      title="Remove Image"
                      className="p-1 text-red-400 hover:text-red-300 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {isEditorEmpty && (
                  <div className="absolute top-2 left-0 text-base text-slate-300 pointer-events-none select-none font-sans">
                    Start writing or type / for plugins
                  </div>
                )}
                
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={handleEditorInput}
                  onDragStart={handleEditorDragStart}
                  onDragEnd={handleEditorDragEnd}
                  onDragOver={handleEditorDragOver}
                  onDrop={handleEditorDrop}
                  onSelect={() => {
                    saveSelectionRange();
                    updateActiveFormats();
                  }}
                  onKeyUp={() => {
                    saveSelectionRange();
                    updateActiveFormats();
                  }}
                  onMouseUp={() => {
                    saveSelectionRange();
                    updateActiveFormats();
                  }}
                  onKeyDown={handleEditorKeyDown}
                  className="article-editor-canvas article-editor-content w-full flex-1 min-h-[640px] text-base text-slate-800 border-none outline-none focus:ring-0 px-0 py-2 leading-relaxed font-sans bg-transparent prose prose-slate max-w-none focus:outline-none"
                  style={{
                    minHeight: '640px',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    overflowWrap: 'anywhere',
                    maxWidth: '100%',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Bottom Tags Bar matching Screenshot 1 */}
              {tags.length > 0 && (
                <div
                  data-testid="editor-bottom-tags-bar"
                  className="px-6 sm:px-8 py-3.5 border-t border-slate-100 flex items-center flex-wrap gap-2.5 bg-slate-50/60 rounded-b-2xl"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 select-none mr-0.5">
                    TAGS:
                  </span>
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors uppercase tracking-wide select-none"
                    >
                      #{t.replace(/^#/, '')}
                    </span>
                  ))}
                </div>
              )}

            </div>
          </div>

          {/* Right Column: Second Box (Article Settings Sidebar) - NARROWER WIDTH & INCREASED HEIGHT */}
          {!sidebarCollapsed && (
            <aside
              id="article-settings-sidebar"
              className="w-full lg:w-[320px] xl:w-[335px] shrink-0 relative bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col gap-4 sticky top-20 transition-all duration-300 text-slate-800 min-h-[920px] lg:min-h-[960px] self-start animate-in fade-in zoom-in-95 duration-200"
            >
              {/* Sidebar Header: ⚙️ ARTICLE SETTINGS */}
              <div className="flex items-center gap-2 text-slate-900 border-b border-slate-100 pb-2.5">
                <Settings className="w-4 h-4 text-slate-600" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Article Settings
                </h2>
              </div>

              {/* DETAILS / SEO Tabs */}
              <div className="flex items-center p-1 bg-slate-100 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setActiveSidebarTab('details')}
                  className={`flex-1 py-1.5 text-center rounded-lg transition-all cursor-pointer uppercase tracking-wider ${
                    activeSidebarTab === 'details'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSidebarTab('seo')}
                  className={`flex-1 py-1.5 text-center rounded-lg transition-all cursor-pointer uppercase tracking-wider ${
                    activeSidebarTab === 'seo'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  SEO
                </button>
              </div>

              {/* DETAILS TAB CONTENT */}
              {activeSidebarTab === 'details' && (
                <div className="flex flex-col gap-4">
                  
                  {/* 1. SELECT CATEGORY (MAIN) */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Select Category (Main)
                    </label>
                    <div className="relative">
                      <select
                        value={mainCategory}
                        onChange={(e) => {
                          const newCat = e.target.value;
                          setMainCategory(newCat);
                          // Selected main category must not appear as a selectable subcategory option in Select Subcategories (Optional)
                          setSelectedSubCategories((prev) =>
                            prev.filter((s) => s.trim().toLowerCase() !== newCat.trim().toLowerCase())
                          );
                        }}
                        className="w-full appearance-none px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-hidden focus:border-[#1642D0] cursor-pointer"
                      >
                        <option value="">Select Main Category</option>
                        {MAIN_CATEGORIES_20.map((cat) => (
                          <React.Fragment key={cat.id}>
                            {/* Main Category */}
                            <option value={cat.name} className="text-xs font-medium text-slate-900 bg-white">
                              {cat.name}
                            </option>
                            {/* Subcategories directly underneath: plain text without arrow icons, aligned consistently */}
                            {cat.subcategories.map((sub) => (
                              <option
                                key={`${cat.id}-${sub.name}`}
                                value={sub.name}
                                className="text-xs font-medium text-slate-900 bg-white"
                              >
                                {sub.name}
                              </option>
                            ))}
                          </React.Fragment>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-3 pointer-events-none" />
                    </div>
                  </div>

                  {/* 2. SELECT SUB-CATEGORIES (OPTIONAL) - Permanently Visible Scrollable Panel Matching Reference Image */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        Select Sub-Categories (Optional, Max 5)
                      </label>
                      {selectedSubCategories.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-[#1642D0]">
                          {selectedSubCategories.length}/5
                        </span>
                      )}
                    </div>

                    {/* Bordered Vertically Scrollable Panel with Square Checkboxes: Continuous Unified Sequence */}
                    <div className="border border-slate-300 rounded-xl bg-white p-3 max-h-56 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-400">
                      <div className="grid grid-cols-2 gap-x-2.5 gap-y-2">
                        {MAIN_CATEGORIES_20.map((cat) => {
                          const isCatSelectedInMain = cat.name.trim().toLowerCase() === mainCategory.trim().toLowerCase();

                          return (
                            <React.Fragment key={cat.id}>
                              {/* Main Category */}
                              {!isCatSelectedInMain ? (
                                <label
                                  className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer select-none hover:text-[#1642D0] min-w-0"
                                  title={cat.name}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedSubCategories.includes(cat.name)}
                                    onChange={() => handleToggleSubCategory(cat.name)}
                                    className="w-4 h-4 rounded border-slate-300 text-[#1642D0] focus:ring-[#1642D0]/30 cursor-pointer shrink-0"
                                  />
                                  <span className="truncate text-xs font-medium text-slate-800">
                                    {cat.name}
                                  </span>
                                </label>
                              ) : (
                                <label
                                  className="flex items-center gap-2 text-xs font-medium text-slate-400 cursor-not-allowed select-none min-w-0"
                                  title={`${cat.name} (Selected as Main Category)`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled
                                    checked={false}
                                    className="w-4 h-4 rounded border-slate-300 text-slate-300 cursor-not-allowed shrink-0"
                                  />
                                  <span className="truncate text-xs font-medium text-slate-400">
                                    {cat.name}
                                  </span>
                                </label>
                              )}

                              {/* Subcategories directly following in the same continuous grid */}
                              {cat.subcategories.map((sub) => {
                                const isSubSelectedInMain = sub.name.trim().toLowerCase() === mainCategory.trim().toLowerCase();
                                const isChecked = selectedSubCategories.includes(sub.name);

                                if (isSubSelectedInMain) {
                                  return (
                                    <label
                                      key={`${cat.id}-${sub.name}`}
                                      className="flex items-center gap-2 text-xs font-medium text-slate-400 cursor-not-allowed select-none min-w-0"
                                      title={`${sub.name} (Selected as Main Category)`}
                                    >
                                      <input
                                        type="checkbox"
                                        disabled
                                        checked={false}
                                        className="w-4 h-4 rounded border-slate-300 text-slate-300 cursor-not-allowed shrink-0"
                                      />
                                      <span className="truncate text-xs font-medium text-slate-400">
                                        {sub.name}
                                      </span>
                                    </label>
                                  );
                                }

                                return (
                                  <label
                                    key={`${cat.id}-${sub.name}`}
                                    className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer select-none hover:text-[#1642D0] min-w-0"
                                    title={sub.name}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => handleToggleSubCategory(sub.name)}
                                      className="w-4 h-4 rounded border-slate-300 text-[#1642D0] focus:ring-[#1642D0]/30 cursor-pointer shrink-0"
                                    />
                                    <span className="truncate text-xs font-medium text-slate-800">
                                      {sub.name}
                                    </span>
                                  </label>
                                );
                              })}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>

                    {/* Counter matching Reference Image */}
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Selected: {selectedSubCategories.length} / 5
                    </div>
                  </div>

                  {/* 3. TAGS */}
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      TAGS
                    </label>

                    {/* Bordered Tags Container Box with dark navy pills & inline input */}
                    <div
                      onClick={() => tagInputRef.current?.focus()}
                      className="w-full min-h-[50px] p-2 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center gap-1.5 focus-within:border-[#1642D0] focus-within:ring-2 focus-within:ring-[#1642D0]/10 transition-all cursor-text"
                    >
                      {tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0F172A] text-white rounded-md text-xs font-bold uppercase tracking-wide group select-none shadow-xs"
                        >
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditTag(t);
                            }}
                            className="cursor-pointer hover:underline"
                            title="Click to edit tag"
                          >
                            #{t.replace(/^#/, '')}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveTag(t);
                            }}
                            className="text-slate-300 hover:text-white hover:bg-slate-700 rounded-full p-0.5 transition-colors cursor-pointer"
                            title="Remove tag"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      <input
                        ref={tagInputRef}
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={handleTagKeyDown}
                        onBlur={handleTagBlur}
                        placeholder="Add more tags..."
                        className="flex-1 min-w-[120px] bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none py-1 px-1 border-none"
                      />
                    </div>

                    {/* Helper Text matching Screenshot 1 */}
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Press Enter or Comma to Add • Click Tag to Remove • {tags.length} Tag{tags.length === 1 ? '' : 's'}
                    </div>
                  </div>

                  {/* 4. READ DURATION */}
                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      READ DURATION
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={readDuration}
                        onChange={(e) => setReadDuration(e.target.value)}
                        placeholder="5 min read"
                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1642D0]"
                      />
                    </div>
                  </div>

                  {/* ADMIN-ONLY PUBLISHING CONTROLS: HOMEPAGE PLACEMENT, NEWSLETTER BANNER, TARGETED EMAIL DISTRIBUTION */}
                  {mounted && user?.role === 'admin' && (
                    <>
                      {/* 5. HOMEPAGE PLACEMENT */}
                      <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                          HOMEPAGE PLACEMENT
                        </label>
                        <select
                          value={homepagePlacement}
                          onChange={(e) => setHomepagePlacement(e.target.value)}
                          className="w-full px-3 py-2.5 bg-amber-50/20 border border-amber-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          <option value="none">None (category &amp; search only)</option>
                          <option value="latest_news">Latest News</option>
                          <option value="hero_section">Hero Section</option>
                          <option value="hero_section_2">Hero Section 2</option>
                          <option value="trending_news">Trending News</option>
                        </select>
                        <p className="text-[11px] text-slate-400 leading-relaxed m-0">
                          Select where this story will be curated on the homepage layout. Any list slots will automatically push the newest article to rank #1 and shift older items down.
                        </p>
                      </div>

                      {/* 6. NEWSLETTER BANNER */}
                      <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                          NEWSLETTER BANNER
                        </label>
                        <select
                          value={newsletterBanner}
                          onChange={(e) => setNewsletterBanner(e.target.value)}
                          className="w-full px-3 py-2.5 bg-amber-50/20 border border-amber-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          <option value="auto">Auto — Middle of article (default)</option>
                          <option value="hero">Top of article (Hero)</option>
                          <option value="footer">End of article (Footer CTA)</option>
                          <option value="disabled">Disabled for this story</option>
                        </select>
                        <p className="text-[11px] text-slate-400 leading-relaxed m-0">
                          Where the &quot;UST Fast Start&quot; signup banner appears inside this article.
                        </p>
                      </div>

                      {/* 7. TARGETED EMAIL DISTRIBUTION */}
                      <div className="border border-blue-200 rounded-2xl bg-blue-50/40 p-3.5 flex flex-col gap-2">
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-blue-600" />
                          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                            TARGETED EMAIL DISTRIBUTION
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed m-0">
                          Add specific VIP, partner, or client emails to receive this story upon publication.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowEmailDistModal(true)}
                          className="w-full mt-1 py-1.5 px-3 bg-white hover:bg-slate-50 border border-blue-200 rounded-xl text-xs font-semibold text-blue-700 transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5 text-blue-600" />
                          <span>
                            {distEmails.length > 0
                              ? `Mail Box (${distEmails.length} Recipient${distEmails.length === 1 ? '' : 's'})`
                              : 'Mail Box (Add Recipients)'}
                          </span>
                        </button>
                      </div>
                    </>
                  )}

                </div>
              )}

              {/* SEO TAB CONTENT */}
              {activeSidebarTab === 'seo' && (
                <div className="flex flex-col gap-5">
                  
                  {/* AUTO-GENERATE SEO Button */}
                  <button
                    type="button"
                    onClick={handleAutoGenerateSEO}
                    disabled={isGeneratingSeo}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{isGeneratingSeo ? 'Generating SEO...' : 'Auto-Generate SEO'}</span>
                  </button>

                  <p className="text-[11px] text-slate-500 leading-normal -mt-2">
                    Keyword &amp; meta description fill in automatically from your title and content. Edit any field to override.
                  </p>

                  {/* 1. CARD SUMMARY (SEO LEAD) */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Card Summary (SEO Lead)
                    </label>
                    <textarea
                      rows={3}
                      value={cardSummary}
                      onChange={(e) => {
                        setCardSummary(e.target.value);
                        setIsCardSummaryEdited(true);
                      }}
                      placeholder="Concise 1-2 sentence preview details."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#1642D0] resize-y"
                    />
                  </div>

                  {/* 2. FOCUS KEYWORD */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Focus Keyword
                    </label>
                    <input
                      type="text"
                      value={focusKeyword}
                      onChange={(e) => {
                        setFocusKeyword(e.target.value);
                        setIsFocusKeywordEdited(true);
                      }}
                      placeholder="e.g. Search Results"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#1642D0]"
                    />

                    {/* Status Indicators matching Reference Screenshot 2 */}
                    <div className="flex flex-col gap-1.5 mt-1">
                      {/* 1. Title includes focus keyword */}
                      <div className="flex items-start gap-1.5 text-[11px] leading-tight">
                        {focusKeyword.trim() && isTitleKeywordMatch ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="text-emerald-600 font-medium">The title includes the focus keyword.</span>
                          </>
                        ) : (
                          <>
                            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span className="text-slate-500 font-medium">The title does not include the focus keyword.</span>
                          </>
                        )}
                      </div>

                      {/* 2. Meta description includes focus keyword */}
                      <div className="flex items-start gap-1.5 text-[11px] leading-tight">
                        {focusKeyword.trim() && isMetaDescKeywordMatch ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="text-emerald-600 font-medium">The meta description includes the focus keyword.</span>
                          </>
                        ) : (
                          <>
                            <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span className="text-slate-500 font-medium">The meta description does not include the focus keyword.</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3. META DESCRIPTION (with 0/160 character counter) */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Meta Description
                      </label>
                      <span
                        className={`text-[10px] font-bold tracking-wider ${
                          metaDescription.length > 160 ? 'text-red-500' : 'text-slate-400'
                        }`}
                      >
                        {metaDescription.length}/160
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={metaDescription}
                      onChange={(e) => {
                        setMetaDescription(e.target.value);
                        setIsMetaDescriptionEdited(true);
                      }}
                      placeholder="Concise 1-2 sentence preview details."
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#1642D0] resize-y"
                    />
                  </div>

                  {/* 4. PREVIEW IN SEARCH RESULTS (Google Snippet Card matching Reference Image 3) */}
                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <Search className="w-3.5 h-3.5 text-slate-400" />
                      <span>Preview in Search Results</span>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-[#0B132B] text-white text-[8px] font-bold flex items-center justify-center shrink-0">
                          UST
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold text-slate-900 leading-none">
                            United States Today
                          </span>
                          <span className="text-[10px] text-slate-400 truncate leading-none mt-1">
                            unitedstatestoday.com &gt; article &gt; y...
                          </span>
                        </div>
                      </div>

                      <div className="text-sm font-semibold text-[#1a0dab] hover:underline cursor-pointer leading-tight truncate">
                        {metaTitle || (title.trim() ? `${title.trim()} |...` : 'Your Article Title |...')}
                      </div>

                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {metaDescription ||
                          cardSummary ||
                          'Add a meta description to control the snippet shown in search results.'}
                      </p>
                    </div>

                    <p className="text-[11px] text-slate-400 leading-relaxed font-normal">
                      This is how the article can appear on google. Meta description drives the snippet under the link.
                    </p>
                  </div>

                </div>
              )}

            </aside>
          )}

        </div>
      </main>

      {/* 3. INSERT / EDIT ARTICLE IMAGE POPUP MODAL - Compact Reference Format */}
      {showImageModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-5 shadow-2xl border border-slate-200 flex flex-col gap-2.5 my-3 max-h-[92vh] overflow-y-auto scrollbar-thin text-slate-800">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#EA580C]" />
                <h3 className="text-base font-serif font-bold text-slate-900">
                  {selectedImageFigure || editingImageFigureRef.current ? 'Edit Article Image' : 'Insert Article Image'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  editingImageFigureRef.current = null;
                  editingImageIdRef.current = null;
                  setShowImageModal(false);
                }}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active Image Selected Card matching Reference Image 2 */}
            {modalImageUrl && (
              <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-2.5 flex items-center gap-3">
                <img
                  src={modalImageUrl}
                  alt="Selected preview"
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-xs text-slate-800 truncate block">
                    {uploadedFileName || modalImageUrl.split('/').pop()?.split('?')[0] || 'Image.jpg'}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1 mt-0.5">
                    <span>✓</span> Active Image Selected
                  </span>
                </div>
              </div>
            )}

            {/* PASTE IMAGE URL */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                PASTE IMAGE URL
              </label>
              <input
                type="text"
                value={modalImageUrl}
                onChange={(e) => setModalImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/photo-..."
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#EA580C]"
              />
            </div>

            {/* Divider: OR UPLOAD FILE */}
            <div className="relative flex items-center justify-center my-0.5">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-2.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-400 absolute">
                OR UPLOAD FILE
              </span>
            </div>

            {/* CHOOSE COMPUTER FILE */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                CHOOSE COMPUTER FILE
              </label>
              <input
                type="file"
                ref={modalFileInputRef}
                onChange={handleModalFileUpload}
                accept="image/*"
                className="hidden"
              />
              <div
                onClick={() => !isUploadingImage && modalFileInputRef.current?.click()}
                className={`w-full py-1.5 px-3 border border-dashed border-slate-300 rounded-lg bg-slate-50/50 hover:bg-slate-50 hover:border-[#EA580C] flex items-center justify-between text-xs text-slate-600 transition-colors ${
                  isUploadingImage ? 'opacity-75 cursor-wait' : 'cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="font-semibold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs shrink-0 text-xs">
                    {isUploadingImage ? 'Uploading...' : 'Choose file'}
                  </span>
                  <span className="text-slate-500 truncate text-xs">
                    {isUploadingImage ? 'Uploading image...' : uploadedFileName || 'No file chosen'}
                  </span>
                </div>
                {isUploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#EA580C] shrink-0" />
                ) : (
                  <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </div>
            </div>

            {/* IMAGE SEO KEYWORDS HIGHLIGHTED CARD */}
            <div className="bg-[#FFFDF7] border border-[#FED7AA] rounded-lg p-2.5 flex flex-col gap-1.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                  <span>Image SEO Keywords (Max 4 Keywords)</span>
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-100 text-[#EA580C]">
                  {imageKeywords.length} / 4 KEYWORDS
                </span>
              </div>

              <input
                type="text"
                value={imageKeywordInput}
                onChange={(e) => setImageKeywordInput(e.target.value)}
                onKeyDown={handleImageKeywordKeyDown}
                placeholder="e.g. Donald Trump, White House, Election 2026"
                className="w-full px-2.5 py-1.5 bg-white border border-amber-200 rounded-md text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#EA580C]"
              />

              {imageKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {imageKeywords.map((kw) => (
                    <span
                      key={kw}
                      onClick={() => handleRemoveImageKeyword(kw)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-100 text-[#EA580C] rounded-md text-xs font-medium cursor-pointer hover:bg-orange-200 transition-colors"
                      title="Click to remove keyword"
                    >
                      <span>#{kw}</span>
                      <X className="w-3 h-3" />
                    </span>
                  ))}
                </div>
              )}

              <div className="text-[10px] text-amber-800/80 font-medium flex items-center gap-1.5">
                <span>💡</span>
                <span>Type keyword and press Enter or comma (,) to add. Maximum 4 keywords per image.</span>
              </div>
            </div>

            {/* Standalone Image Caption (Visible under picture to readers) */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Image Caption (Visible under picture to readers)
              </label>
              <input
                type="text"
                value={imageCaption}
                onChange={(e) => setImageCaption(e.target.value)}
                placeholder="Brief description (e.g. President speaking with reporters outside Capitol)"
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#EA580C]"
              />
            </div>

            {/* Standalone Image Credit / Source (Optional) */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Image Credit / Source (Optional)
              </label>
              <input
                type="text"
                value={imageCredit}
                onChange={(e) => setImageCredit(e.target.value)}
                placeholder="e.g. Reuters, AP Photo, Getty Images"
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#EA580C]"
              />
            </div>

            {/* MODAL FOOTER BUTTONS: CANCEL and + INSERT IMAGE */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-3">
              <button
                type="button"
                onClick={() => {
                  editingImageFigureRef.current = null;
                  editingImageIdRef.current = null;
                  setShowImageModal(false);
                }}
                className="px-5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                CANCEL
              </button>

              <button
                type="button"
                data-testid="modal-submit-image-btn"
                disabled={isUploadingImage || isInsertingImage}
                onClick={handleInsertImageIntoEditor}
                className="px-5 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-70"
              >
                {isUploadingImage || isInsertingImage ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Loading...</span>
                  </>
                ) : (
                  <>
                    <span>+</span>
                    <span>{selectedImageFigure || editingImageFigureRef.current ? 'UPDATE IMAGE' : 'INSERT IMAGE'}</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* 4. FULL ARTICLE PREVIEW (Mirroring live Article Page layout) */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-white overflow-y-auto text-slate-900 animate-in fade-in duration-150">
          
          {/* Top Sticky Preview Banner matching Reference Image 3 */}
          <div className="sticky top-0 z-50 bg-[#0B132B] text-white px-4 sm:px-6 py-2.5 flex items-center justify-between shadow-md border-b border-slate-800">
            <div className="flex items-center gap-3">
              <span className="bg-[#EA580C] text-slate-950 text-[10px] sm:text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-sm select-none shadow-xs">
                PREVIEW MODE
              </span>
            </div>

            <button
              type="button"
              onClick={handleClosePreview}
              className="text-white hover:text-slate-300 text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer select-none"
            >
              <X className="w-3.5 h-3.5" />
              <span>EXIT PREVIEW</span>
            </button>
          </div>

          {/* Main Article Container matching src/app/article/[id]/page.tsx (Header removed on Preview Page) */}
          <main className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            
            {/* Top Navigation Breadcrumb matching Reference Image */}
            <div className="mb-4">
              <button
                type="button"
                onClick={handleClosePreview}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 transition-colors font-sans cursor-pointer"
              >
                <span className="text-sm font-semibold select-none">&lt;</span>
                <span>BACK TO HOME</span>
              </button>
              <div className="border-b border-slate-200 mt-2.5" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              
              {/* LEFT/MAIN CONTENT (8 columns on large screens) */}
              <article className="lg:col-span-8 space-y-4">
                
                {/* Category Heading matching reference image */}
                <div className="mb-2">
                  <span className="text-xs sm:text-[13px] font-sans font-bold uppercase tracking-wider text-[#1642D0]">
                    {mainCategory || 'BUILDING A BUSINESS'}
                    {selectedSubCategories.length > 0 && (
                      <span className="text-slate-400 font-normal"> &bull; {selectedSubCategories.join(', ')}</span>
                    )}
                  </span>
                </div>

                {/* Main Headline (H1): Bold, Colored Serif Text */}
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] xl:text-[46px] font-serif font-bold text-[#1642D0] leading-[1.14] tracking-tight my-0">
                  {title.trim() || 'Untitled Article Headline'}
                </h1>

                {/* Subtitle / Excerpt: Bold, Colored Serif Text */}
                {(subtitle.trim() || cardSummary.trim()) && (
                  <p className="text-[#0f2b82] text-base sm:text-lg lg:text-[18.5px] font-serif font-bold leading-relaxed my-0 pt-1">
                    {subtitle.trim() || cardSummary.trim()}
                  </p>
                )}

                {/* Horizontal Line ABOVE Byline matching Article Page */}
                <div className="border-t border-slate-200 mt-4 mb-3" />

                {/* Author Byline with LinkedIn and Bookmark right next to date */}
                {(() => {
                  const resolvedBylineAuthor = resolveArticleAuthor({
                    authorName: user?.writerName || user?.name || authorName.trim(),
                    authorAvatar: user?.avatar,
                    authorBio: user?.bio,
                    authorLinkedinUrl: (user?.role === 'writer' || (user?.name || '').toLowerCase().includes('samra'))
                      ? 'https://www.linkedin.com/in/fathima-samra-8823b634a'
                      : user?.linkedinUrl,
                  });
                  return (
                    <div className="flex items-center gap-2.5 text-xs sm:text-[13px] font-sans font-bold uppercase tracking-wider text-slate-800 py-0.5">
                      <span className="text-slate-600 font-bold">BY</span>
                      <span className="text-[#1642D0] font-bold">
                        {resolvedBylineAuthor.name.toUpperCase()}
                      </span>
                      <a
                        href={resolvedBylineAuthor.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center w-3.5 h-3.5 bg-[#0A66C2] rounded-[2px] text-white text-[9px] font-bold leading-none hover:opacity-90 transition-opacity"
                        aria-label="Author LinkedIn Profile"
                      >
                        in
                      </a>
                      <span className="text-slate-300 font-normal">|</span>
                      <span className="text-slate-500 font-normal">
                        {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewBookmarked(!previewBookmarked)}
                        className="text-slate-700 hover:text-[#1642D0] transition-colors cursor-pointer p-0.5 ml-1 flex items-center"
                        title={previewBookmarked ? 'Saved to bookmarks' : 'Bookmark article'}
                        aria-label="Bookmark article"
                      >
                        <Bookmark className={`w-4 h-4 ${previewBookmarked ? 'fill-[#1642D0] text-[#1642D0]' : 'text-slate-700'}`} />
                      </button>
                    </div>
                  );
                })()}

                {/* Action Bar (Listen to this post, SHARE button, COMMENT) */}
                <div className="pt-3 pb-1 mb-6">
                  <div className="flex items-center justify-between">
                    {/* Left: Listen to this post & SHARE button */}
                    <div className="flex items-center gap-4">
                      {/* Listen to this post Pill Button */}
                      <div className="inline-flex items-center border border-slate-200 rounded-full bg-white px-3.5 py-1.5 shadow-xs hover:border-slate-300 transition-colors">
                        <button
                          type="button"
                          onClick={handleTogglePreviewAudio}
                          className="flex items-center gap-2.5 group cursor-pointer text-left focus:outline-hidden"
                          aria-label={previewAudioPlaying ? 'Pause audio' : 'Listen to this post'}
                        >
                          <div className="w-5.5 h-5.5 rounded-full bg-[#10182b] group-hover:bg-[#1642D0] transition-colors flex items-center justify-center shrink-0">
                            {previewAudioPlaying ? (
                              <Pause className="w-2.5 h-2.5 fill-white text-white" />
                            ) : (
                              <Play className="w-2.5 h-2.5 fill-white text-white ml-0.5" />
                            )}
                          </div>
                          <span className="font-sans font-semibold text-xs sm:text-[13px] text-[#10182b] group-hover:text-[#1642D0] transition-colors">
                            {previewAudioPlaying ? 'Pause listening' : 'Listen to this post'}
                          </span>
                        </button>
                      </div>

                      {/* SHARE Button */}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(typeof window !== 'undefined' ? window.location.href : '');
                          showToast('Article link copied to clipboard!', 'success');
                        }}
                        className="flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-slate-700 hover:text-[#1642D0] tracking-wider font-sans uppercase transition-colors cursor-pointer py-1.5 px-2.5 rounded-md hover:bg-slate-100"
                        aria-label="Share article"
                      >
                        <span>SHARE</span>
                        <Copy className="w-3.5 h-3.5 text-slate-700 hover:text-[#1642D0]" />
                      </button>
                    </div>

                    {/* Right: COMMENT */}
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById('preview-comments-section');
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#1642D0] tracking-wider font-sans uppercase transition-colors cursor-pointer"
                      aria-label="Comment"
                    >
                      <svg className="w-3.5 h-3.5 fill-slate-600 hover:fill-[#1642D0] shrink-0" viewBox="0 0 24 24">
                        <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
                      </svg>
                      <span>COMMENT</span>
                    </button>
                  </div>

                  {/* Active Audio Player Bar */}
                  {previewAudioPlaying && (
                    <div className="w-full bg-[#f0f4f9] border border-[#dbe4ef] rounded-lg p-3 sm:p-3.5 mt-3 flex items-center justify-between gap-3 animate-in fade-in duration-200">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={handleTogglePreviewAudio}
                          className="w-8 h-8 rounded-full bg-[#1642D0] hover:bg-blue-800 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                          <Pause className="w-3.5 h-3.5 fill-white" />
                        </button>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#1642D0] uppercase tracking-wider font-sans">
                              Playing Article Audio
                            </span>
                            <span className="flex items-center gap-0.5 h-3">
                              <span className="w-0.5 h-2.5 bg-[#1642D0] animate-bounce" />
                              <span className="w-0.5 h-1.5 bg-[#1642D0] animate-pulse" />
                              <span className="w-0.5 h-3 bg-[#1642D0] animate-bounce delay-75" />
                            </span>
                          </div>
                          <span className="text-xs text-slate-500 font-sans mt-0.5">
                            Reading aloud headline & excerpt
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                            window.speechSynthesis.cancel();
                          }
                          setPreviewAudioPlaying(false);
                        }}
                        className="text-xs font-semibold font-sans px-2.5 py-1 rounded bg-white border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
                      >
                        Stop
                      </button>
                    </div>
                  )}
                </div>

                {/* Main Featured Article Image: Only display at the top if the article body does not already contain an image */}
                {Boolean(!editorRef.current?.querySelector('img') && !(htmlContent && /<img[^>]+src=/i.test(htmlContent)) && featuredImageUrl && !featuredImageUrl.includes('placeholder')) && (
                  <>
                    <div className="w-full my-4 overflow-hidden border border-slate-200">
                      <img
                        src={featuredImageUrl}
                        alt={title || 'Featured Article Image'}
                        className="w-full h-auto max-h-[580px] object-cover"
                      />
                    </div>

                    {/* Image caption and credit directly below image */}
                    {(imageCaption || imageCredit) && (
                      <div className="flex items-center justify-between text-xs text-slate-500 font-sans pt-1 pb-2">
                        <span className="italic">
                          {imageCaption}
                        </span>
                        <span className="text-slate-400 font-sans text-[11px]">
                          {imageCredit ? (imageCredit.startsWith('(') ? imageCredit : `PHOTO: ${imageCredit}`) : ''}
                        </span>
                      </div>
                    )}
                  </>
                )}

                {/* Rendered HTML Content with exact editor formatting */}
                <div
                  className="article-editor-content prose prose-slate max-w-none text-slate-800 text-base leading-relaxed break-words font-serif pt-4 space-y-4"
                  dangerouslySetInnerHTML={{
                    __html:
                      editorRef.current?.innerHTML ||
                      htmlContent ||
                      '<p class="text-slate-400 italic">No article body written yet.</p>',
                  }}
                />

                {/* Article Tags matching Article Page */}
                {tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-6 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 select-none mr-1">
                      Tags:
                    </span>
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors uppercase tracking-wide select-none"
                      >
                        #{t.replace(/^#/, '')}
                      </span>
                    ))}
                  </div>
                )}

                {/* Divider line before Author Bio */}
                <div className="border-b border-slate-200 mt-8 mb-8" />

                {/* Author Bio Card */}
                {(() => {
                  const resolvedBioAuthor = resolveArticleAuthor({
                    authorName: user?.writerName || user?.name || authorName.trim(),
                    authorAvatar: user?.avatar,
                    authorBio: user?.bio,
                    authorLinkedinUrl: (user?.role === 'writer' || (user?.name || '').toLowerCase().includes('samra'))
                      ? 'https://www.linkedin.com/in/fathima-samra-8823b634a'
                      : user?.linkedinUrl,
                  });
                  return (
                    <div className="flex items-start gap-4 sm:gap-5 pb-6 mb-6">
                      <div className="w-14 h-14 rounded-full overflow-hidden shrink-0 border border-slate-200 shadow-2xs">
                        <img
                          src={resolvedBioAuthor.avatar}
                          alt={resolvedBioAuthor.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-serif font-bold text-base sm:text-lg text-[#020618] my-0 leading-tight">
                            {resolvedBioAuthor.name}
                          </h4>
                          <a
                            href={resolvedBioAuthor.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center w-3.5 h-3.5 bg-[#0A66C2] rounded-[2px] text-white text-[9px] font-bold ml-0.5 leading-none hover:opacity-90 transition-opacity"
                            aria-label="Author LinkedIn Profile"
                          >
                            in
                          </a>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-sans font-semibold text-[#15803d] mt-1">
                          <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                          </svg>
                          <span>{resolvedBioAuthor.title}</span>
                        </div>
                        <p className="text-xs sm:text-[13.5px] font-serif text-slate-600 leading-relaxed my-0 pt-1.5">
                          {resolvedBioAuthor.bio}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Horizontal In-Article Advertisement */}
                <div className="my-8 max-w-[760px] mx-auto w-full">
                  <p className="text-[10px] sm:text-[11px] font-sans font-medium uppercase tracking-[0.2em] text-slate-400 text-center mb-2 my-0 select-none">
                    ADVERTISEMENT
                  </p>
                  <AdDimensionBox
                    fallbackSize="760 × 144 Banner"
                    className="w-full h-32 sm:h-36 bg-[#edf2f7] border border-slate-300 flex flex-col items-center justify-center p-5 text-center shadow-2xs rounded-none"
                  />
                </div>

                {/* Join the Conversation Section */}
                <section id="preview-comments-section" className="pt-4 mb-10 scroll-mt-24">
                  <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#020618] my-0">
                    Join the Conversation
                  </h3>
                  <div className="border-b border-slate-200 mt-4 mb-4" />
                  <p className="text-xs sm:text-sm font-serif text-slate-600 mt-2 mb-1">
                    Leave a comment. Be kind. Critique ideas, not people.
                  </p>
                  <p className="text-xs sm:text-sm font-serif text-slate-600 m-0">
                    Read our{' '}
                    <a href="#" className="text-[#1642D0] underline underline-offset-2 hover:text-[#0d2d8d]">
                      community guidelines
                    </a>
                  </p>

                  <div className="mt-5">
                    <textarea
                      rows={4}
                      placeholder="What do you think?"
                      className="w-full bg-[#f9fafb] border border-slate-200 rounded-md p-3 text-sm font-sans placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-[#1642D0] focus:border-[#1642D0] resize-y transition-all"
                    />
                    <div className="flex items-center justify-between mt-3">
                      <div className="text-xs text-slate-500 font-sans">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          Posting as {user?.name || user?.writerName || authorName.trim() || 'Author'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => showToast('Comment submitted!', 'success')}
                        className="bg-[#1642D0] hover:bg-[#0d2d8d] text-white font-sans text-xs sm:text-[13px] font-bold px-6 py-2.5 rounded-md transition-colors cursor-pointer shadow-xs hover:shadow-sm"
                      >
                        Post Comment
                      </button>
                    </div>
                  </div>
                </section>

              </article>

              {/* RIGHT SIDEBAR (Matching Live Article Page) */}
              <aside className="lg:col-span-4 space-y-6 sticky top-24">
                {/* 1. Top Right Sidebar Advertisement */}
                <div className="w-full max-w-[340px] mx-auto">
                  <p className="text-[10px] sm:text-[11px] font-sans font-medium uppercase tracking-[0.2em] text-slate-400 text-center mb-2 my-0 select-none">
                    ADVERTISEMENT
                  </p>
                  <AdDimensionBox
                    fallbackSize="340 × 192 Banner"
                    className="w-full h-44 sm:h-48 bg-[#edf2f7] border border-slate-300 flex flex-col items-center justify-center p-5 text-center shadow-2xs rounded-none"
                  />
                </div>

                {/* Horizontal Line before Latest Article */}
                <div className="border-t border-slate-200 pt-5 mt-6">
                  <div className="mb-5">
                    <h3 className="text-2xl sm:text-[26px] font-serif font-bold text-[#020618] my-0 tracking-tight">
                      Latest Article
                    </h3>
                  </div>

                  {/* 6 Latest Articles */}
                  <div className="space-y-6 sm:space-y-7">
                    {PREVIEW_SIDEBAR_ARTICLES.map((art) => (
                      <article key={art.id} className="relative group cursor-pointer">
                        <h4 className="text-[16px] sm:text-[17px] font-serif font-bold text-[#020618] leading-[1.3] my-0">
                          <span className="text-[#020618] group-hover:text-[#1642D0] group-hover:underline transition-colors">
                            {art.title}
                          </span>
                        </h4>
                        <div className="flex items-center justify-between gap-3 text-xs sm:text-[12px] font-sans mt-2.5">
                          <span className="font-bold text-[#1642D0] tracking-wide truncate">
                            {art.category}
                          </span>
                          <span className="text-slate-500 font-medium text-[11px] sm:text-[11.5px] whitespace-nowrap shrink-0">
                            {art.time}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </aside>

            </div>

            {/* RELATED CONTENT GRID SECTION */}
            <section className="mt-14 pt-8 border-t border-slate-200">
              <div className="mb-8">
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#020618] my-0">
                  Related Content
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                {PREVIEW_RELATED_CONTENT.map((item) => (
                  <article key={item.id} className="relative group flex flex-col cursor-pointer">
                    <div className="block overflow-hidden rounded-xl border border-slate-200/60 shadow-2xs aspect-[16/9.5] bg-slate-100">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                      />
                    </div>

                    <div className="pt-3.5 flex flex-col flex-1">
                      <span className="text-xs font-sans font-bold uppercase tracking-wider text-[#1642D0] mb-2 block w-fit">
                        {item.category}
                      </span>

                      <h3 className="text-[17.5px] sm:text-[18.5px] font-serif font-bold text-[#020618] leading-[1.3] group-hover:text-[#1642D0] group-hover:underline transition-colors mb-2.5">
                        {item.title}
                      </h3>

                      <div className="mt-auto text-xs font-sans uppercase tracking-wider text-slate-500 font-medium">
                        <span className="text-slate-400 font-semibold">BY </span>
                        <span className="text-[#1642D0] font-bold">
                          {item.author}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

          </main>

        </div>
      )}

      {/* LINK INSERTION & EDITING MODAL MATCHING REFERENCE IMAGE 2 */}
      {showLinkModal && (
        <div 
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-start justify-center pt-16 p-4 animate-in fade-in duration-150"
          onClick={() => setShowLinkModal(false)}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[460px] p-6 text-slate-800 animate-in zoom-in-95 duration-150"
          >
            <div className="text-sm font-semibold text-slate-800 mb-2 select-none">
              {typeof window !== 'undefined' ? `${window.location.host} says` : 'unitedstatestoday.com says'}
            </div>
            
            <div className="text-xs sm:text-[13px] text-slate-700 mb-3 font-normal">
              Enter link URL (e.g. https://google.com):
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleApplyLink();
              }}
            >
              <input
                type="text"
                autoFocus
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setShowLinkModal(false);
                  }
                }}
                placeholder="https://..."
                className="w-full px-3 py-1.5 border-2 border-[#006875] rounded-md text-sm text-slate-900 outline-none shadow-xs focus:ring-1 focus:ring-[#006875]"
              />

              <div className="flex items-center justify-end gap-2.5 mt-5">
                <button
                  type="submit"
                  className="px-6 py-1.5 bg-[#006875] hover:bg-[#00545F] text-white text-xs font-semibold rounded-full shadow-xs transition-colors cursor-pointer"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="px-5 py-1.5 bg-[#9EEFFF] hover:bg-[#85E8FB] text-[#003B46] text-xs font-semibold rounded-full shadow-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global list & link styling for editor and preview */}
      <style jsx global>{`
        .article-editor-canvas ol,
        .prose ol {
          list-style-type: decimal !important;
          margin: 0.75rem 0 !important;
          padding-left: 1.75rem !important;
        }
        .article-editor-canvas ol li,
        .prose ol li {
          list-style-type: decimal !important;
          display: list-item !important;
          margin-bottom: 0.35rem !important;
          padding-left: 0.25rem !important;
        }
        .article-editor-canvas ul,
        .prose ul {
          list-style-type: disc !important;
          margin: 0.75rem 0 !important;
          padding-left: 1.75rem !important;
        }
        .article-editor-canvas ul li,
        .prose ul li {
          list-style-type: disc !important;
          display: list-item !important;
          margin-bottom: 0.35rem !important;
          padding-left: 0.25rem !important;
        }
        .article-editor-canvas a,
        .prose a {
          color: #2563eb !important;
          text-decoration: underline !important;
          cursor: pointer !important;
        }
      `}</style>

      {/* Targeted Email Distribution Modal */}
      {showEmailDistModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-[490px] w-full p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
                  <Mail className="w-4 h-4 text-[#0B4F8A]" />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-slate-900 m-0 leading-snug">
                    Article Mail Box &amp; Targeted Distribution
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 mb-0 leading-relaxed">
                    Add specific emails (VIPs, clients, sponsors) to receive this article upon publication.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEmailDistModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <label className="text-xs font-bold text-slate-800">
                Add Recipient Emails
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newDistEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.includes(',')) {
                      const parts = val.split(',');
                      const trailing = parts.pop() || '';
                      const candidates = parts
                        .map((p) => p.trim())
                        .filter((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p));
                      if (candidates.length > 0) {
                        setDistEmails((prev) => {
                          const existing = new Set(prev.map((x) => x.toLowerCase()));
                          const added = candidates.filter((c) => !existing.has(c.toLowerCase()));
                          return [...prev, ...added];
                        });
                      }
                      setNewDistEmail(trailing.trimStart());
                    } else {
                      setNewDistEmail(val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      const candidates = newDistEmail
                        .split(/[\s,;]+/)
                        .map((p) => p.trim())
                        .filter((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p));
                      if (candidates.length > 0) {
                        setDistEmails((prev) => {
                          const existing = new Set(prev.map((x) => x.toLowerCase()));
                          const added = candidates.filter((c) => !existing.has(c.toLowerCase()));
                          return [...prev, ...added];
                        });
                        setNewDistEmail('');
                      } else if (newDistEmail.trim()) {
                        showToast('Please enter a valid email address.', 'error');
                      }
                    }
                  }}
                  placeholder="e.g. client@company.com, editor@partner.com"
                  className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0B4F8A] focus:border-[#0B4F8A]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const candidates = newDistEmail
                      .split(/[\s,;]+/)
                      .map((p) => p.trim())
                      .filter((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p));
                    if (candidates.length > 0) {
                      setDistEmails((prev) => {
                        const existing = new Set(prev.map((x) => x.toLowerCase()));
                        const added = candidates.filter((c) => !existing.has(c.toLowerCase()));
                        return [...prev, ...added];
                      });
                      setNewDistEmail('');
                    } else if (newDistEmail.trim()) {
                      showToast('Please enter a valid email address.', 'error');
                    }
                  }}
                  className="px-4 py-2.5 bg-[#0B4F8A] hover:bg-[#093D6B] text-white text-xs font-bold rounded-xl cursor-pointer whitespace-nowrap transition-colors"
                >
                  + Add
                </button>
              </div>

              <p className="text-[11px] text-slate-400 m-0">
                Press <strong>Enter</strong> or <strong>comma (,)</strong> to add. You can also paste multiple comma-separated emails.
              </p>

              <div className="mt-2">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  CONFIGURED RECIPIENTS ({distEmails.length})
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 min-h-[78px] max-h-36 overflow-y-auto p-3 flex flex-wrap items-center gap-1.5">
                  {distEmails.length === 0 ? (
                    <div className="w-full text-center text-xs text-slate-400 py-2">
                      No custom emails added yet.
                    </div>
                  ) : (
                    distEmails.map((em, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-slate-700 border border-slate-200 shadow-2xs"
                      >
                        <span>{em}</span>
                        <button
                          type="button"
                          onClick={() => setDistEmails(distEmails.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-red-500 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              <label className="mt-2 rounded-xl border border-slate-200 bg-white p-3.5 flex items-start gap-2.5 cursor-pointer hover:bg-slate-50/60 transition-colors">
                <input
                  type="checkbox"
                  checked={broadcastToSubscribers}
                  onChange={(e) => setBroadcastToSubscribers(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 accent-[#0B4F8A] cursor-pointer"
                />
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Broadcast to newsletter subscribers list
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    Send this article notification to all general newsletter subscribers matching this article category.
                  </div>
                </div>
              </label>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowEmailDistModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                disabled={isSavingRecipients}
                onClick={async () => {
                  let finalList = [...distEmails];
                  const trailing = newDistEmail
                    .split(/[\s,;]+/)
                    .map((p) => p.trim())
                    .filter((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p));
                  if (trailing.length > 0) {
                    const existing = new Set(finalList.map((x) => x.toLowerCase()));
                    trailing.forEach((c) => {
                      if (!existing.has(c.toLowerCase())) {
                        finalList.push(c);
                        existing.add(c.toLowerCase());
                      }
                    });
                    setDistEmails(finalList);
                    setNewDistEmail('');
                  }
                  if (editingArticleId) {
                    setIsSavingRecipients(true);
                    try {
                      await fetch('/api/articles', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          id: editingArticleId,
                          dbId: editingArticleId,
                          targetedEmails: finalList,
                          broadcastToSubscribers,
                        }),
                      });
                    } catch {} finally {
                      setIsSavingRecipients(false);
                    }
                  }
                  setShowEmailDistModal(false);
                  showToast(
                    `Saved ${finalList.length} targeted recipient${finalList.length === 1 ? '' : 's'}.`,
                    'success'
                  );
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B4F8A] hover:bg-[#093D6B] text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSavingRecipients ? 'Saving...' : 'Save Recipients'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject to Trash Modal (Small pop-up with optional text field and Submit button) */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-slate-200 text-left relative animate-in zoom-in-95 duration-150">
            <button
              type="button"
              onClick={() => {
                setShowRejectModal(false);
                setRejectReasonInput('');
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-base font-bold text-slate-900 mb-1">
              Reject to Trash
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Add an optional reason before moving this article to Reject.
            </p>

            <div className="space-y-1.5 mb-5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                Reason (Optional)
              </label>
              <textarea
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="Enter rejection reason (optional)..."
                rows={3}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-rose-500 focus:bg-white transition-all resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReasonInput('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmRejectToTrash}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmitting && (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                <span>{isSubmitting ? 'Loading...' : 'Submit'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Settings Modal */}
      <ProfileSettingsModal
        isOpen={showProfileSettingsModal}
        onClose={() => setShowProfileSettingsModal(false)}
      />

    </div>
  );
}

export default function WriterEditorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-[#1642D0] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <WriterEditorMain />
    </Suspense>
  );
}
