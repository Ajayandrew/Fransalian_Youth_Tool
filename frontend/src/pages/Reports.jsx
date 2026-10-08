import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart3, Download, FileSpreadsheet, FileText, TrendingUp, Users, CreditCard, CalendarCheck, Sparkles, Wallet, Calendar, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useDataCache } from '../context/DataContext';

export default function Reports() {
  const { hasRole } = useAuth();
  const { settings } = useSettings();
  const { fetchWithCache } = useDataCache();
  const canDownload = hasRole(['Admin', 'Youth Leader', 'Treasurer', 'Secretary']);

  const currentYear = new Date().getFullYear().toString();
  const currentMonthName = new Date().toLocaleString('en-US', { month: 'long' });

  const [filterMode, setFilterMode] = useState('all'); // 'all', 'monthly', 'yearly'
  const [selectedMonth, setSelectedMonth] = useState(currentMonthName);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const [reportsData, setReportsData] = useState({
    members: [],
    incomeList: [],
    expenseList: [],
    subscriptions: [],
    attendance: [],
    events: [],
    secretOfferings: []
  });

  const fetchReports = async () => {
    try {
      const [repRes, evtRes] = await Promise.all([
        fetchWithCache('reports', '/api/reports'),
        fetchWithCache('events', '/api/events')
      ]);

      if (repRes && repRes.reports) {
        setReportsData(prev => ({
          ...prev,
          ...repRes.reports,
          events: evtRes?.events || []
        }));
      }
    } catch (err) {
      console.warn('Fallback reports data');
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const filterByTime = (dateString, monthString) => {
    if (filterMode === 'all') return true;

    if (monthString && typeof monthString === 'string') {
      if (filterMode === 'monthly') {
        const targetMonthStr = `${selectedMonth} ${selectedYear}`.toLowerCase();
        return monthString.toLowerCase().includes(targetMonthStr) ||
               (monthString.toLowerCase().includes(selectedMonth.toLowerCase()) && monthString.includes(selectedYear));
      }
      if (filterMode === 'yearly') {
        return monthString.includes(selectedYear);
      }
    }

    if (!dateString) return filterMode === 'all';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return true;

    const itemYear = d.getFullYear().toString();
    const itemMonth = d.toLocaleString('en-US', { month: 'long' });

    if (filterMode === 'monthly') {
      return itemYear === selectedYear && itemMonth.toLowerCase() === selectedMonth.toLowerCase();
    }
    if (filterMode === 'yearly') {
      return itemYear === selectedYear;
    }
    return true;
  };

  const getFilterLabel = () => {
    if (filterMode === 'monthly') return `${selectedMonth} ${selectedYear}`;
    if (filterMode === 'yearly') return `Year ${selectedYear}`;
    return 'All Time';
  };

  // Filtered Datasets
  const filteredSubscriptions = (reportsData.subscriptions || []).filter(s =>
    filterByTime(s.paymentDate || s.createdAt, s.month)
  );

  const filteredIncome = (reportsData.incomeList || []).filter(i =>
    filterByTime(i.date || i.createdAt)
  );

  const filteredExpense = (reportsData.expenseList || []).filter(e =>
    filterByTime(e.date || e.createdAt)
  );

  const allSecretOfferings = [
    ...(reportsData.secretOfferings || []),
    ...(reportsData.incomeList || [])
      .filter(i => (i.category === 'Meeting Secret Offering' || i.source === 'Meeting Secret Offering') && !((reportsData.secretOfferings || []).some(s => s._id === i._id)))
      .map(i => ({
        _id: i._id,
        title: i.title,
        meetingName: i.title,
        amount: i.amount,
        date: i.date,
        collectedBy: 'Leader',
        createdAt: i.createdAt
      }))
  ];

  const filteredSecretOfferings = allSecretOfferings.filter(s =>
    filterByTime(s.date || s.createdAt)
  );

  const filteredEvents = (reportsData.events || []).filter(evt =>
    filterByTime(evt.date || evt.createdAt)
  );

  const getEventStatus = (e) => {
    if (!e) return 'Upcoming';
    if (e.status === 'Completed') return 'Completed';
    const todayStr = new Date().toISOString().split('T')[0];
    if (e.date && e.date.split('T')[0] < todayStr) return 'Completed';
    return e.status || 'Upcoming';
  };

  const filteredAttendance = (reportsData.attendance || []).filter(a =>
    filterByTime(a.meetingDate || a.date || a.createdAt)
  );

  const filteredMembers = (reportsData.members || []);

  // Dynamic Chart Data calculated from actual user records
  const monthlyFinanceChartData = React.useMemo(() => {
    const monthMap = {};

    // 1. Process General Income entries (excluding Subscriptions & Secret Offerings to avoid double-counting)
    (reportsData.incomeList || [])
      .filter(inc =>
        inc.category !== 'Monthly Subscription' &&
        inc.source !== 'Monthly Subscription' &&
        inc.category !== 'Meeting Secret Offering' &&
        inc.source !== 'Meeting Secret Offering'
      )
      .forEach(inc => {
        const d = new Date(inc.date || inc.createdAt);
        if (!isNaN(d.getTime())) {
          const key = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
          if (!monthMap[key]) monthMap[key] = { month: key, Income: 0, Expense: 0, sortKey: d.getTime() };
          monthMap[key].Income += Number(inc.amount) || 0;
        }
      });

    // 2. Process Secret Offerings
    allSecretOfferings.forEach(sec => {
      const d = new Date(sec.date || sec.createdAt);
      if (!isNaN(d.getTime())) {
        const key = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        if (!monthMap[key]) monthMap[key] = { month: key, Income: 0, Expense: 0, sortKey: d.getTime() };
        monthMap[key].Income += Number(sec.amount) || 0;
      }
    });

    // 3. Process Subscriptions (Paid)
    (reportsData.subscriptions || []).forEach(sub => {
      if ((sub.status || '').toLowerCase() === 'paid') {
        const dateStr = sub.paymentDate || sub.createdAt;
        const d = dateStr ? new Date(dateStr) : new Date();
        const key = sub.month || (!isNaN(d.getTime()) ? d.toLocaleString('en-US', { month: 'short', year: 'numeric' }) : 'Aug 2026');
        if (!monthMap[key]) monthMap[key] = { month: key, Income: 0, Expense: 0, sortKey: !isNaN(d.getTime()) ? d.getTime() : Date.now() };
        monthMap[key].Income += Number(sub.amount) || 50;
      }
    });

    // 4. Process Expense entries
    (reportsData.expenseList || []).forEach(exp => {
      const d = new Date(exp.date || exp.createdAt);
      if (!isNaN(d.getTime())) {
        const key = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
        if (!monthMap[key]) monthMap[key] = { month: key, Income: 0, Expense: 0, sortKey: d.getTime() };
        monthMap[key].Expense += Number(exp.amount) || 0;
      }
    });

    const chartArray = Object.values(monthMap).sort((a, b) => a.sortKey - b.sortKey);

    if (chartArray.length === 0) {
      return [];
    }

    return chartArray;
  }, [reportsData, allSecretOfferings]);

  const zoneDistribution = React.useMemo(() => {
    const counts = {};
    const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#f97316'];

    (reportsData.members || []).forEach(m => {
      const zoneName = m.anbiyamName || m.zone || 'Main Parish';
      counts[zoneName] = (counts[zoneName] || 0) + 1;
    });

    const entries = Object.keys(counts).map((name, idx) => ({
      name,
      value: counts[name],
      color: colors[idx % colors.length]
    }));

    if (entries.length === 0) {
      return [];
    }

    return entries;
  }, [reportsData.members]);

  // Helper to ensure PDF page overflow handling
  const ensurePDFSpace = (doc, currentY, requiredHeight = 40) => {
    if (currentY + requiredHeight > 270) {
      doc.addPage();
      return 20;
    }
    return currentY;
  };

  // 1. Export Master PDF Report
  // 1. Export Master PDF Report (with full Unicode Tamil font rendering support)
  const handleExportPDF = async () => {
    try {
      toast.loading('Generating Master PDF Report with Tamil Unicode support...', { id: 'pdf-toast' });

      // Create off-screen container with Tamil font family
      const reportElement = document.createElement('div');
      reportElement.style.position = 'absolute';
      reportElement.style.left = '-9999px';
      reportElement.style.top = '0';
      reportElement.style.width = '800px';
      reportElement.style.backgroundColor = '#ffffff';
      reportElement.style.padding = '32px';
      reportElement.style.fontFamily = '"Plus Jakarta Sans", "Noto Sans Tamil", sans-serif';
      reportElement.style.color = '#0f172a';

      const memCount = filteredMembers.length;
      const subCollected = (filteredSubscriptions || [])
        .filter(s => (s.status || '').toLowerCase() === 'paid')
        .reduce((s, b) => s + (Number(b.amount) || 0), 0);

      const secretCollected = (filteredSecretOfferings || [])
        .reduce((s, b) => s + (Number(b.amount) || 0), 0);

      const generalIncomeTotal = (filteredIncome || [])
        .filter(i => i.category !== 'Monthly Subscription' && i.source !== 'Monthly Subscription' && i.category !== 'Meeting Secret Offering' && i.source !== 'Meeting Secret Offering')
        .reduce((s, i) => s + (Number(i.amount) || 0), 0);

      const totalInc = generalIncomeTotal + subCollected + secretCollected;
      const totalExp = (filteredExpense || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const netBal = totalInc - totalExp;

      reportElement.innerHTML = `
        <div style="font-family: 'Plus Jakarta Sans', 'Noto Sans Tamil', sans-serif;">
          <!-- Header -->
          <div style="border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px;">
            <h1 style="color: #4f46e5; font-size: 20px; font-weight: 900; margin: 0;">${(settings.youthName || 'FRANSALIAN YOUTH').toUpperCase()} - EXECUTIVE MASTER REPORT</h1>
            <p style="color: #64748b; font-size: 11px; margin-top: 4px;">
              Generated on: ${new Date().toLocaleDateString('en-IN')} | Scope: <strong>${getFilterLabel()}</strong> | ${settings.churchName || 'St. Mary Cathedral Parish'}
            </p>
          </div>

          <!-- Section 1: Executive Summary -->
          <div style="margin-bottom: 24px;">
            <h2 style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 8px;">1. Executive Summary & Financial Overview (${getFilterLabel()})</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
              <thead>
                <tr style="background-color: #4f46e5; color: #ffffff;">
                  <th style="padding: 8px; text-align: left;">Key Indicator / Financial Metric</th>
                  <th style="padding: 8px; text-align: right;">Metric Value (₹ / Count)</th>
                </tr>
              </thead>
              <tbody>
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 6px 8px;">Registered Youth Members Directory Count</td><td style="padding: 6px 8px; text-align: right; font-weight: 700;">${memCount} Active Members</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0; background-color: #f8fafc;"><td style="padding: 6px 8px;">Monthly Subscriptions Dues Collected</td><td style="padding: 6px 8px; text-align: right; font-weight: 700; color: #16a34a;">₹${subCollected.toLocaleString('en-IN')}</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 6px 8px;">Meeting Secret Box Offerings Collected</td><td style="padding: 6px 8px; text-align: right; font-weight: 700; color: #d97706;">₹${secretCollected.toLocaleString('en-IN')}</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0; background-color: #f8fafc;"><td style="padding: 6px 8px;">General Income & Donations Collected</td><td style="padding: 6px 8px; text-align: right; font-weight: 700; color: #2563eb;">₹${generalIncomeTotal.toLocaleString('en-IN')}</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 6px 8px; font-weight: 700;">Overall Realized Total Income (All Sources)</td><td style="padding: 6px 8px; text-align: right; font-weight: 900; color: #16a34a;">₹${totalInc.toLocaleString('en-IN')}</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0; background-color: #f8fafc;"><td style="padding: 6px 8px;">Total Expenditure Logged</td><td style="padding: 6px 8px; text-align: right; font-weight: 700; color: #dc2626;">₹${totalExp.toLocaleString('en-IN')}</td></tr>
                <tr style="background-color: #f1f5f9;"><td style="padding: 8px; font-weight: 800; color: #0f172a;">Net Available Treasury Cash Balance</td><td style="padding: 8px; text-align: right; font-weight: 900; color: #0f172a; font-size: 13px;">₹${netBal.toLocaleString('en-IN')}</td></tr>
              </tbody>
            </table>
          </div>

          <!-- Section 2: Subscriptions Dues Ledger -->
          <div style="margin-bottom: 24px;">
            <h2 style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 8px;">2. Member Subscription Dues Ledger (${getFilterLabel()})</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
              <thead>
                <tr style="background-color: #10b981; color: #ffffff;">
                  <th style="padding: 6px; text-align: left;">Member Name</th>
                  <th style="padding: 6px; text-align: left;">Month</th>
                  <th style="padding: 6px; text-align: right;">Amount</th>
                  <th style="padding: 6px; text-align: center;">Status</th>
                  <th style="padding: 6px; text-align: center;">Mode</th>
                </tr>
              </thead>
              <tbody>
                ${(filteredSubscriptions || []).length > 0 ? (filteredSubscriptions || []).map((s, idx) => `
                  <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                    <td style="padding: 5px 6px; font-weight: 600;">${s.memberName || '-'}</td>
                    <td style="padding: 5px 6px;">${s.month || '-'}</td>
                    <td style="padding: 5px 6px; text-align: right; font-weight: 700;">₹${s.amount || 0}</td>
                    <td style="padding: 5px 6px; text-align: center;">${s.status || '-'}</td>
                    <td style="padding: 5px 6px; text-align: center;">${s.paymentMode || '-'}</td>
                  </tr>
                `).join('') : `
                  <tr><td colspan="5" style="padding: 8px; text-align: center; color: #94a3b8;">No subscription records for period</td></tr>
                `}
              </tbody>
            </table>
          </div>

          <!-- Section 3: Itemized Accounts & Financial Ledger -->
          <div style="margin-bottom: 24px;">
            <h2 style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 8px;">3. Itemized Accounts & Financial Ledger (${getFilterLabel()})</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
              <thead>
                <tr style="background-color: #3b82f6; color: #ffffff;">
                  <th style="padding: 6px; text-align: left;">Type</th>
                  <th style="padding: 6px; text-align: left;">Entry Title</th>
                  <th style="padding: 6px; text-align: right;">Amount</th>
                  <th style="padding: 6px; text-align: left;">Category</th>
                  <th style="padding: 6px; text-align: center;">Date</th>
                  <th style="padding: 6px; text-align: center;">Mode</th>
                </tr>
              </thead>
              <tbody>
                ${[
                  ...(filteredIncome || []).map(i => ({ type: 'Income', title: i.title, amount: i.amount, category: i.category || 'General', date: i.date || '-', mode: i.paymentMode || 'Cash', color: '#16a34a' })),
                  ...(filteredExpense || []).map(e => ({ type: 'Expense', title: e.title, amount: e.amount, category: e.category || 'General', date: e.date || '-', mode: e.paymentMode || 'Cash', color: '#dc2626' }))
                ].length > 0 ? [
                  ...(filteredIncome || []).map(i => ({ type: 'Income', title: i.title, amount: i.amount, category: i.category || 'General', date: i.date || '-', mode: i.paymentMode || 'Cash', color: '#16a34a' })),
                  ...(filteredExpense || []).map(e => ({ type: 'Expense', title: e.title, amount: e.amount, category: e.category || 'General', date: e.date || '-', mode: e.paymentMode || 'Cash', color: '#dc2626' }))
                ].map((item, idx) => `
                  <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                    <td style="padding: 5px 6px; font-weight: 700; color: ${item.color};">${item.type}</td>
                    <td style="padding: 5px 6px; font-weight: 600;">${item.title}</td>
                    <td style="padding: 5px 6px; text-align: right; font-weight: 700;">₹${item.amount}</td>
                    <td style="padding: 5px 6px;">${item.category}</td>
                    <td style="padding: 5px 6px; text-align: center;">${item.date}</td>
                    <td style="padding: 5px 6px; text-align: center;">${item.mode}</td>
                  </tr>
                `).join('') : `
                  <tr><td colspan="6" style="padding: 8px; text-align: center; color: #94a3b8;">No transaction entries logged for period</td></tr>
                `}
              </tbody>
            </table>
          </div>

          <!-- Section 4: Secret Box Offerings -->
          <div style="margin-bottom: 24px;">
            <h2 style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 8px;">4. Meeting Secret Box Offerings Details (${getFilterLabel()})</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
              <thead>
                <tr style="background-color: #d97706; color: #ffffff;">
                  <th style="padding: 6px; text-align: left;">Meeting / Event Title</th>
                  <th style="padding: 6px; text-align: center;">Date</th>
                  <th style="padding: 6px; text-align: right;">Amount</th>
                  <th style="padding: 6px; text-align: left;">Collected By</th>
                  <th style="padding: 6px; text-align: left;">Notes</th>
                </tr>
              </thead>
              <tbody>
                ${(filteredSecretOfferings || []).length > 0 ? (filteredSecretOfferings || []).map((s, idx) => `
                  <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                    <td style="padding: 5px 6px; font-weight: 600;">${s.meetingName || s.title || '-'}</td>
                    <td style="padding: 5px 6px; text-align: center;">${s.date || '-'}</td>
                    <td style="padding: 5px 6px; text-align: right; font-weight: 700; color: #d97706;">₹${s.amount || 0}</td>
                    <td style="padding: 5px 6px;">${s.collectedBy || 'Leader'}</td>
                    <td style="padding: 5px 6px;">${s.notes || '-'}</td>
                  </tr>
                `).join('') : `
                  <tr><td colspan="5" style="padding: 8px; text-align: center; color: #94a3b8;">No secret box offerings logged for period</td></tr>
                `}
              </tbody>
            </table>
          </div>

          <!-- Section 5: Youth Activities & Event Calendar -->
          <div style="margin-bottom: 24px;">
            <h2 style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 8px;">5. Youth Activities & Event Calendar (${getFilterLabel()})</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
              <thead>
                <tr style="background-color: #f43f5e; color: #ffffff;">
                  <th style="padding: 6px; text-align: left;">Event Name</th>
                  <th style="padding: 6px; text-align: center;">Date</th>
                  <th style="padding: 6px; text-align: left;">Venue</th>
                  <th style="padding: 6px; text-align: right;">Budget</th>
                  <th style="padding: 6px; text-align: center;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${(filteredEvents || []).length > 0 ? (filteredEvents || []).map((e, idx) => `
                  <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                    <td style="padding: 5px 6px; font-weight: 600;">${e.eventName || '-'}</td>
                    <td style="padding: 5px 6px; text-align: center;">${e.date || '-'}</td>
                    <td style="padding: 5px 6px;">${e.venue || '-'}</td>
                    <td style="padding: 5px 6px; text-align: right; font-weight: 700;">₹${e.budget || 0}</td>
                    <td style="padding: 5px 6px; text-align: center;">${getEventStatus(e)}</td>
                  </tr>
                `).join('') : `
                  <tr><td colspan="5" style="padding: 8px; text-align: center; color: #94a3b8;">No events scheduled for period</td></tr>
                `}
              </tbody>
            </table>
          </div>

          <!-- Section 6: Youth Attendance Register -->
          <div style="margin-bottom: 24px;">
            <h2 style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 8px;">6. Youth Attendance Register (${getFilterLabel()})</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
              <thead>
                <tr style="background-color: #9333ea; color: #ffffff;">
                  <th style="padding: 6px; text-align: left;">Meeting / Event Title</th>
                  <th style="padding: 6px; text-align: center;">Date</th>
                  <th style="padding: 6px; text-align: center;">Attendance</th>
                  <th style="padding: 6px; text-align: center;">Turnout</th>
                  <th style="padding: 6px; text-align: left;">Notes</th>
                </tr>
              </thead>
              <tbody>
                ${(filteredAttendance || []).length > 0 ? (filteredAttendance || []).map((a, idx) => {
                  const p = a.presentCount || (a.records ? a.records.filter(r => r.status === 'Present').length : 0);
                  const total = a.totalMembers || (a.records ? a.records.length : 0) || 1;
                  const pct = Math.round((p / total) * 100);
                  return `
                    <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                      <td style="padding: 5px 6px; font-weight: 600;">${a.meetingName || a.title || '-'}</td>
                      <td style="padding: 5px 6px; text-align: center;">${a.meetingDate || a.date || '-'}</td>
                      <td style="padding: 5px 6px; text-align: center; font-weight: 700;">${p} / ${total}</td>
                      <td style="padding: 5px 6px; text-align: center; font-weight: 700; color: #9333ea;">${pct}%</td>
                      <td style="padding: 5px 6px;">${a.notes || '-'}</td>
                    </tr>
                  `;
                }).join('') : `
                  <tr><td colspan="5" style="padding: 8px; text-align: center; color: #94a3b8;">No attendance records logged for period</td></tr>
                `}
              </tbody>
            </table>
          </div>

          <!-- Section 7: Youth Members Directory Roster -->
          <div>
            <h2 style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 8px;">7. Youth Members Directory Roster (${filteredMembers.length} Members)</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
              <thead>
                <tr style="background-color: #4f46e5; color: #ffffff;">
                  <th style="padding: 6px; text-align: left;">Member ID</th>
                  <th style="padding: 6px; text-align: left;">Full Name</th>
                  <th style="padding: 6px; text-align: left;">Role</th>
                  <th style="padding: 6px; text-align: left;">Anbiyam / Zone</th>
                  <th style="padding: 6px; text-align: center;">Mobile</th>
                  <th style="padding: 6px; text-align: center;">Status</th>
                </tr>
              </thead>
              <tbody>
                ${(filteredMembers || []).length > 0 ? (filteredMembers || []).map((m, idx) => `
                  <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                    <td style="padding: 5px 6px; font-family: monospace; font-weight: 700;">${m.memberId || '-'}</td>
                    <td style="padding: 5px 6px; font-weight: 700; color: #1e293b;">${m.fullName || '-'}</td>
                    <td style="padding: 5px 6px;">${m.role || 'Youth Member'}</td>
                    <td style="padding: 5px 6px;">${m.anbiyamName || m.zone || '-'}</td>
                    <td style="padding: 5px 6px; text-align: center;">${m.mobileNumber || m.phone || '-'}</td>
                    <td style="padding: 5px 6px; text-align: center;">${m.activeStatus || 'Active'}</td>
                  </tr>
                `).join('') : `
                  <tr><td colspan="6" style="padding: 8px; text-align: center; color: #94a3b8;">No member records found</td></tr>
                `}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.body.appendChild(reportElement);

      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(reportElement, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false
      });

      document.body.removeChild(reportElement);

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }

      pdf.save(`Fransalian_Youth_Master_Executive_Report_${getFilterLabel().replace(/\s+/g, '_')}.pdf`);
      toast.dismiss('pdf-toast');
      toast.success(`Downloaded Master Executive PDF Report with Tamil support for ${getFilterLabel()}!`);
    } catch (err) {
      console.error('[PDF Export Error]:', err);
      toast.dismiss('pdf-toast');
      toast.error('Failed to generate PDF report: ' + err.message);
    }
  };

  // 2. Export Master Excel Workbook (Multi-Sheet Complete Workbook)
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Executive Summary
    const memCount = filteredMembers.length;
    const subCollected = (filteredSubscriptions || [])
      .filter(s => (s.status || '').toLowerCase() === 'paid')
      .reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const secretCollected = (filteredSecretOfferings || [])
      .reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const generalIncomeTotal = (filteredIncome || [])
      .filter(i => i.category !== 'Monthly Subscription' && i.source !== 'Monthly Subscription' && i.category !== 'Meeting Secret Offering' && i.source !== 'Meeting Secret Offering')
      .reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const totalInc = generalIncomeTotal + subCollected + secretCollected;
    const totalExp = (filteredExpense || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const netBal = totalInc - totalExp;

    const summaryData = [
      { 'Executive Key Indicator': 'Reporting Period Filter', 'Value': getFilterLabel() },
      { 'Executive Key Indicator': 'Total Registered Youth Members', 'Value': memCount },
      { 'Executive Key Indicator': 'Monthly Subscriptions Dues Collected (₹)', 'Value': subCollected },
      { 'Executive Key Indicator': 'Meeting Secret Box Offerings Collected (₹)', 'Value': secretCollected },
      { 'Executive Key Indicator': 'General Income & Donations (₹)', 'Value': generalIncomeTotal },
      { 'Executive Key Indicator': 'Overall Realized Income (All Sources Combined ₹)', 'Value': totalInc },
      { 'Executive Key Indicator': 'Total Expenditures Logged (₹)', 'Value': totalExp },
      { 'Executive Key Indicator': 'Net Available Treasury Cash Balance (₹)', 'Value': netBal },
      { 'Executive Key Indicator': 'Report Generated Date', 'Value': new Date().toLocaleDateString('en-IN') }
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');

    // Sheet 2: Subscriptions Dues
    const subData = filteredSubscriptions.map(s => ({
      'Member Name': s.memberName,
      'Month & Year': s.month,
      'Amount (₹)': s.amount || 50,
      'Status': s.status,
      'Payment Date': s.paymentDate || '-',
      'Payment Mode': s.paymentMode || '-'
    }));
    const wsSub = XLSX.utils.json_to_sheet(subData.length > 0 ? subData : [{ 'Status': 'No subscription records' }]);
    XLSX.utils.book_append_sheet(wb, wsSub, 'Subscriptions Dues');

    // Sheet 3: Income Ledger
    const incData = filteredIncome.map(i => ({
      'Type': 'Income',
      'Title': i.title,
      'Amount (₹)': i.amount,
      'Category': i.category || 'General',
      'Date': i.date,
      'Payment Mode': i.paymentMode || 'Cash'
    }));
    const wsInc = XLSX.utils.json_to_sheet(incData.length > 0 ? incData : [{ 'Status': 'No income records' }]);
    XLSX.utils.book_append_sheet(wb, wsInc, 'Income Ledger');

    // Sheet 4: Expense Ledger
    const expData = filteredExpense.map(e => ({
      'Type': 'Expense',
      'Title': e.title,
      'Amount (₹)': e.amount,
      'Category': e.category || 'General',
      'Date': e.date,
      'Payment Mode': e.paymentMode || 'Cash'
    }));
    const wsExp = XLSX.utils.json_to_sheet(expData.length > 0 ? expData : [{ 'Status': 'No expense records' }]);
    XLSX.utils.book_append_sheet(wb, wsExp, 'Expense Ledger');

    // Sheet 5: Secret Box Offerings
    const secData = filteredSecretOfferings.map(s => ({
      'Meeting Name': s.meetingName || s.title,
      'Date': s.date,
      'Amount Collected (₹)': s.amount,
      'Collected By': s.collectedBy || 'Leader',
      'Notes': s.notes || 'Anonymous secret box collection'
    }));
    const wsSec = XLSX.utils.json_to_sheet(secData.length > 0 ? secData : [{ 'Status': 'No secret box offering records' }]);
    XLSX.utils.book_append_sheet(wb, wsSec, 'Secret Box Offerings');

    // Sheet 6: Youth Events Schedule
    const evtData = filteredEvents.map(e => ({
      'Event Name': e.eventName,
      'Category': e.category || 'General',
      'Date': e.date,
      'Time': e.time || '10:00 AM',
      'Venue': e.venue || 'Parish Hall',
      'Budget (₹)': e.budget || 0,
      'Coordinator': e.coordinator || '-',
      'Status': getEventStatus(e)
    }));
    const wsEvents = XLSX.utils.json_to_sheet(evtData.length > 0 ? evtData : [{ 'Status': 'No event records' }]);
    XLSX.utils.book_append_sheet(wb, wsEvents, 'Youth Events');

    // Sheet 7: Attendance Register
    const attSheetData = filteredAttendance.map(a => {
      const p = a.presentCount || (a.records ? a.records.filter(r => r.status === 'Present').length : 0);
      const total = a.totalMembers || (a.records ? a.records.length : 0) || 1;
      const pct = Math.round((p / total) * 100);
      return {
        'Meeting Title': a.meetingName || a.title || 'Youth Meeting',
        'Date': a.meetingDate || a.date,
        'Present Count': p,
        'Total Members': total,
        'Turnout Rate (%)': `${pct}%`,
        'Notes': a.notes || '-'
      };
    });
    const wsAttendance = XLSX.utils.json_to_sheet(attSheetData.length > 0 ? attSheetData : [{ 'Status': 'No attendance records' }]);
    XLSX.utils.book_append_sheet(wb, wsAttendance, 'Attendance Register');

    // Sheet 8: Youth Members Directory
    const memData = filteredMembers.map(m => ({
      'Member ID': m.memberId || 'FY-MEM-001',
      'Full Name': m.fullName,
      'Anbiyam / Zone': m.anbiyamName || m.anbiyam || m.zone || 'Sagaya Madha Anbiyam',
      'Role': m.role || 'Youth Member',
      'Mobile': m.mobileNumber || m.phone || '-',
      'Status': m.activeStatus || 'Active'
    }));
    const wsMembers = XLSX.utils.json_to_sheet(memData.length > 0 ? memData : [{ 'Status': 'No member records' }]);
    XLSX.utils.book_append_sheet(wb, wsMembers, 'Youth Members');

    XLSX.writeFile(wb, `Fransalian_Youth_Complete_Master_Workbook_${getFilterLabel().replace(/\s+/g, '_')}.xlsx`);
    toast.success(`Downloaded Complete Master Excel Workbook for ${getFilterLabel()}!`);
  };

  // 3. Export Subscriptions Dues Only (Specific Excel)
  const handleExportSubscriptionsExcel = () => {
    const wb = XLSX.utils.book_new();
    const subData = filteredSubscriptions.map(s => ({
      'Member Name': s.memberName,
      'Month & Year': s.month,
      'Amount (₹)': s.amount || 50,
      'Status': s.status,
      'Payment Date': s.paymentDate || '-',
      'Payment Mode': s.paymentMode || '-'
    }));

    const wsSub = XLSX.utils.json_to_sheet(subData.length > 0 ? subData : [{ 'Status': `No subscription records for ${getFilterLabel()}` }]);
    XLSX.utils.book_append_sheet(wb, wsSub, 'Monthly Subscriptions');
    XLSX.writeFile(wb, `Fransalian_Youth_Subscriptions_Report_${getFilterLabel().replace(/\s+/g, '_')}.xlsx`);
    toast.success(`Downloaded Subscriptions Dues Report for ${getFilterLabel()}!`);
  };

  // 4. Export Accounts & Finance Only (Specific Excel)
  const handleExportFinanceExcel = () => {
    const wb = XLSX.utils.book_new();
    const incData = filteredIncome.map(i => ({
      'Type': 'Income',
      'Title': i.title,
      'Amount (₹)': i.amount,
      'Category': i.category || 'General',
      'Date': i.date,
      'Payment Mode': i.paymentMode || 'Cash'
    }));

    const expData = filteredExpense.map(e => ({
      'Type': 'Expense',
      'Title': e.title,
      'Amount (₹)': e.amount,
      'Category': e.category || 'General',
      'Date': e.date,
      'Payment Mode': e.paymentMode || 'Cash'
    }));

    const combinedLedger = [...incData, ...expData];
    const wsLedger = XLSX.utils.json_to_sheet(combinedLedger.length > 0 ? combinedLedger : [{ 'Status': `No financial entries for ${getFilterLabel()}` }]);
    XLSX.utils.book_append_sheet(wb, wsLedger, 'Accounts & Finance Ledger');
    XLSX.writeFile(wb, `Fransalian_Youth_Accounts_Finance_Report_${getFilterLabel().replace(/\s+/g, '_')}.xlsx`);
    toast.success(`Downloaded Accounts & Finance Report for ${getFilterLabel()}!`);
  };

  // 5. Export Secret Box Offerings Only (Specific Excel)
  const handleExportSecretOfferingsExcel = () => {
    const wb = XLSX.utils.book_new();
    const secData = filteredSecretOfferings.map(s => ({
      'Meeting Name': s.meetingName || s.title,
      'Date': s.date,
      'Amount Collected (₹)': s.amount,
      'Collected By': s.collectedBy || 'Leader',
      'Notes': s.notes || 'Anonymous secret box collection'
    }));

    const wsSec = XLSX.utils.json_to_sheet(secData.length > 0 ? secData : [{ 'Status': `No secret box offering entries for ${getFilterLabel()}` }]);
    XLSX.utils.book_append_sheet(wb, wsSec, 'Secret Box Offerings');
    XLSX.writeFile(wb, `Fransalian_Youth_Secret_Offerings_Report_${getFilterLabel().replace(/\s+/g, '_')}.xlsx`);
    toast.success(`Downloaded Secret Box Offerings Report for ${getFilterLabel()}!`);
  };

  // 5. Export Events Schedule Only (Specific Excel)
  const handleExportEventsExcel = () => {
    const wb = XLSX.utils.book_new();
    const evtData = filteredEvents.map(e => ({
      'Event Name': e.eventName,
      'Category': e.category || 'General',
      'Date': e.date,
      'Time': e.time || '10:00 AM',
      'Venue': e.venue || 'Parish Hall',
      'Budget (₹)': e.budget || 0,
      'Coordinator': e.coordinator || '-',
      'Status': getEventStatus(e)
    }));

    const wsEvents = XLSX.utils.json_to_sheet(evtData.length > 0 ? evtData : [{ 'Status': `No events scheduled for ${getFilterLabel()}` }]);
    XLSX.utils.book_append_sheet(wb, wsEvents, 'Youth Events Schedule');
    XLSX.writeFile(wb, `Fransalian_Youth_Events_Schedule_Report_${getFilterLabel().replace(/\s+/g, '_')}.xlsx`);
    toast.success(`Downloaded Youth Events Schedule Report for ${getFilterLabel()}!`);
  };

  // 6. Export Attendance Register Only (Specific Excel)
  const handleExportAttendanceExcel = () => {
    const wb = XLSX.utils.book_new();
    const attData = filteredAttendance.map(a => {
      const p = a.presentCount || (a.records ? a.records.filter(r => r.status === 'Present').length : 0);
      const total = a.totalMembers || (a.records ? a.records.length : 0) || 1;
      const pct = Math.round((p / total) * 100);
      return {
        'Meeting / Event Title': a.meetingName || a.title || 'Youth Meeting',
        'Date': a.meetingDate || a.date,
        'Present Count': p,
        'Total Members': total,
        'Turnout Rate (%)': `${pct}%`,
        'Notes / Agenda': a.notes || '-'
      };
    });

    const wsAtt = XLSX.utils.json_to_sheet(attData.length > 0 ? attData : [{ 'Status': `No attendance records for ${getFilterLabel()}` }]);
    XLSX.utils.book_append_sheet(wb, wsAtt, 'Attendance Register');
    XLSX.writeFile(wb, `Fransalian_Youth_Attendance_Report_${getFilterLabel().replace(/\s+/g, '_')}.xlsx`);
    toast.success(`Downloaded Attendance Register Report for ${getFilterLabel()}!`);
  };

  // 6. Export Members Roster Only (Specific Excel)
  const handleExportMembersExcel = () => {
    const wb = XLSX.utils.book_new();
    const memData = filteredMembers.map(m => ({
      'Member ID': m.memberId || 'FY-MEM-001',
      'Full Name': m.fullName,
      'Baptism Name': m.baptismName || '-',
      'Gender': m.gender || '-',
      'Blood Group': m.bloodGroup || 'O+',
      'Anbiyam / Zone': m.anbiyamName || m.anbiyam || m.zone || 'Sagaya Madha Anbiyam',
      'Role': m.role || 'Youth Member',
      'Mobile': m.mobileNumber || m.phone || '-',
      'Status': m.activeStatus || 'Active'
    }));

    const wsMembers = XLSX.utils.json_to_sheet(memData);
    XLSX.utils.book_append_sheet(wb, wsMembers, 'Youth Members Directory');
    XLSX.writeFile(wb, `Fransalian_Youth_Members_Directory_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    toast.success('Downloaded Youth Members Directory Report!');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
              <BarChart3 className="w-6 h-6" />
            </div>
            Analytics & Executive Reports
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Export specific module reports monthly or yearly wise, or download the executive master report.
          </p>
        </div>

        {canDownload && (
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={handleExportPDF}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 transition shadow-md shadow-rose-600/20"
            >
              <FileText className="w-4 h-4" /> Download Master PDF Report
            </button>
            <button
              onClick={handleExportExcel}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 transition shadow-md shadow-emerald-600/20"
            >
              <FileSpreadsheet className="w-4 h-4" /> Download Master Excel Workbook
            </button>
          </div>
        )}
      </div>

      {/* Time & Period Filter Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-black text-slate-700 flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-indigo-600" /> Report Period:
          </span>

          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                filterMode === 'all' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Time
            </button>
            <button
              onClick={() => setFilterMode('monthly')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                filterMode === 'monthly' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Wise
            </button>
            <button
              onClick={() => setFilterMode('yearly')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                filterMode === 'yearly' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Yearly Wise
            </button>
          </div>

          {filterMode === 'monthly' && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 shadow-xs focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          )}

          {(filterMode === 'monthly' || filterMode === 'yearly') && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 shadow-xs focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {['2024', '2025', '2026', '2027', '2028'].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}
        </div>

        <div>
          <span className="px-3.5 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" /> Active Scope: <strong>{getFilterLabel()}</strong>
          </span>
        </div>
      </div>

      {/* Module Direct Report Download Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900">Subscriptions Report</h3>
              <p className="text-[11px] font-medium text-slate-500">Paid & Unpaid dues breakdown</p>
            </div>
          </div>
          {canDownload && (
            <button
              onClick={handleExportSubscriptionsExcel}
              className="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Subscriptions Report (.xlsx)
            </button>
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900">Accounts & Ledger Report</h3>
              <p className="text-[11px] font-medium text-slate-500">Income, Expenses & Treasury</p>
            </div>
          </div>
          {canDownload && (
            <button
              onClick={handleExportFinanceExcel}
              className="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Finance Report (.xlsx)
            </button>
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-50 text-amber-600">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900">Secret Box Offerings</h3>
              <p className="text-[11px] font-medium text-slate-500">Anonymous box collections</p>
            </div>
          </div>
          {canDownload && (
            <button
              onClick={handleExportSecretOfferingsExcel}
              className="w-full py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Secret Offerings (.xlsx)
            </button>
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-purple-50 text-purple-600">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900">Events Schedule Report</h3>
              <p className="text-[11px] font-medium text-slate-500">Activities, Venues & Budgets</p>
            </div>
          </div>
          {canDownload && (
            <button
              onClick={handleExportEventsExcel}
              className="w-full py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Events Report (.xlsx)
            </button>
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-teal-50 text-teal-600">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900">Attendance Register</h3>
              <p className="text-[11px] font-medium text-slate-500">Meeting attendance & turnout</p>
            </div>
          </div>
          {canDownload && (
            <button
              onClick={handleExportAttendanceExcel}
              className="w-full py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Attendance Report (.xlsx)
            </button>
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-blue-50 text-blue-600">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900">Members Directory Report</h3>
              <p className="text-[11px] font-medium text-slate-500">Youth Roster & Contact Info</p>
            </div>
          </div>
          {canDownload && (
            <button
              onClick={handleExportMembersExcel}
              className="w-full py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Members Report (.xlsx)
            </button>
          )}
        </div>
      </div>

      {/* Executive Financial Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {(() => {
          const subCollected = (filteredSubscriptions || [])
            .filter(s => (s.status || '').toLowerCase() === 'paid')
            .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

          const secretCollected = (filteredSecretOfferings || [])
            .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

          const generalIncomeTotal = (filteredIncome || [])
            .filter(i =>
              i.category !== 'Monthly Subscription' &&
              i.source !== 'Monthly Subscription' &&
              i.category !== 'Meeting Secret Offering' &&
              i.source !== 'Meeting Secret Offering'
            )
            .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

          const totalCombinedIncome = generalIncomeTotal + subCollected + secretCollected;
          const totalExp = (filteredExpense || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
          const netBal = totalCombinedIncome - totalExp;

          return (
            <>
              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Income ({getFilterLabel()})</p>
                <p className="text-xl font-black text-emerald-600">
                  ₹{totalCombinedIncome.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-slate-400 font-semibold">Includes Subscriptions + Secret Box</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Monthly Subscriptions</p>
                <p className="text-xl font-black text-indigo-600">
                  ₹{subCollected.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-indigo-400 font-semibold">Paid Dues</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Secret Box Offerings</p>
                <p className="text-xl font-black text-amber-600">
                  ₹{secretCollected.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-amber-500 font-semibold">Anonymous Box Collections</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Expenditure</p>
                <p className="text-xl font-black text-rose-600">
                  ₹{totalExp.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-rose-400 font-semibold">Expense Vouchers</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Net Treasury Balance</p>
                <p className="text-xl font-black text-slate-900">
                  ₹{netBal.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-slate-400 font-semibold">Net Parish Balance</p>
              </div>
            </>
          );
        })()}
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Income vs Expense Bar Chart */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900">Financial Growth (Income vs Expense)</h3>
            <span className="text-[10px] font-bold text-indigo-600 uppercase bg-indigo-50 px-2.5 py-1 rounded-md">{getFilterLabel()}</span>
          </div>

          <div className="h-64 flex items-center justify-center">
            {monthlyFinanceChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyFinanceChartData}>
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Expense" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-semibold">
                No financial transaction entries logged for this period
              </div>
            )}
          </div>
        </div>

        {/* Member Zone Distribution Pie Chart */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900">Parish Youth Zone Distribution</h3>
            <span className="text-[10px] font-bold text-emerald-600 uppercase bg-emerald-50 px-2.5 py-1 rounded-md">{zoneDistribution.length} Anbiyams</span>
          </div>

          <div className="h-64 flex items-center justify-center">
            {zoneDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={zoneDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {zoneDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-semibold">
                No youth member records available for zone distribution
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
