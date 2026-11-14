import { Check, FolderHeart, Library, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import FormField from '../../components/common/FormField';
import { confirmAction } from '../../utils/alerts';

export default function PlaylistSidebar({
  playlists,
  selectedPlaylist,
  isLoading,
  newPlaylistName,
  onNewPlaylistNameChange,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onOpenPlaylist,
}) {
  const [editingPlaylistId, setEditingPlaylistId] = useState(null);
  const [editedName, setEditedName] = useState('');

  const startEditing = (playlist) => {
    setEditingPlaylistId(playlist._id);
    setEditedName(playlist.name);
  };

  const saveName = async (event, playlistId) => {
    event.preventDefault();
    const updated = await onRenamePlaylist(playlistId, editedName);
    if (updated) setEditingPlaylistId(null);
  };

  const deletePlaylist = async (playlist) => {
    const result = await confirmAction({
      title: 'Delete playlist?',
      text: `“${playlist.name}” and its saved tracks will be removed.`,
      confirmText: 'Delete playlist',
      danger: true,
    });
    if (result.isConfirmed) onDeletePlaylist(playlist._id);
  };

  return (
    <Card as="aside" className="playlist-sidebar">
      <h2 className="playlist-library-heading">
        <Library size={22} color="var(--sonix-accent)" /> Your Library
      </h2>

      <form onSubmit={onCreatePlaylist} className="create-playlist-form">
        <FormField
          id="new-playlist-name"
          label="New playlist name"
          labelClassName="visually-hidden"
          type="text"
          name="name"
          placeholder="New Playlist Name"
          value={newPlaylistName}
          onChange={(event) => onNewPlaylistNameChange(event.target.value)}
        />
        <Button type="submit" className="playlist-submit-btn" aria-label="Create playlist">
          <Plus size={20} />
        </Button>
      </form>

      <div className="playlist-sidebar-list">
        {!isLoading && playlists.length === 0 ? (
          <EmptyState
            className="sidebar-empty-state"
            icon={<FolderHeart size={18} />}
            title="Your library is ready"
            description="Create a playlist to start collecting tracks."
          />
        ) : playlists.map((playlist) => (
          <div className="playlist-library-row" key={playlist._id}>
            {editingPlaylistId === playlist._id ? (
              <form className="playlist-rename-form" onSubmit={(event) => saveName(event, playlist._id)}>
                <FormField
                  id={`playlist-name-${playlist._id}`}
                  label="Playlist name"
                  labelClassName="visually-hidden"
                  name="playlistName"
                  type="text"
                  maxLength={80}
                  required
                  value={editedName}
                  onChange={(event) => setEditedName(event.target.value)}
                />
                <Button type="submit" size="sm" aria-label={`Save ${playlist.name}`}><Check size={16} /></Button>
                <Button type="button" variant="outline-light" size="sm" aria-label="Cancel rename" onClick={() => setEditingPlaylistId(null)}><X size={16} /></Button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenPlaylist(playlist._id)}
                  className={`playlist-sidebar-item ${selectedPlaylist?._id === playlist._id ? 'active' : ''}`}
                >
                  <FolderHeart color="var(--sonix-accent)" size={20} />
                  <div className="playlist-sidebar-item-info">
                    <div className="playlist-sidebar-item-name">{playlist.name}</div>
                    <Badge variant="muted">{playlist.tracks?.length || 0} tracks</Badge>
                  </div>
                </button>
                <div className="playlist-sidebar-actions">
                  <Button type="button" variant="outline-light" size="sm" aria-label={`Rename ${playlist.name}`} onClick={() => startEditing(playlist)}>
                    <Pencil size={14} />
                  </Button>
                  <Button type="button" variant="outline-light" size="sm" aria-label={`Delete ${playlist.name}`} onClick={() => deletePlaylist(playlist)}>
                    <Trash2 size={14} />
                  </Button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
