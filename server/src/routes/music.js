const express = require('express');
const musicController = require('../controllers/musicController');
const validateRequest = require('../validators/validateRequest');
const {
  validateProviderId,
  validateSearch,
  validateCountry,
  validateCountryDiscovery,
  validateGenre,
  validateDiscoveryPagination,
  validateTrackResolution,
} = require('../validators/musicValidators');

const router = express.Router();

router.get('/new-releases', musicController.getNewReleases);
router.get('/search', validateRequest(validateSearch), musicController.searchTracks);
router.get('/countries', musicController.getCountries);
router.get('/genres', musicController.getGenres);
router.get('/country/:countryCode', validateRequest(validateCountry), validateRequest(validateCountryDiscovery), musicController.getCountryTracks);
router.get('/genre/:genreId', validateRequest(validateGenre), validateRequest(validateDiscoveryPagination), musicController.getGenreTracks);
router.get('/tracks/:trackId', validateRequest(validateProviderId), musicController.getTrackDetails);
router.get('/artists/:artistId', validateRequest(validateProviderId), musicController.getArtistDetails);
router.get('/albums/:albumId', validateRequest(validateProviderId), musicController.getAlbumDetails);
router.get('/resolve', validateRequest(validateTrackResolution), musicController.resolveTrack);

module.exports = router;
