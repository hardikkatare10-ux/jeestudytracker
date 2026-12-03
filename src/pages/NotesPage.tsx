import React, { useMemo, useState } from 'react';
import { Plus, Search, Pin, Pencil, Trash2, ExternalLink, StickyNote, Link2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NoteItem, ResourceLink, Subject } from '../types/jee';
import { formatReadableDate } from '../utils/dateUtils';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';

export const NotesPage: React.FC = () => {
  const { data, addNote, updateNote, deleteNote, addResource, deleteResource, requestConfirm } = useApp();

  const [activeTab, setActiveTab] = useState<'notes' | 'resources'>('notes');
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'General' | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Note Modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [nTitle, setNTitle] = useState('');
  const [nSubject, setNSubject] = useState<Subject | 'General'>('Physics');
  const [nChapterId, setNChapterId] = useState('');
  const [nContent, setNContent] = useState('');
  const [nPinned, setNPinned] = useState(false);

  // Resource Modal
  const [resModalOpen, setResModalOpen] = useState(false);
  const [rTitle, setRTitle] = useState('');
  const [rUrl, setRUrl] = useState('');
  const [rSubject, setRSubject] = useState<Subject | 'General'>('Physics');
  const [rChapterId, setRChapterId] = useState('');
  const [rCategory, setRCategory] = useState<ResourceLink['category']>('Notes');
  const [rUrlError, setRUrlError] = useState('');

  const noteChapters =
    nSubject === 'General' ? [] : data.chapters.filter((c) => c.subject === nSubject);
  const resChapters =
    rSubject === 'General' ? [] : data.chapters.filter((c) => c.subject === rSubject);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.notes
      .filter((n) => {
        if (subjectFilter !== 'All' && n.subject !== subjectFilter) return false;
        if (
          q &&
          !n.title.toLowerCase().includes(q) &&
          !n.content.toLowerCase().includes(q) &&
          !n.chapterName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [data.notes, subjectFilter, searchQuery]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.resources.filter((r) => {
      if (subjectFilter !== 'All' && r.subject !== subjectFilter) return false;
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !r.url.toLowerCase().includes(q) &&
        !r.chapterName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.resources, subjectFilter, searchQuery]);

  const openAddNote = () => {
    setEditingNote(null);
    setNTitle('');
    setNSubject('Physics');
    setNChapterId('');
    setNContent('');
    setNPinned(false);
    setNoteModalOpen(true);
  };

  const openEditNote = (note: NoteItem) => {
    setEditingNote(note);
    setNTitle(note.title);
    setNSubject(note.subject);
    setNChapterId(note.chapterId || '');
    setNContent(note.content);
    setNPinned(note.pinned);
    setNoteModalOpen(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nTitle.trim()) return;
    const ch = data.chapters.find((c) => c.id === nChapterId);
    const payload = {
      title: nTitle.trim(),
      content: nContent.trim(),
      subject: nSubject,
      chapterId: ch ? ch.id : null,
      chapterName: ch ? ch.name : 'General',
      pinned: nPinned,
    };
    if (editingNote) {
      updateNote(editingNote.id, payload);
    } else {
      addNote(payload);
    }
    setNoteModalOpen(false);
  };

  const handleDeleteNote = (note: NoteItem) => {
    requestConfirm({
      title: 'Delete Note',
      message: `Delete "${note.title}"?`,
      confirmLabel: 'Delete Note',
      danger: true,
      onConfirm: () => deleteNote(note.id),
    });
  };

  const openAddResource = () => {
    setRTitle('');
    setRUrl('');
    setRSubject('Physics');
    setRChapterId('');
    setRCategory('Notes');
    setRUrlError('');
    setResModalOpen(true);
  };

  const handleSaveResource = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = rUrl.trim();
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setRUrlError('URL must start with https:// or http://');
      return;
    }
    const ch = data.chapters.find((c) => c.id === rChapterId);
    addResource({
      title: rTitle.trim(),
      url: trimmedUrl,
      subject: rSubject,
      chapterId: ch ? ch.id : null,
      chapterName: ch ? ch.name : 'General',
      category: rCategory,
    });
    setResModalOpen(false);
  };

  const handleDeleteResource = (res: ResourceLink) => {
    requestConfirm({
      title: 'Delete Resource Link',
      message: `Remove "${res.title}"?`,
      confirmLabel: 'Delete Link',
      danger: true,
      onConfirm: () => deleteResource(res.id),
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === 'notes'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Personal Notes ({data.notes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('resources')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === 'resources'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Resource Links ({data.resources.length})
            </button>
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as Subject | 'General' | 'All')}
            aria-label="Filter notes by subject"
            className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Subjects</option>
            <option value="Physics">Physics</option>
            <option value="Chemistry">Chemistry</option>
            <option value="Mathematics">Mathematics</option>
            <option value="General">General</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search notes or resource links"
              placeholder="Search notes or links..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <button
            type="button"
            onClick={activeTab === 'notes' ? openAddNote : openAddResource}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{activeTab === 'notes' ? 'New Note' : 'Add Resource Link'}</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'notes' ? (
        filteredNotes.length === 0 ? (
          <EmptyState
            icon={StickyNote}
            title="No notes found"
            description="Store formula sheets, organic reaction mechanisms, tricky question shortcuts, and pinned reminders."
            actionLabel="Create First Note"
            onAction={openAddNote}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNotes.map((note) => (
              <article
                key={note.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                      {note.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => updateNote(note.id, { pinned: !note.pinned })}
                      className={`p-1 rounded transition-colors shrink-0 ${
                        note.pinned ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-slate-700'
                      }`}
                      aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                      title={note.pinned ? 'Pinned' : 'Pin note'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-xs text-slate-500">
                    {note.subject} · {note.chapterName}
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed line-clamp-6">
                    {note.content || 'No content.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono tabular-nums">
                    Updated {formatReadableDate(note.updatedAt.slice(0, 10))}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditNote(note)}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
                      aria-label="Edit note"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(note)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                      aria-label="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : filteredResources.length === 0 ? (
        <EmptyState
          icon={Link2}
          title="No resource links saved"
          description="Save lecture playlists, NCERT PDFs, PYQ archives, or reference sites categorized by subject and chapter."
          actionLabel="Add Resource Link"
          onAction={openAddResource}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filteredResources.map((res) => (
            <div
              key={res.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
            >
              <div className="min-w-0">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
                >
                  <span className="truncate">{res.title}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <div className="mt-1 text-xs text-slate-500">
                  {res.category} · {res.subject} · {res.chapterName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteResource(res)}
                className="p-1.5 text-slate-400 hover:text-red-600 rounded self-end sm:self-auto"
                aria-label="Delete resource"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Note Modal */}
      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={editingNote ? 'Edit Note' : 'Create Note'}
        maxWidth="md"
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Note Title</label>
            <input
              type="text"
              aria-label="Note title"
              required
              value={nTitle}
              onChange={(e) => setNTitle(e.target.value)}
              placeholder="e.g. Rotational Moment of Inertia Formulas"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
              <select
                aria-label="Note subject"
                value={nSubject}
                onChange={(e) => {
                  setNSubject(e.target.value as Subject | 'General');
                  setNChapterId('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Chapter</label>
              <select
                aria-label="Note chapter"
                value={nChapterId}
                onChange={(e) => setNChapterId(e.target.value)}
                disabled={nSubject === 'General'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
              >
                <option value="">General</option>
                {noteChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Class {c.classLevel} · {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Content</label>
            <textarea
              rows={5}
              aria-label="Note content"
              value={nContent}
              onChange={(e) => setNContent(e.target.value)}
              placeholder="Write your notes here..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={nPinned}
              onChange={(e) => setNPinned(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>Pin this note to top</span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setNoteModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg"
            >
              Save Note
            </button>
          </div>
        </form>
      </Modal>

      {/* Resource Link Modal */}
      <Modal
        open={resModalOpen}
        onClose={() => setResModalOpen(false)}
        title="Add Study Resource Link"
        maxWidth="md"
      >
        <form onSubmit={handleSaveResource} className="space-y-4">
          {rUrlError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {rUrlError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Resource Title</label>
            <input
              type="text"
              aria-label="Resource title"
              required
              value={rTitle}
              onChange={(e) => setRTitle(e.target.value)}
              placeholder="e.g. Official NTA JEE Main Syllabus PDF"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">URL</label>
            <input
              type="url"
              aria-label="Resource URL"
              required
              value={rUrl}
              onChange={(e) => setRUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                aria-label="Resource category"
                value={rCategory}
                onChange={(e) => setRCategory(e.target.value as ResourceLink['category'])}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Lecture">Lecture</option>
                <option value="Notes">Notes</option>
                <option value="PYQs">PYQs</option>
                <option value="Practice">Practice</option>
                <option value="Reference">Reference</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
              <select
                aria-label="Resource subject"
                value={rSubject}
                onChange={(e) => {
                  setRSubject(e.target.value as Subject | 'General');
                  setRChapterId('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Physics">Physics</option>
                <option value="Chemistry">Chemistry</option>
                <option value="Mathematics">Mathematics</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Chapter</label>
              <select
                aria-label="Resource chapter"
                value={rChapterId}
                onChange={(e) => setRChapterId(e.target.value)}
                disabled={rSubject === 'General'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50"
              >
                <option value="">General</option>
                {resChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    Class {c.classLevel} · {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setResModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg"
            >
              Save Link
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
