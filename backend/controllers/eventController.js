const { getIsInMemory } = require('../config/db');
const memoryStore = require('../store/memoryStore');
const { savePersistentStore } = require('../store/persistentStore');
const Event = require('../models/Event');

// Helper to determine if an event has finished/completed
const isEventFinished = (e, todayStr) => {
  if (!e) return false;
  if (e.status === 'Completed') return true;
  if (e.date && e.date.split('T')[0] < todayStr) return true;
  return false;
};

const getEvents = async (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    let list = [];
    if (getIsInMemory()) {
      list = memoryStore.events || [];
      let updatedAny = false;
      list.forEach(e => {
        if (e.date && e.date.split('T')[0] < todayStr && e.status !== 'Completed') {
          e.status = 'Completed';
          updatedAny = true;
        }
      });
      if (updatedAny) savePersistentStore();
    } else {
      await Event.updateMany(
        { date: { $lt: todayStr }, status: { $ne: 'Completed' } },
        { $set: { status: 'Completed' } }
      );
      list = await Event.find({}).sort({ date: -1 }).lean();
    }

    const upcoming = list.filter(e => !isEventFinished(e, todayStr));
    const completed = list.filter(e => isEventFinished(e, todayStr));

    return res.json({ success: true, count: list.length, events: list, upcoming, completed });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const validateEventPayload = (data, { isUpdate = false } = {}) => {
  if (!isUpdate || data.eventName !== undefined) {
    if (!data.eventName || typeof data.eventName !== 'string' || !data.eventName.trim()) {
      return 'Event Name and Date are required.';
    }
    if (data.eventName.trim().length > 100) {
      return 'Event Name cannot exceed 100 characters.';
    }
  }
  if (!isUpdate || data.date !== undefined) {
    if (!data.date || typeof data.date !== 'string' || isNaN(new Date(data.date).getTime())) {
      return 'Please provide a valid Event Date.';
    }
  }
  if (data.description && typeof data.description === 'string' && data.description.trim().length > 300) {
    return 'Description cannot exceed 300 characters.';
  }
  if (data.venue && typeof data.venue === 'string' && data.venue.trim().length > 150) {
    return 'Venue Location cannot exceed 150 characters.';
  }
  if (data.coordinator && typeof data.coordinator === 'string' && data.coordinator.trim().length > 60) {
    return 'Coordinator name cannot exceed 60 characters.';
  }
  if (data.budget !== undefined && data.budget !== null && data.budget !== '') {
    const numBudget = Number(data.budget);
    if (!Number.isFinite(numBudget) || numBudget < 0 || numBudget > 10000000) {
      return 'Budget must be a valid non-negative amount.';
    }
  }
  if (data.status !== undefined && !['Upcoming', 'Completed'].includes(data.status)) {
    return 'Invalid event status.';
  }
  return null;
};

const createEvent = async (req, res) => {
  try {
    const data = { ...req.body };
    const errMsg = validateEventPayload(data, { isUpdate: false });
    if (errMsg) {
      return res.status(400).json({ success: false, message: errMsg });
    }
    data.eventName = data.eventName.trim();
    if (data.budget !== undefined && data.budget !== '') data.budget = Number(data.budget);

    if (req.file) {
      data.bannerImage = req.file.dataUrl || `/uploads/${req.file.filename}`;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (data.date.split('T')[0] < todayStr) {
      data.status = 'Completed';
    } else if (!data.status) {
      data.status = 'Upcoming';
    }

    let newEvent = null;
    if (getIsInMemory()) {
      newEvent = { _id: 'evt_' + Date.now(), ...data, createdAt: new Date() };
      memoryStore.events.unshift(newEvent);
    } else {
      newEvent = await Event.create(data);
    }
    savePersistentStore();

    return res.status(201).json({ success: true, event: newEvent, message: 'Event created successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const data = { ...req.body };
    const errMsg = validateEventPayload(data, { isUpdate: true });
    if (errMsg) {
      return res.status(400).json({ success: false, message: errMsg });
    }
    if (typeof data.eventName === 'string') data.eventName = data.eventName.trim();
    if (data.budget !== undefined && data.budget !== '') data.budget = Number(data.budget);
    if (req.file) {
      data.bannerImage = req.file.dataUrl || `/uploads/${req.file.filename}`;
    }

    let updated = null;
    if (getIsInMemory()) {
      const idx = (memoryStore.events || []).findIndex(e => e._id === id);
      if (idx !== -1) {
        memoryStore.events[idx] = { ...memoryStore.events[idx], ...data };
        updated = memoryStore.events[idx];
      }
    } else {
      updated = await Event.findByIdAndUpdate(id, data, { new: true });
    }
    savePersistentStore();

    return res.json({ success: true, event: updated, message: 'Event updated successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    if (getIsInMemory()) {
      memoryStore.events = memoryStore.events.filter(e => e._id !== id);
    } else {
      await Event.findByIdAndDelete(id);
    }
    savePersistentStore();

    return res.json({ success: true, message: 'Event removed.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getEvents, createEvent, updateEvent, deleteEvent };
