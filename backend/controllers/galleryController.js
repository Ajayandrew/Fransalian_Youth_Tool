const { getIsInMemory } = require('../config/db');
const memoryStore = require('../store/memoryStore');
const { savePersistentStore } = require('../store/persistentStore');
const Gallery = require('../models/Gallery');

const getAlbums = async (req, res) => {
  try {
    let albums = [];
    if (getIsInMemory()) {
      albums = memoryStore.albums || [];
    } else {
      albums = await Gallery.find({}).lean();
    }

    return res.json({ success: true, count: albums.length, albums });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const uploadPhotoToAlbum = async (req, res) => {
  try {
    const { albumTitle, category, caption } = req.body;
    if (!albumTitle || typeof albumTitle !== 'string' || !albumTitle.trim()) {
      return res.status(400).json({ success: false, message: 'Album title is required.' });
    }
    if (albumTitle.trim().length > 80) {
      return res.status(400).json({ success: false, message: 'Album title cannot exceed 80 characters.' });
    }
    if (caption && typeof caption === 'string' && caption.trim().length > 200) {
      return res.status(400).json({ success: false, message: 'Caption cannot exceed 200 characters.' });
    }

    let photoUrl = '';
    if (req.file) {
      photoUrl = req.file.dataUrl || `/uploads/${req.file.filename}`;
    } else if (req.body.photoUrl && typeof req.body.photoUrl === 'string' && req.body.photoUrl.trim()) {
      const cleanUrl = req.body.photoUrl.trim();
      if (!/^(https?:\/\/|\/uploads\/|data:image\/)/i.test(cleanUrl)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid image URL (http/https).' });
      }
      photoUrl = cleanUrl;
    } else {
      return res.status(400).json({ success: false, message: 'Photo file or URL is required.' });
    }

    const title = albumTitle.trim();
    const cat = (typeof category === 'string' && category.trim()) ? category.trim() : 'General';
    const cleanCaption = (typeof caption === 'string' && caption.trim()) ? caption.trim() : title;

    if (getIsInMemory()) {
      let album = memoryStore.albums.find(a => a.albumTitle.toLowerCase() === title.toLowerCase());
      if (!album) {
        album = {
          _id: 'alb_' + Date.now(),
          albumTitle: title,
          category: cat,
          photos: []
        };
        memoryStore.albums.unshift(album);
      }
      album.photos.unshift({ url: photoUrl, caption: cleanCaption, uploadedAt: new Date() });
    } else {
      let album = await Gallery.findOne({ albumTitle: title });
      if (!album) {
        album = await Gallery.create({ albumTitle: title, category: cat, photos: [] });
      }
      album.photos.unshift({ url: photoUrl, caption: cleanCaption, uploadedAt: new Date() });
      await album.save();
    }
    savePersistentStore();

    return res.status(201).json({ success: true, message: 'Photo uploaded to album.', photoUrl, albumTitle: title, category: cat });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const deletePhoto = async (req, res) => {
  try {
    const { albumId, photoUrl } = req.body;
    if (!photoUrl) {
      return res.status(400).json({ success: false, message: 'Photo URL is required.' });
    }

    if (getIsInMemory()) {
      (memoryStore.albums || []).forEach(alb => {
        alb.photos = (alb.photos || []).filter(p => p.url !== photoUrl);
      });
    } else {
      if (albumId) {
        await Gallery.findByIdAndUpdate(albumId, { $pull: { photos: { url: photoUrl } } });
      } else {
        await Gallery.updateMany({}, { $pull: { photos: { url: photoUrl } } });
      }
    }
    savePersistentStore();

    return res.json({ success: true, message: 'Photo deleted from gallery.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getAlbums, uploadPhotoToAlbum, deletePhoto };
