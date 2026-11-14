import { useAudio } from '../hooks/useAudio';
import PlaylistContent from './playlists/PlaylistContent';
import PlaylistSidebar from './playlists/PlaylistSidebar';
import { usePlaylistData } from './playlists/usePlaylistData';
import PageHeader from '../components/common/PageHeader';
import ErrorMessage from '../components/common/ErrorMessage';

export default function Playlists() {
  const {
    playlists,
    isLoading,
    error,
    newPlaylistName,
    setNewPlaylistName,
    selectedPlaylist,
    handleCreatePlaylist,
    handleRenamePlaylist,
    handleDeletePlaylist,
    handleOpenPlaylist,
    handleDeleteTrack,
  } = usePlaylistData();
  const { playTrack } = useAudio();

  return (
    <main className="playlists-page container-xxl">
      <PageHeader
        className="playlists-page-header"
        title="Your playlists"
        subtitle="Keep the tracks you love organized in your own library."
      />
      {error && <ErrorMessage title="Playlist action failed" className="playlist-page-error">{error}</ErrorMessage>}
      {isLoading && <div className="playlist-loading" role="status">Loading your playlists…</div>}
      <PlaylistSidebar
        playlists={playlists}
        selectedPlaylist={selectedPlaylist}
        isLoading={isLoading || Boolean(error)}
        newPlaylistName={newPlaylistName}
        onNewPlaylistNameChange={setNewPlaylistName}
        onCreatePlaylist={handleCreatePlaylist}
        onRenamePlaylist={handleRenamePlaylist}
        onDeletePlaylist={handleDeletePlaylist}
        onOpenPlaylist={handleOpenPlaylist}
      />
      <PlaylistContent
        playlist={selectedPlaylist}
        onPlayTrack={playTrack}
        onDeleteTrack={handleDeleteTrack}
      />
    </main>
  );
}
