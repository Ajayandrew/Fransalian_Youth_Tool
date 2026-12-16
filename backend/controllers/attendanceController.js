const { getIsInMemory } = require('../config/db');
const memoryStore = require('../store/memoryStore');
const { savePersistentStore } = require('../store/persistentStore');
const Attendance = require('../models/Attendance');

const getAttendance = async (req, res) => {
  try {
    let list = [];
    if (getIsInMemory()) {
      list = memoryStore.attendance || [];
    } else {
      list = await Attendance.find({}).sort({ date: -1, createdAt: -1 }).lean();
    }

    return res.json({ success: true, count: list.length, attendance: list });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const recordAttendance = async (req, res) => {
  try {
    const { meetingName, date, meetingDate, records, notes } = req.body;
    const targetDate = date || meetingDate || new Date().toISOString().split('T')[0];

    if (!meetingName || typeof meetingName !== 'string' || !meetingName.trim() || !records || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: 'Meeting Name and at least one Attendance Record are required.' });
    }
    if (meetingName.trim().length > 80) {
      return res.status(400).json({ success: false, message: 'Meeting Name cannot exceed 80 characters.' });
    }
    if (isNaN(new Date(targetDate).getTime())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid Meeting Date.' });
    }
    if (notes && typeof notes === 'string' && notes.trim().length > 200) {
      return res.status(400).json({ success: false, message: 'Meeting Notes cannot exceed 200 characters.' });
    }

    const newAttendance = {
      _id: 'att_' + Date.now(),
      meetingName: meetingName.trim(),
      date: targetDate,
      records: records.map(r => ({
        memberId: r.memberId || r._id,
        memberName: r.memberName || r.fullName || 'Member',
        status: r.status === 'Absent' ? 'Absent' : 'Present',
        remarks: (r.remarks || '').toString().slice(0, 150)
      })),
      notes: (typeof notes === 'string' ? notes.trim() : '')
    };

    if (getIsInMemory()) {
      if (!memoryStore.attendance) memoryStore.attendance = [];
      memoryStore.attendance.unshift(newAttendance);
    } else {
      await Attendance.create(newAttendance);
      if (!memoryStore.attendance) memoryStore.attendance = [];
      memoryStore.attendance.unshift(newAttendance);
    }
    savePersistentStore();

    return res.status(201).json({ success: true, attendance: newAttendance, message: 'Meeting attendance recorded successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const deleteAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    if (getIsInMemory()) {
      memoryStore.attendance = (memoryStore.attendance || []).filter(a => a._id !== id);
    } else {
      await Attendance.findByIdAndDelete(id);
      memoryStore.attendance = (memoryStore.attendance || []).filter(a => a._id !== id);
    }
    savePersistentStore();

    return res.json({ success: true, message: 'Attendance record removed.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getAttendance, recordAttendance, deleteAttendance };
