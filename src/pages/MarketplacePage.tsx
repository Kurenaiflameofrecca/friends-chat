import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShoppingBag,
  Plus,
  MapPin,
  Search,
  X,
  MessageSquare,
  Edit3,
  Trash2,
  CheckCircle2,
  Sparkles,
  Share2,
  Check,
  Heart,
  SlidersHorizontal,
  Send,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { MarketplaceItem } from '../types';
import { ImageUploadBox } from '../components/ImageUploadBox';
import { Avatar } from '../components/Avatar';
import { getUserSettings } from '../utils/settingsStore';
import { formatRelativeTime } from '../utils/postStyles';

const MARKETPLACE_CATEGORIES = [
  'All',
  'Electronics',
  'Home',
  'Clothing',
  'Vehicles',
  'Hobbies',
  'Gaming',
];

type MarketTab = 'all' | 'saved' | 'my_listings';
type SortOption = 'newest' | 'price_asc' | 'price_desc';

const PRESET_SAMPLE_PHOTOS: Record<string, string[]> = {
  Electronics: [
    'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80',
  ],
  Home: [
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=800&auto=format&fit=crop&q=80',
  ],
  Clothing: [
    'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80',
  ],
  Vehicles: [
    'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1485291571150-772bcfc10da5?w=800&auto=format&fit=crop&q=80',
  ],
  Hobbies: [
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
  ],
  Gaming: [
    'https://images.unsplash.com/photo-1612287232204-629528d22d0c?w=800&auto=format&fit=crop&q=80',
  ],
};

function readSavedIds(userId: string): string[] {
  try {
    const raw = localStorage.getItem(`fc_saved_market_${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function MarketplacePage() {
  const {
    currentUser,
    users,
    startConversation,
    sendMessage,
    setActiveTab,
    setActiveConversationId,
    setSelectedProfileUser,
  } = useAuth();

  const [items, setItems] = useState<MarketplaceItem[]>(() => db.getMarketplace());
  const [savedIds, setSavedIds] = useState<string[]>(() => readSavedIds(currentUser.id));
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTabFilter, setActiveTabFilter] = useState<MarketTab>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [availableOnly, setAvailableOnly] = useState(false);

  // Create Listing Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [location, setLocation] = useState(currentUser.location || 'Philippines');
  const [isUploading, setIsUploading] = useState(false);
  const [formError, setFormError] = useState('');

  // Item Details & delete confirm state
  const [viewingItem, setViewingItem] = useState<MarketplaceItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Editable Message Seller composer state
  const [messagingItem, setMessagingItem] = useState<MarketplaceItem | null>(null);
  const [sellerMessage, setSellerMessage] = useState('');
  const [isSendingSellerMsg, setIsSendingSellerMsg] = useState(false);

  // Edit Listing Modal state
  const [editingItem, setEditingItem] = useState<MarketplaceItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCategory, setEditCategory] = useState('Electronics');
  const [editDescription, setEditDescription] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editIsUploading, setEditIsUploading] = useState(false);
  const [editError, setEditError] = useState('');

  // Copied feedback
  const [copiedItemId, setCopiedItemId] = useState<string | null>(null);

  const userSettings = getUserSettings(currentUser.id);
  const currencySymbol =
    userSettings.currency === 'PHP' ? '₱' : userSettings.currency === 'EUR' ? '€' : '$';

  const refreshItems = useCallback(() => {
    setItems(db.getMarketplace());
  }, []);

  useEffect(() => {
    setSavedIds(readSavedIds(currentUser.id));
  }, [currentUser.id]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_marketplace') {
        refreshItems();
      }
    };
    window.addEventListener('fc-cloud-updated', refreshItems);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('fc-cloud-updated', refreshItems);
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshItems]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmDeleteId) setConfirmDeleteId(null);
      else if (messagingItem && !isSendingSellerMsg) setMessagingItem(null);
      else if (viewingItem) setViewingItem(null);
      else if (editingItem && !editIsUploading) setEditingItem(null);
      else if (showCreateModal && !isUploading) setShowCreateModal(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [
    confirmDeleteId,
    messagingItem,
    isSendingSellerMsg,
    viewingItem,
    editingItem,
    editIsUploading,
    showCreateModal,
    isUploading,
  ]);

  const toggleSaveItem = (itemId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSavedIds((prev) => {
      const next = prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [itemId, ...prev];
      try {
        localStorage.setItem(`fc_saved_market_${currentUser.id}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const myListingsCount = useMemo(
    () => items.filter((i) => i.sellerId === currentUser.id).length,
    [items, currentUser.id]
  );

  const savedCount = useMemo(
    () => items.filter((i) => savedIds.includes(i.id)).length,
    [items, savedIds]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (activeTabFilter === 'my_listings' && item.sellerId !== currentUser.id) return false;
      if (activeTabFilter === 'saved' && !savedIds.includes(item.id)) return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (availableOnly && item.status === 'sold') return false;
      if (q) {
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          item.sellerName.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [items, activeTabFilter, savedIds, selectedCategory, availableOnly, searchQuery, sortBy, currentUser.id]);

  const handleOpenCreateModal = () => {
    setTitle('');
    setPrice('');
    setCategory('Electronics');
    setDescription('');
    setImageUrl('');
    setLocation(currentUser.location || 'Philippines');
    setFormError('');
    setShowCreateModal(true);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('Please enter an item title.');
      return;
    }
    if (!price || Number(price) <= 0) {
      setFormError('Please enter a valid price.');
      return;
    }
    if (!imageUrl) {
      setFormError('Please add a photo or pick a sample photo below.');
      return;
    }

    const newItem: MarketplaceItem = {
      id: `item_${Date.now()}`,
      sellerId: currentUser.id,
      sellerName: currentUser.name,
      sellerAvatar: currentUser.avatar,
      title: title.trim(),
      price: Number(price),
      category,
      description: description.trim(),
      imageUrl,
      location: location.trim() || 'Philippines',
      status: 'available',
      createdAt: new Date().toISOString(),
    };

    db.addMarketplaceItem(newItem);
    refreshItems();
    setShowCreateModal(false);
    setActiveTabFilter('my_listings');
  };

  const handleStartEdit = (item: MarketplaceItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingItem(item);
    setEditTitle(item.title);
    setEditPrice(String(item.price));
    setEditCategory(item.category);
    setEditDescription(item.description);
    setEditImageUrl(item.imageUrl);
    setEditLocation(item.location);
    setEditError('');
    if (viewingItem?.id === item.id) {
      setViewingItem(null);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setEditError('');

    if (!editTitle.trim()) {
      setEditError('Please enter an item title.');
      return;
    }
    if (!editPrice || Number(editPrice) <= 0) {
      setEditError('Please enter a valid price.');
      return;
    }
    if (!editImageUrl) {
      setEditError('Please provide a photo for the product.');
      return;
    }

    const updated: MarketplaceItem = {
      ...editingItem,
      title: editTitle.trim(),
      price: Number(editPrice),
      category: editCategory,
      description: editDescription.trim(),
      imageUrl: editImageUrl,
      location: editLocation.trim() || 'Philippines',
    };

    db.updateMarketplaceItem(updated);
    refreshItems();
    setEditingItem(null);
  };

  const handleToggleSold = (item: MarketplaceItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextStatus = item.status === 'sold' ? 'available' : 'sold';
    const updated: MarketplaceItem = { ...item, status: nextStatus };
    db.updateMarketplaceItem(updated);
    refreshItems();
    if (viewingItem?.id === item.id) {
      setViewingItem(updated);
    }
  };

  const handleConfirmDelete = (itemId: string) => {
    db.deleteMarketplaceItem(itemId);
    refreshItems();
    setConfirmDeleteId(null);
    if (viewingItem?.id === itemId) setViewingItem(null);
    if (editingItem?.id === itemId) setEditingItem(null);
  };

  const handleContactSeller = (item: MarketplaceItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSellerMessage(`Hi! Is this still available: "${item.title}"?`);
    setIsSendingSellerMsg(false);
    setMessagingItem(item);
  };

  const handleSendSellerMessage = (e?: React.FormEvent, itemOverride?: MarketplaceItem) => {
    e?.preventDefault();
    const targetItem = itemOverride || messagingItem;
    const text = sellerMessage.trim();
    if (!targetItem || !text || isSendingSellerMsg) return;

    setIsSendingSellerMsg(true);
    window.setTimeout(() => {
      const convId = startConversation(targetItem.sellerId);
      if (convId) {
        sendMessage(convId, text, undefined, undefined, {
          id: targetItem.id,
          title: targetItem.title,
          price: targetItem.price,
          imageUrl: targetItem.imageUrl,
          location: targetItem.location,
          category: targetItem.category,
        });
        setActiveConversationId(convId);
        setActiveTab('messenger');
      }
      setIsSendingSellerMsg(false);
      setMessagingItem(null);
      setViewingItem(null);
      setSellerMessage('');
    }, 450);
  };

  const handleViewSellerProfile = (sellerId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const seller = users.find((u) => u.id === sellerId);
    if (seller) {
      setSelectedProfileUser(seller);
      setActiveTab('profile');
      setViewingItem(null);
    }
  };

  const handleShareItem = (item: MarketplaceItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}${window.location.pathname}#item-${item.id}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedItemId(item.id);
    window.setTimeout(() => {
      setCopiedItemId((prev) => (prev === item.id ? null : prev));
    }, 2000);
  };

  const activeDeleteItem = confirmDeleteId ? items.find((i) => i.id === confirmDeleteId) : null;

  return (
    <div className="max-w-6xl mx-auto py-5 sm:py-6 px-4 space-y-5 pb-16">
      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
              <ShoppingBag className="text-blue-600 dark:text-blue-400" size={22} />
              Marketplace
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Buy, sell, and discover local listings on FRIENDS CHAT.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center justify-center gap-2 text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus size={17} />
            Sell Something
          </button>
        </div>

        {/* Tabs, Search & Sort */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'All Items', count: items.length },
                { id: 'saved', label: 'Saved', count: savedCount },
                { id: 'my_listings', label: 'My Listings', count: myListingsCount },
              ] as const
            ).map((tab) => {
              const active = activeTabFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTabFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer tabular-nums ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.id === 'saved' && (
                    <Heart size={12} className={active ? 'fill-current' : ''} />
                  )}
                  {tab.label}
                  <span className={active ? 'text-white/85' : 'text-slate-400'}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-60">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items or location..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-2.5 py-2 rounded-xl">
              <SlidersHorizontal size={13} className="text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort listings"
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setAvailableOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                availableOnly
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-transparent'
              }`}
            >
              Available only
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-slate-100 dark:border-slate-800">
          {MARKETPLACE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Listings */}
      {filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-3">
          <ShoppingBag size={40} className="mx-auto text-slate-300 dark:text-slate-700" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {activeTabFilter === 'my_listings'
              ? 'You have not listed any items for sale yet.'
              : activeTabFilter === 'saved'
              ? 'You have no saved items yet. Tap the heart icon on any listing to save it.'
              : searchQuery.trim()
              ? `No items found matching "${searchQuery}".`
              : 'No items available in this category yet.'}
          </p>
          {activeTabFilter === 'my_listings' ? (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus size={15} />
              Create Your First Listing
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveTabFilter('all');
                setSelectedCategory('All');
                setSearchQuery('');
                setAvailableOnly(false);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              Show All Items
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => {
            const isOwner = item.sellerId === currentUser.id;
            const isSold = item.status === 'sold';
            const isSaved = savedIds.includes(item.id);
            const seller = users.find((u) => u.id === item.sellerId);

            return (
              <div
                key={item.id}
                onClick={() => setViewingItem(item)}
                className={`bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col justify-between hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer group ${
                  isSold ? 'opacity-85' : ''
                }`}
              >
                <div>
                  {/* Product Image */}
                  <div className="aspect-[4/3] relative bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    {isSold && (
                      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-2xs flex items-center justify-center">
                        <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-bold uppercase tracking-wider shadow">
                          Sold
                        </span>
                      </div>
                    )}

                    {isOwner && !isSold && (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-blue-600/95 text-white text-[10px] font-semibold shadow-xs">
                        Your listing
                      </span>
                    )}

                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => toggleSaveItem(item.id, e)}
                        className={`p-1.5 rounded-full backdrop-blur-xs transition-colors cursor-pointer ${
                          isSaved
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-950/45 hover:bg-slate-950/70 text-white'
                        }`}
                        title={isSaved ? 'Remove from saved' : 'Save item'}
                      >
                        <Heart size={14} className={isSaved ? 'fill-current' : ''} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShareItem(item, e)}
                        className="p-1.5 rounded-full bg-slate-950/45 hover:bg-slate-950/70 text-white backdrop-blur-xs transition-colors cursor-pointer"
                        title="Share link"
                      >
                        {copiedItemId === item.id ? <Check size={14} /> : <Share2 size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Body Details */}
                  <div className="p-3.5 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {currencySymbol}
                        {item.price.toLocaleString()}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400 truncate">
                        {item.category}
                      </span>
                    </div>

                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                      <MapPin size={11} className="shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </p>

                    <div className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-400">
                      <Avatar
                        src={seller?.avatar || item.sellerAvatar}
                        alt={item.sellerName}
                        className="w-4 h-4 rounded-full shrink-0"
                        iconSize={10}
                      />
                      <span className="truncate">{seller?.name || item.sellerName}</span>
                      <span>·</span>
                      <span className="shrink-0">{formatRelativeTime(item.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Action Bar */}
                <div className="px-3.5 pb-3.5 pt-1">
                  {isOwner ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => handleStartEdit(item, e)}
                        className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold py-2 rounded-xl text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <Edit3 size={13} />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleToggleSold(item, e)}
                        className={`flex-1 font-semibold py-2 rounded-xl text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isSold
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                        }`}
                      >
                        <CheckCircle2 size={13} />
                        {isSold ? 'Relist' : 'Sold'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(item.id);
                        }}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 text-slate-500 transition-colors cursor-pointer"
                        title="Delete Listing"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => handleContactSeller(item, e)}
                      className="w-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white font-semibold py-2 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare size={14} />
                      Message Seller
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ITEM DETAILS MODAL (2-column split on desktop) */}
      {viewingItem && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewingItem(null);
          }}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-5 max-h-[92vh] my-auto">
            {/* Left Image Pane */}
            <div className="md:col-span-3 relative bg-slate-950 flex items-center justify-center min-h-[260px] md:min-h-[460px]">
              <img
                src={viewingItem.imageUrl}
                alt={viewingItem.title}
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-[540px] object-contain"
              />
              {viewingItem.status === 'sold' && (
                <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-bold uppercase tracking-wider shadow">
                  Sold
                </div>
              )}
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                aria-label="Close"
                className="md:hidden absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-950/60 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Right Info Pane */}
            <div className="md:col-span-2 flex flex-col max-h-[60vh] md:max-h-[92vh]">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {viewingItem.category}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleSaveItem(viewingItem.id)}
                    className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                      savedIds.includes(viewingItem.id)
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-500'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
                    }`}
                    title={savedIds.includes(viewingItem.id) ? 'Unsave' : 'Save'}
                  >
                    <Heart
                      size={16}
                      className={savedIds.includes(viewingItem.id) ? 'fill-current' : ''}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingItem(null)}
                    aria-label="Close"
                    className="hidden md:flex w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="p-5 overflow-y-auto flex-1 space-y-4">
                <div>
                  <p className="font-display text-2xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
                    {currencySymbol}
                    {viewingItem.price.toLocaleString()}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1 leading-snug">
                    {viewingItem.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1.5">
                    <MapPin size={13} className="text-rose-500 shrink-0" />
                    <span>{viewingItem.location}</span>
                    <span>·</span>
                    <span>{formatRelativeTime(viewingItem.createdAt)}</span>
                  </p>
                </div>

                {viewingItem.description && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Details
                    </h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                      {viewingItem.description}
                    </p>
                  </div>
                )}

                {/* Seller Card */}
                <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40">
                  <button
                    type="button"
                    onClick={() => handleViewSellerProfile(viewingItem.sellerId)}
                    className="flex items-center gap-2.5 cursor-pointer hover:opacity-80 transition-opacity min-w-0 text-left"
                  >
                    <Avatar
                      src={
                        users.find((u) => u.id === viewingItem.sellerId)?.avatar ||
                        viewingItem.sellerAvatar
                      }
                      alt={viewingItem.sellerName}
                      className="w-10 h-10 rounded-full shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-400">Seller</p>
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {viewingItem.sellerName}
                        {viewingItem.sellerId === currentUser.id ? ' (You)' : ''}
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center gap-2">
                {viewingItem.sellerId === currentUser.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(viewingItem)}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSold(viewingItem)}
                      className="flex-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 size={14} />
                      {viewingItem.status === 'sold' ? 'Relist' : 'Mark Sold'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(viewingItem.id)}
                      className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                      title="Delete listing"
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(e) => handleContactSeller(viewingItem, e)}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <MessageSquare size={15} />
                      Message Seller
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareItem(viewingItem)}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedItemId === viewingItem.id ? <Check size={14} /> : <Share2 size={14} />}
                      {copiedItemId === viewingItem.id ? 'Copied' : 'Share'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDITABLE MESSAGE SELLER COMPOSER MODAL */}
      {messagingItem && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSendingSellerMsg) setMessagingItem(null);
          }}
          className="fixed inset-0 z-[55] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSendSellerMessage}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  src={
                    users.find((u) => u.id === messagingItem.sellerId)?.avatar ||
                    messagingItem.sellerAvatar
                  }
                  alt={messagingItem.sellerName}
                  className="w-8 h-8 rounded-full shrink-0"
                  iconSize={16}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    Message {messagingItem.sellerName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Edit your message before sending
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSendingSellerMsg}
                onClick={() => setMessagingItem(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {/* Listing preview */}
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <img
                  src={messagingItem.imageUrl}
                  alt={messagingItem.title}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-200 dark:bg-slate-700"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {messagingItem.title}
                  </p>
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                    {currencySymbol}
                    {messagingItem.price.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Quick suggestion chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  `Hi! Is this still available: "${messagingItem.title}"?`,
                  `What's your last price for "${messagingItem.title}"?`,
                  `Hi! Can we meet up for "${messagingItem.title}"?`,
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSendingSellerMsg}
                    onClick={() => setSellerMessage(preset)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                      sellerMessage === preset
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {idx === 0 ? 'Still available?' : idx === 1 ? 'Last price?' : 'Meet up?'}
                  </button>
                ))}
              </div>

              {/* Editable rounded message input + circular Send button */}
              <div className="flex items-end gap-2 pt-1">
                <textarea
                  rows={2}
                  autoFocus
                  disabled={isSendingSellerMsg}
                  value={sellerMessage}
                  onChange={(e) => setSellerMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendSellerMessage();
                    }
                  }}
                  placeholder="Write your message to the seller..."
                  className="flex-1 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500/30 resize-none disabled:opacity-70"
                />
                <button
                  type="submit"
                  disabled={!sellerMessage.trim() || isSendingSellerMsg}
                  aria-label={isSendingSellerMsg ? 'Sending message' : 'Send message'}
                  title={isSendingSellerMsg ? 'Sending...' : 'Send message'}
                  className="w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white flex items-center justify-center shrink-0 shadow-sm transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSendingSellerMsg ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Send size={17} />
                  )}
                </button>
              </div>

              {isSendingSellerMsg && (
                <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1.5 pl-1">
                  <Loader2 size={12} className="animate-spin" />
                  Sending your message to {messagingItem.sellerName}...
                </p>
              )}
            </div>
          </form>
        </div>
      )}

      {/* INLINE DELETE CONFIRMATION MODAL */}
      {activeDeleteItem && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteId(null);
          }}
          className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Delete listing?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                &quot;{activeDeleteItem.title}&quot; will be permanently removed from Marketplace.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDelete(activeDeleteItem.id)}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE LISTING MODAL */}
      {showCreateModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUploading) setShowCreateModal(false);
          }}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh] my-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShoppingBag className="text-blue-600 dark:text-blue-400" size={19} />
                Create Listing
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={isUploading}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="p-5 space-y-4 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Item Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="iPhone 15 Pro Max 256GB"
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Price ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="1500"
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none cursor-pointer focus:ring-2 focus:ring-blue-500/30"
                  >
                    {MARKETPLACE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Manila, Philippines"
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Condition, specs, meetup or shipping details..."
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Product Photo *
                </label>
                <ImageUploadBox
                  value={imageUrl}
                  onChange={setImageUrl}
                  folder="marketplace"
                  label="Upload Product Photo"
                  helperText="Choose image from device or paste image URL"
                  previewClassName="h-44"
                  onUploadingChange={setIsUploading}
                />

                {PRESET_SAMPLE_PHOTOS[category] && (
                  <div className="pt-1">
                    <p className="text-[11px] text-slate-400 font-medium mb-1.5 flex items-center gap-1">
                      <Sparkles size={11} className="text-amber-500" />
                      Or pick a sample photo for {category}:
                    </p>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {PRESET_SAMPLE_PHOTOS[category].map((presetUrl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setImageUrl(presetUrl)}
                          className={`relative w-16 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                            imageUrl === presetUrl
                              ? 'border-blue-600 scale-105 shadow'
                              : 'border-transparent hover:opacity-80'
                          }`}
                        >
                          <img src={presetUrl} alt="Sample" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isUploading}
                  className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl text-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading || !title.trim() || !price || !imageUrl}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isUploading ? 'Uploading...' : 'Post Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT LISTING MODAL */}
      {editingItem && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !editIsUploading) setEditingItem(null);
          }}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh] my-auto">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Edit3 className="text-blue-600 dark:text-blue-400" size={18} />
                Edit Listing
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                disabled={editIsUploading}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4 overflow-y-auto">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Item Title *
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Price ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none cursor-pointer focus:ring-2 focus:ring-blue-500/30"
                  >
                    {MARKETPLACE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Product Photo *
                </label>
                <ImageUploadBox
                  value={editImageUrl}
                  onChange={setEditImageUrl}
                  folder="marketplace"
                  label="Update Product Photo"
                  helperText="Choose image from device or paste image URL"
                  previewClassName="h-44"
                  onUploadingChange={setEditIsUploading}
                />
                {PRESET_SAMPLE_PHOTOS[editCategory] && (
                  <div className="pt-1">
                    <p className="text-[11px] text-slate-400 font-medium mb-1.5 flex items-center gap-1">
                      <Sparkles size={11} className="text-amber-500" />
                      Or switch to a sample photo:
                    </p>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {PRESET_SAMPLE_PHOTOS[editCategory].map((presetUrl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setEditImageUrl(presetUrl)}
                          className={`relative w-16 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                            editImageUrl === presetUrl
                              ? 'border-blue-600 scale-105 shadow'
                              : 'border-transparent hover:opacity-80'
                          }`}
                        >
                          <img src={presetUrl} alt="Sample" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  disabled={editIsUploading}
                  className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl text-sm transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editIsUploading || !editTitle.trim() || !editPrice || !editImageUrl}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {editIsUploading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
