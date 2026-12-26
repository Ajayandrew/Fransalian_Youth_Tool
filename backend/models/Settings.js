const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'org_settings' },
  churchName: { type: String, default: 'St. Mary Cathedral Parish' },
  youthName: { type: String, default: 'Francisalian Youth Movement' },
  address: { type: String, default: '12 Cathedral Road' },
  city: { type: String, default: 'Chennai' },
  district: { type: String, default: 'Chennai' },
  state: { type: String, default: 'Tamil Nadu' },
  pincode: { type: String, default: '600004' },
  contactEmail: { type: String, default: 'youth@church.org' },
  contactPhone: { type: String, default: '+91 98765 43210' },
  churchLogo: { type: String, default: '' },
  subscriptionAmount: { type: Number, default: 50 },
  darkMode: { type: Boolean, default: false },
  seasonTheme: { type: String, default: 'auto' },
  festivalBanner: {
    enabled: { type: Boolean, default: false },
    preset: { type: String, default: 'christmas' },
    title: { type: String, default: '' },
    message: { type: String, default: '' },
    theme: { type: String, default: 'christmas' },
    imageUrl: { type: String, default: '' },
    imageOnly: { type: Boolean, default: false }
  },
  youtubeUrl: { type: String, default: '' },
  facebookUrl: { type: String, default: '' },
  instagramUrl: { type: String, default: '' },
  parishPriestName: { type: String, default: 'Rev. Fr. Parish Priest' },
  parishPriestPhoto: { type: String, default: '' },
  parishPriestPhone: { type: String, default: '' },
  parishPriestTitle: { type: String, default: 'Parish Priest / Spiritual Director' },
  patronPhoto: { type: String, default: '' },
  anbiyams: { type: [String], default: ['St. Francis Xavier Anbiyam', 'St. Antony Anbiyam', 'Mother Teresa Anbiyam', 'St. Jude Anbiyam'] },
  // SMS Gateway Configuration
  smsProvider: { type: String, default: 'fast2sms' },
  fast2smsApiKey: { type: String, default: '' },
  twilioAccountSid: { type: String, default: '' },
  twilioAuthToken: { type: String, default: '' },
  twilioPhoneNumber: { type: String, default: '' },
  smsSenderId: { type: String, default: 'FYMOVT' }
}, { timestamps: true });

module.exports = mongoose.models.Settings || mongoose.model('Settings', settingsSchema);

