import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Plus,
  MapPin,
  Check,
  Search,
  X,
  Users,
  Trash2,
  Clock,
  Edit3,
  Share2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/db';
import { EventItem, User } from '../types';
import { ImageUploadBox } from '../components/ImageUploadBox';
import { Avatar } from '../components/Avatar';

type EventFilter = 'all' | 'going' | 'upcoming';

export function EventsPage() {
  const { currentUser, users, createPost, setSelectedProfileUser, setActiveTab } = useAuth();
  const [events, setEvents] = useState<EventItem[]>(() => db.getEvents());
  const [filter, setFilter] = useState<EventFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingEventId, setViewingEventId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedEventId, setCopiedEventId] = useState<string | null>(null);
  const [sharedFeedEventId, setSharedFeedEventId] = useState<string | null>(null);

  // Create modal state
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState(currentUser.location || 'Philippines');
  const [coverPhoto, setCoverPhoto] = useState(
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80'
  );
  const [isUploading, setIsUploading] = useState(false);

  // Edit modal state
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editCoverPhoto, setEditCoverPhoto] = useState('');
  const [isUploadingEdit, setIsUploadingEdit] = useState(false);

  const viewingEvent = useMemo(
    () => events.find((e) => e.id === viewingEventId) || null,
    [events, viewingEventId]
  );

  useEffect(() => {
    const refreshEvents = () => setEvents(db.getEvents());
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'fc_events') refreshEvents();
    };
    window.addEventListener('fc-cloud-updated', refreshEvents);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('fc-cloud-updated', refreshEvents);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmDeleteId) setConfirmDeleteId(null);
      else if (editingEvent && !isUploadingEdit) setEditingEvent(null);
      else if (viewingEventId) setViewingEventId(null);
      else if (showModal && !isUploading) setShowModal(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [confirmDeleteId, editingEvent, isUploadingEdit, viewingEventId, showModal, isUploading]);

  const filteredEvents = useMemo(() => {
    const now = Date.now();
    let base = events;
    if (filter === 'going') {
      base = events.filter((ev) => ev.attendees.includes(currentUser.id));
    } else if (filter === 'upcoming') {
      base = events.filter((ev) => new Date(ev.date || ev.createdAt).getTime() >= now - 86400000);
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q)
    );
  }, [events, filter, searchQuery, currentUser.id]);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || isUploading) return;

    const newEvent: EventItem = {
      id: `event_${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      date,
      location: location.trim() || 'Online',
      coverPhoto:
        coverPhoto ||
        'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80',
      creatorId: currentUser.id,
      attendees: [currentUser.id],
      createdAt: new Date().toISOString(),
    };

    db.addEvent(newEvent);
    setEvents(db.getEvents());
    setTitle('');
    setDescription('');
    setDate('');
    setShowModal(false);
  };

  const handleAttend = (eventId: string) => {
    const allEvents = db.getEvents();
    const ev = allEvents.find((item) => item.id === eventId);
    if (!ev) return;

    if (ev.attendees.includes(currentUser.id)) {
      ev.attendees = ev.attendees.filter((id) => id !== currentUser.id);
    } else {
      ev.attendees.push(currentUser.id);
    }
    db.saveEvents(allEvents);
    setEvents([...allEvents]);
  };

  const handleDeleteEvent = (eventId: string) => {
    db.deleteEvent(eventId);
    setEvents(db.getEvents());
    setConfirmDeleteId(null);
    setViewingEventId(null);
  };

  const handleOpenEditEvent = (ev: EventItem) => {
    setEditingEvent(ev);
    setEditTitle(ev.title);
    setEditDescription(ev.description);
    setEditDate(ev.date);
    setEditLocation(ev.location);
    setEditCoverPhoto(ev.coverPhoto);
  };

  const handleSaveEditEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editTitle.trim() || !editDate || isUploadingEdit) return;
    const updated: EventItem = {
      ...editingEvent,
      title: editTitle.trim(),
      description: editDescription.trim(),
      date: editDate,
      location: editLocation.trim() || 'Online',
      coverPhoto: editCoverPhoto || editingEvent.coverPhoto,
    };
    db.updateEvent(updated);
    setEvents(db.getEvents());
    setEditingEvent(null);
  };

  const handleCopyInvite = (ev: EventItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}${window.location.pathname}#event-${ev.id}`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedEventId(ev.id);
    window.setTimeout(() => {
      setCopiedEventId((prev) => (prev === ev.id ? null : prev));
    }, 2200);
  };

  const handleShareEventToFeed = (ev: EventItem) => {
    const dt = new Date(ev.date || ev.createdAt);
    const when = `${dt.toLocaleDateString()} at ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    createPost(
      `📅 Join me at "${ev.title}"!\n🗓 ${when}\n📍 ${ev.location}${ev.description ? `\n\n${ev.description}` : ''}`,
      ev.coverPhoto,
      'public'
    );
    setSharedFeedEventId(ev.id);
    window.setTimeout(() => {
      setSharedFeedEventId((prev) => (prev === ev.id ? null : prev));
    }, 2500);
  };

  const handleOpenProfile = (user: User) => {
    setSelectedProfileUser(user);
    setActiveTab('profile');
    setViewingEventId(null);
  };

  return (
    <div className="max-w-5xl mx-auto py-5 sm:py-6 px-4 space-y-5 pb-16">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
              <Calendar className="text-blue-600 dark:text-blue-400" size={21} />
              Events &amp; Meetups
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Host gatherings, hangouts, and RSVP to upcoming events on FRIENDS CHAT.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-xl shadow-xs flex items-center justify-center gap-2 text-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus size={17} />
            Create Event
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'All Events', count: events.length },
                {
                  id: 'going',
                  label: 'Going',
                  count: events.filter((ev) => ev.attendees.includes(currentUser.id)).length,
                },
                { id: 'upcoming', label: 'Upcoming' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums flex items-center gap-1.5 ${
                  filter === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
                {'count' in tab && (
                  <span className={filter === tab.id ? 'text-white/85' : 'text-slate-400'}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events or location..."
              className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-2">
          <Calendar size={34} className="mx-auto text-slate-300 dark:text-slate-700" />
          <p className="text-sm text-slate-500 dark:text-slate-400">No events found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEvents.map((ev) => {
            const isAttending = ev.attendees.includes(currentUser.id);
            const dt = new Date(ev.date || ev.createdAt);
            const month = dt.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
            const day = dt.getDate();

            return (
              <div
                key={ev.id}
                onClick={() => setViewingEventId(ev.id)}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 hover:border-blue-400/70 dark:hover:border-blue-600/60 overflow-hidden flex flex-col justify-between cursor-pointer group transition-colors"
              >
                <div>
                  <div className="h-40 relative bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={ev.coverPhoto}
                      alt={ev.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3 w-12 rounded-xl bg-white/95 dark:bg-slate-900/95 shadow text-center py-1.5 leading-none tabular-nums">
                      <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        {month}
                      </p>
                      <p className="font-display text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {day}
                      </p>
                    </div>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                      {dt.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      ·{' '}
                      {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {ev.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 tabular-nums">
                      <MapPin size={12} className="shrink-0" />
                      <span className="truncate">{ev.location}</span>
                      <span>·</span>
                      <span className="shrink-0">{ev.attendees.length} going</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 pt-0.5 leading-relaxed">
                      {ev.description}
                    </p>
                  </div>
                </div>

                <div className="p-4 pt-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAttend(ev.id);
                    }}
                    className={`w-full py-2.5 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                      isAttending
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                    }`}
                  >
                    {isAttending ? (
                      <>
                        <Check size={15} /> Going
                      </>
                    ) : (
                      'Interested / RSVP'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Event Detail Modal */}
      {viewingEvent && (() => {
        const isAttending = viewingEvent.attendees.includes(currentUser.id);
        const canDelete =
          viewingEvent.creatorId === currentUser.id || Boolean(currentUser.isFounder);
        const attendeesList = users.filter((u) => viewingEvent.attendees.includes(u.id));
        const creator = users.find((u) => u.id === viewingEvent.creatorId);
        const dt = new Date(viewingEvent.date || viewingEvent.createdAt);

        return (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setViewingEventId(null);
            }}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[90vh] flex flex-col">
              <div className="h-52 relative bg-slate-200 dark:bg-slate-800 shrink-0">
                <img
                  src={viewingEvent.coverPhoto}
                  alt={viewingEvent.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setViewingEventId(null)}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-950/60 text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>
              <div className="p-5 overflow-y-auto space-y-4 flex-1">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    {viewingEvent.title}
                  </h2>
                  <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <p className="flex items-center gap-2">
                      <Clock size={14} className="text-blue-600 dark:text-blue-400" />
                      {dt.toLocaleDateString(undefined, {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}{' '}
                      at {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin size={14} className="text-rose-500" />
                      {viewingEvent.location}
                    </p>
                    {creator && (
                      <p className="flex items-center gap-2">
                        <Users size={14} className="text-slate-400" />
                        Hosted by{' '}
                        <button
                          type="button"
                          onClick={() => handleOpenProfile(creator)}
                          className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {creator.name}
                        </button>
                      </p>
                    )}
                  </div>
                </div>

                {viewingEvent.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-3 border-t border-slate-100 dark:border-slate-800">
                    {viewingEvent.description}
                  </p>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider tabular-nums">
                    Going ({attendeesList.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {attendeesList.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleOpenProfile(u)}
                        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        <Avatar src={u.avatar} alt={u.name} className="w-5 h-5 rounded-full" iconSize={11} />
                        {u.name}
                      </button>
                    ))}
                  </div>
                </div>

                {confirmDeleteId === viewingEvent.id && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                      Delete this event?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(viewingEvent.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAttend(viewingEvent.id)}
                  className={`flex-1 min-w-[140px] py-2.5 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    isAttending
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {isAttending ? (
                    <>
                      <Check size={16} /> Going
                    </>
                  ) : (
                    'Interested / RSVP'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleShareEventToFeed(viewingEvent)}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                    sharedFeedEventId === viewingEvent.id
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                  title="Post to News Feed"
                >
                  {sharedFeedEventId === viewingEvent.id ? <Check size={15} /> : <Share2 size={15} />}
                  {sharedFeedEventId === viewingEvent.id ? 'Posted!' : 'Share'}
                </button>
                <button
                  type="button"
                  onClick={(e) => handleCopyInvite(viewingEvent, e)}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                  title="Copy invite link"
                >
                  {copiedEventId === viewingEvent.id ? 'Copied!' : 'Copy Link'}
                </button>
                {canDelete && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenEditEvent(viewingEvent)}
                      className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      title="Edit event"
                    >
                      <Edit3 size={17} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(viewingEvent.id)}
                      className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                      title="Delete event"
                    >
                      <Trash2 size={17} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Create Event Modal */}
      {showModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUploading) setShowModal(false);
          }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Create New Event
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tech Meetup 2026"
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Manila or Online"
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Event details, agenda, or reminders..."
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none resize-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Cover Photo
                </label>
                <ImageUploadBox
                  value={coverPhoto}
                  onChange={setCoverPhoto}
                  folder="posts"
                  label="Upload Event Cover"
                  helperText="Landscape image recommended"
                  maxDimension={1280}
                  previewClassName="h-28"
                  onUploadingChange={setIsUploading}
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs cursor-pointer"
                >
                  {isUploading ? 'Uploading...' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Event Modal */}
      {editingEvent && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUploadingEdit) setEditingEvent(null);
          }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Edit Event
              </h3>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEditEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 px-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white outline-none resize-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Cover Photo
                </label>
                <ImageUploadBox
                  value={editCoverPhoto}
                  onChange={setEditCoverPhoto}
                  folder="posts"
                  label="Update Event Cover"
                  helperText="Landscape image recommended"
                  maxDimension={1280}
                  previewClassName="h-28"
                  onUploadingChange={setIsUploadingEdit}
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingEvent(null)}
                  className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold py-2.5 rounded-xl text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingEdit}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold py-2.5 rounded-xl text-sm shadow-xs cursor-pointer"
                >
                  {isUploadingEdit ? 'Uploading...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
