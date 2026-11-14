import { useEffect, useState } from 'react';
import * as playlistService from '../../services/playlistService';
import { useAuth } from '../../hooks/useAuth';

export const usePlaylistData = () => {
  const { isAuthenticated } = useAuth();
  const [playlists, setPlaylists] = useState([]);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedPlaylist, setSelectedPlaylist] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let isCurrentRequest = true;
    const fetchInitialPlaylists = async () => {
      if (!isAuthenticated) return;
      try {
        const result = await playlistService.getPlaylists();
        if (isCurrentRequest && Array.isArray(result)) setPlaylists(result);
      } catch (error) {
        console.error('Error fetching library playlists:', error);
        if (isCurrentRequest) setError(error.response?.data?.error || 'Unable to load playlists.');
      } finally {
        if (isCurrentRequest) setIsLoading(false);
      }
    };

    fetchInitialPlaylists();
    return () => { isCurrentRequest = false; };
  }, [isAuthenticated]);

  const handleCreatePlaylist = async (event) => {
    event.preventDefault();
    if (!newPlaylistName.trim()) return;
    try {
      const playlist = await playlistService.createPlaylist(newPlaylistName);
      setNewPlaylistName('');
      setPlaylists((previousPlaylists) => [...previousPlaylists, playlist]);
      setError('');
    } catch (error) {
      console.error('Error creating playlist container:', error);
      setError(error.response?.data?.error || 'Unable to create the playlist.');
    }
  };

  const handleRenamePlaylist = async (playlistId, name) => {
    if (!name.trim()) return;
    try {
      const updatedPlaylist = await playlistService.renamePlaylist(playlistId, name.trim());
      setPlaylists((previous) => previous.map((playlist) => (
        playlist._id === playlistId ? updatedPlaylist : playlist
      )));
      setSelectedPlaylist((current) => (current?._id === playlistId ? updatedPlaylist : current));
      setError('');
      return updatedPlaylist;
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to rename the playlist.');
      return null;
    }
  };

  const handleDeletePlaylist = async (playlistId) => {
    try {
      await playlistService.deletePlaylist(playlistId);
      setPlaylists((previous) => previous.filter((playlist) => playlist._id !== playlistId));
      setSelectedPlaylist((current) => (current?._id === playlistId ? null : current));
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to delete the playlist.');
    }
  };

  const handleOpenPlaylist = async (id) => {
    try {
      const playlist = await playlistService.getPlaylist(id);
      setSelectedPlaylist(playlist);
      setError('');
    } catch (error) {
      console.error('Error opening selected playlist:', error);
      setError(error.response?.data?.error || 'Unable to open this playlist.');
    }
  };

  const handleDeleteTrack = async (trackId) => {
    if (!selectedPlaylist) return;
    try {
      const updatedPlaylist = await playlistService.removeTrack(selectedPlaylist._id, trackId);

      setSelectedPlaylist(updatedPlaylist);
      setPlaylists((previousPlaylists) =>
        previousPlaylists.map((playlist) =>
          playlist._id === selectedPlaylist._id
            ? { ...playlist, tracks: updatedPlaylist.tracks }
            : playlist,
        ),
      );
      setError('');
    } catch (error) {
      console.error('Error removing track from backend:', error);
      setError(error.response?.data?.error || 'Unable to remove this track.');
    }
  };

  return {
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
  };
};
