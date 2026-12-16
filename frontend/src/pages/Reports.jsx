import React, { useState, useEffect } from 'react';
import { BarChart3, Download, FileSpreadsheet, FileText, Users, CreditCard, CalendarCheck, Sparkles, Wallet, Calendar, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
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

  const ZONE_3D_PALETTE = [
    { id: 'zone3d_0', light: '#818cf8', base: '#4f46e5', dark: '#312e81', color: '#4f46e5' }, // Indigo
    { id: 'zone3d_1', light: '#34d399', base: '#10b981', dark: '#065f46', color: '#10b981' }, // Emerald
    { id: 'zone3d_2', light: '#fbbf24', base: '#f59e0b', dark: '#78350f', color: '#f59e0b' }, // Amber
    { id: 'zone3d_3', light: '#f472b6', base: '#ec4899', dark: '#831843', color: '#ec4899' }, // Pink
    { id: 'zone3d_4', light: '#a78bfa', base: '#8b5cf6', dark: '#4c1d95', color: '#8b5cf6' }, // Purple
    { id: 'zone3d_5', light: '#22d3ee', base: '#06b6d4', dark: '#155e75', color: '#06b6d4' }, // Cyan
    { id: 'zone3d_6', light: '#fb923c', base: '#f97316', dark: '#7c2d12', color: '#f97316' }, // Orange
  ];

  const zoneDistribution = React.useMemo(() => {
    const counts = {};

    (reportsData.members || []).forEach(m => {
      const zoneName = m.anbiyamName || m.zone || 'Main Parish';
      counts[zoneName] = (counts[zoneName] || 0) + 1;
    });

    const total = Object.values(counts).reduce((s, c) => s + c, 0) || 1;

    const entries = Object.keys(counts).map((name, idx) => {
      const p = ZONE_3D_PALETTE[idx % ZONE_3D_PALETTE.length];
      const count = counts[name];
      return {
        name,
        value: count,
        color: p.color,
        lightColor: p.light,
        darkColor: p.dark,
        gradId: p.id,
        percent: Math.round((count / total) * 100)
      };
    }).sort((a, b) => b.value - a.value);

    return entries;
  }, [reportsData.members]);

  const totalZoneMembers = React.useMemo(() => {
    return zoneDistribution.reduce((acc, curr) => acc + curr.value, 0);
  }, [zoneDistribution]);

  // 1. Export Master PDF Report (with full Unicode Tamil font rendering & clean page-by-page pagination)
  const handleExportPDF = async () => {
    try {
      toast.loading('Generating Master PDF Report with Tamil Unicode support...', { id: 'pdf-toast' });

      // All-time totals for the true current treasury available balance
      const allTimeSubCollected = (reportsData.subscriptions || [])
        .filter(s => (s.status || '').toLowerCase() === 'paid')
        .reduce((s, b) => s + (Number(b.amount) || 0), 0);

      const allTimeSecretCollected = allSecretOfferings
        .reduce((s, b) => s + (Number(b.amount) || 0), 0);

      const allTimeGeneralIncome = (reportsData.incomeList || [])
        .filter(i => i.category !== 'Monthly Subscription' && i.source !== 'Monthly Subscription' && i.category !== 'Meeting Secret Offering' && i.source !== 'Meeting Secret Offering')
        .reduce((s, i) => s + (Number(i.amount) || 0), 0);

      const allTimeTotalInc = allTimeGeneralIncome + allTimeSubCollected + allTimeSecretCollected;
      const allTimeTotalExp = (reportsData.expenseList || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const availableCurrentBalance = allTimeTotalInc - allTimeTotalExp;

      // Period filtered totals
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

      // Prepare sections for dynamic page-aware PDF layout (prevents same-page "Continued" splits)
      const sections = [];

      // Section 1: Executive Summary & Financial Overview
      const isPeriodFiltered = filterMode !== 'all';
      const summaryBlockHtml = `
        <div style="font-family: 'Plus Jakarta Sans', 'Noto Sans Tamil', sans-serif;">
          <h2 style="font-size: 13px; font-weight: 800; color: #1e293b; margin: 0 0 8px 0; border-left: 3px solid #4f46e5; padding-left: 8px;">
            1. Executive Summary & Financial Overview (${getFilterLabel()})
          </h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 10.5px;">
            <thead>
              <tr style="background-color: #4f46e5; color: #ffffff;">
                <th style="padding: 6px 8px; text-align: left;">Key Indicator / Financial Metric</th>
                <th style="padding: 6px 8px; text-align: right;">Metric Value (₹ / Count)</th>
              </tr>
            </thead>
            <tbody>
              <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 5px 8px;">Registered Youth Members Directory Count</td><td style="padding: 5px 8px; text-align: right; font-weight: 700;">${memCount} Active Members</td></tr>
              <tr style="border-bottom: 1px solid #e2e8f0; background-color: #f8fafc;"><td style="padding: 5px 8px;">Monthly Subscriptions Collected (${getFilterLabel()})</td><td style="padding: 5px 8px; text-align: right; font-weight: 700; color: #16a34a;">₹${subCollected.toLocaleString('en-IN')}</td></tr>
              <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 5px 8px;">Meeting Secret Box Offerings (${getFilterLabel()})</td><td style="padding: 5px 8px; text-align: right; font-weight: 700; color: #d97706;">₹${secretCollected.toLocaleString('en-IN')}</td></tr>
              <tr style="border-bottom: 1px solid #e2e8f0; background-color: #f8fafc;"><td style="padding: 5px 8px;">General Income & Donations (${getFilterLabel()})</td><td style="padding: 5px 8px; text-align: right; font-weight: 700; color: #2563eb;">₹${generalIncomeTotal.toLocaleString('en-IN')}</td></tr>
              <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 5px 8px; font-weight: 700;">Total Income Logged (${getFilterLabel()})</td><td style="padding: 5px 8px; text-align: right; font-weight: 900; color: #16a34a;">₹${totalInc.toLocaleString('en-IN')}</td></tr>
              <tr style="border-bottom: 1px solid #e2e8f0; background-color: #f8fafc;"><td style="padding: 5px 8px;">Total Expenditure Logged (${getFilterLabel()})</td><td style="padding: 5px 8px; text-align: right; font-weight: 700; color: #dc2626;">₹${totalExp.toLocaleString('en-IN')}</td></tr>
              ${isPeriodFiltered ? `
                <tr style="border-bottom: 1px solid #cbd5e1; background-color: #f1f5f9;">
                  <td style="padding: 6px 8px; font-weight: 800; color: #334155;">Period Net Cashflow / Savings (${getFilterLabel()})</td>
                  <td style="padding: 6px 8px; text-align: right; font-weight: 800; color: ${netBal >= 0 ? '#16a34a' : '#dc2626'};">₹${netBal.toLocaleString('en-IN')}</td>
                </tr>
              ` : ''}
              <tr style="background-color: #eff6ff; border-top: 2px solid #3b82f6;">
                <td style="padding: 7px 8px; font-weight: 900; color: #1e3a8a; font-size: 11px;">Available Current Balance (Treasury Total)</td>
                <td style="padding: 7px 8px; text-align: right; font-weight: 900; color: #1d4ed8; font-size: 12.5px;">₹${availableCurrentBalance.toLocaleString('en-IN')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
      sections.push({ type: 'block', id: 'summary', html: summaryBlockHtml });

      const buildSectionHtml = ({ sectionNumber, headerColor, columns, titleText, rowsHtml }) => `
        <div style="font-family: 'Plus Jakarta Sans', 'Noto Sans Tamil', sans-serif;">
          <h2 style="font-size: 13px; font-weight: 800; color: #1e293b; margin: 0 0 8px 0; border-left: 3px solid ${headerColor}; padding-left: 8px;">
            ${titleText}
          </h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 9.5px;">
            <thead>
              <tr style="background-color: ${headerColor}; color: #ffffff;">
                ${columns.map(col => `<th style="padding: 5px 6px; text-align: ${col.align || 'left'}; width: ${col.width || 'auto'};">${col.label}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      `;

      // Helper to register table sections for dynamic page-break splitting
      const chunkTable = (sectionConfig) => {
        const { sectionTitle, sectionNumber, headerColor, columns, data, emptyMessage } = sectionConfig;
        if (!data || data.length === 0) {
          sections.push({
            type: 'block',
            id: `${sectionNumber}_empty`,
            html: buildSectionHtml({
              sectionNumber,
              headerColor,
              columns,
              titleText: `${sectionNumber}. ${sectionTitle} (${getFilterLabel()})`,
              rowsHtml: `<tr><td colspan="${columns.length}" style="padding: 10px; text-align: center; color: #94a3b8; font-style: italic;">${emptyMessage}</td></tr>`
            })
          });
          return;
        }
        sections.push({ type: 'table', ...sectionConfig });
      };

      // Section 2: Subscriptions Ledger
      chunkTable({
        sectionNumber: '2',
        sectionTitle: 'Member Subscription Dues Ledger',
        headerColor: '#10b981',
        columns: [
          { label: 'Member Name', width: '30%' },
          { label: 'Month', width: '22%' },
          { label: 'Amount', align: 'right', width: '16%' },
          { label: 'Status', align: 'center', width: '16%' },
          { label: 'Mode', align: 'center', width: '16%' }
        ],
        data: filteredSubscriptions,
        emptyMessage: 'No subscription records found for this period',
        renderRow: (s, idx) => `
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            <td style="padding: 4.5px 6px; font-weight: 600;">${s.memberName || '-'}</td>
            <td style="padding: 4.5px 6px;">${s.month || '-'}</td>
            <td style="padding: 4.5px 6px; text-align: right; font-weight: 700;">₹${s.amount || 0}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${s.status || '-'}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${s.paymentMode || '-'}</td>
          </tr>
        `
      });

      // Section 3: Itemized Accounts & Financial Ledger
      const combinedLedger = [
        ...(filteredIncome || []).map(i => ({ type: 'Income', title: i.title, amount: i.amount, category: i.category || 'General', date: i.date || '-', mode: i.paymentMode || 'Cash', color: '#16a34a' })),
        ...(filteredExpense || []).map(e => ({ type: 'Expense', title: e.title, amount: e.amount, category: e.category || 'General', date: e.date || '-', mode: e.paymentMode || 'Cash', color: '#dc2626' }))
      ];
      chunkTable({
        sectionNumber: '3',
        sectionTitle: 'Itemized Accounts & Financial Ledger',
        headerColor: '#3b82f6',
        columns: [
          { label: 'Type', width: '14%' },
          { label: 'Entry Title', width: '32%' },
          { label: 'Amount', align: 'right', width: '16%' },
          { label: 'Category', width: '18%' },
          { label: 'Date', align: 'center', width: '10%' },
          { label: 'Mode', align: 'center', width: '10%' }
        ],
        data: combinedLedger,
        emptyMessage: 'No transaction entries logged for this period',
        renderRow: (item, idx) => `
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            <td style="padding: 4.5px 6px; font-weight: 700; color: ${item.color};">${item.type}</td>
            <td style="padding: 4.5px 6px; font-weight: 600;">${item.title}</td>
            <td style="padding: 4.5px 6px; text-align: right; font-weight: 700;">₹${item.amount}</td>
            <td style="padding: 4.5px 6px;">${item.category}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${item.date}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${item.mode}</td>
          </tr>
        `
      });

      // Section 4: Secret Box Offerings Details
      chunkTable({
        sectionNumber: '4',
        sectionTitle: 'Meeting Secret Box Offerings Details',
        headerColor: '#d97706',
        columns: [
          { label: 'Meeting / Event Title', width: '36%' },
          { label: 'Date', align: 'center', width: '16%' },
          { label: 'Amount', align: 'right', width: '16%' },
          { label: 'Collected By', width: '16%' },
          { label: 'Notes', width: '16%' }
        ],
        data: filteredSecretOfferings,
        emptyMessage: 'No secret box offerings logged for this period',
        renderRow: (s, idx) => `
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            <td style="padding: 4.5px 6px; font-weight: 600;">${s.meetingName || s.title || '-'}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${s.date || '-'}</td>
            <td style="padding: 4.5px 6px; text-align: right; font-weight: 700; color: #d97706;">₹${s.amount || 0}</td>
            <td style="padding: 4.5px 6px;">${s.collectedBy || 'Leader'}</td>
            <td style="padding: 4.5px 6px;">${s.notes || '-'}</td>
          </tr>
        `
      });

      // Section 5: Youth Activities & Event Calendar
      chunkTable({
        sectionNumber: '5',
        sectionTitle: 'Youth Activities & Event Calendar',
        headerColor: '#f43f5e',
        columns: [
          { label: 'Event Name', width: '32%' },
          { label: 'Date', align: 'center', width: '16%' },
          { label: 'Venue', width: '22%' },
          { label: 'Budget', align: 'right', width: '15%' },
          { label: 'Status', align: 'center', width: '15%' }
        ],
        data: filteredEvents,
        emptyMessage: 'No events scheduled for this period',
        renderRow: (e, idx) => `
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            <td style="padding: 4.5px 6px; font-weight: 600;">${e.eventName || '-'}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${e.date || '-'}</td>
            <td style="padding: 4.5px 6px;">${e.venue || '-'}</td>
            <td style="padding: 4.5px 6px; text-align: right; font-weight: 700;">₹${e.budget || 0}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${getEventStatus(e)}</td>
          </tr>
        `
      });

      // Section 6: Youth Attendance Register
      chunkTable({
        sectionNumber: '6',
        sectionTitle: 'Youth Attendance Register',
        headerColor: '#9333ea',
        columns: [
          { label: 'Meeting / Event Title', width: '35%' },
          { label: 'Date', align: 'center', width: '16%' },
          { label: 'Attendance', align: 'center', width: '17%' },
          { label: 'Turnout', align: 'center', width: '14%' },
          { label: 'Notes', width: '18%' }
        ],
        data: filteredAttendance,
        emptyMessage: 'No attendance records logged for this period',
        renderRow: (a, idx) => {
          const p = a.presentCount || (a.records ? a.records.filter(r => r.status === 'Present').length : 0);
          const total = a.totalMembers || (a.records ? a.records.length : 0) || 1;
          const pct = Math.round((p / total) * 100);
          return `
            <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
              <td style="padding: 4.5px 6px; font-weight: 600;">${a.meetingName || a.title || '-'}</td>
              <td style="padding: 4.5px 6px; text-align: center;">${a.meetingDate || a.date || '-'}</td>
              <td style="padding: 4.5px 6px; text-align: center; font-weight: 700;">${p} / ${total}</td>
              <td style="padding: 4.5px 6px; text-align: center; font-weight: 700; color: #9333ea;">${pct}%</td>
              <td style="padding: 4.5px 6px;">${a.notes || '-'}</td>
            </tr>
          `;
        }
      });

      // Section 7: Youth Members Directory
      chunkTable({
        sectionNumber: '7',
        sectionTitle: 'Youth Members Directory Roster',
        headerColor: '#4f46e5',
        columns: [
          { label: 'Member ID', width: '16%' },
          { label: 'Full Name', width: '26%' },
          { label: 'Role', width: '18%' },
          { label: 'Anbiyam / Zone', width: '22%' },
          { label: 'Mobile', align: 'center', width: '18%' }
        ],
        data: filteredMembers,
        emptyMessage: 'No member records found',
        renderRow: (m, idx) => `
          <tr style="border-bottom: 1px solid #e2e8f0; background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            <td style="padding: 4.5px 6px; font-family: monospace; font-weight: 700;">${m.memberId || '-'}</td>
            <td style="padding: 4.5px 6px; font-weight: 700; color: #1e293b;">${m.fullName || '-'}</td>
            <td style="padding: 4.5px 6px;">${m.role || 'Youth Member'}</td>
            <td style="padding: 4.5px 6px;">${m.anbiyamName || m.zone || '-'}</td>
            <td style="padding: 4.5px 6px; text-align: center;">${m.mobileNumber || m.phone || '-'}</td>
          </tr>
        `
      });

      // Measure block & row heights in a hidden staging container (width 736px = 800px page - 64px padding)
      const staging = document.createElement('div');
      staging.style.position = 'fixed';
      staging.style.left = '-9999px';
      staging.style.top = '0';
      staging.style.width = '736px';
      staging.style.visibility = 'hidden';
      staging.style.fontFamily = '"Plus Jakarta Sans", "Noto Sans Tamil", sans-serif';
      staging.style.boxSizing = 'border-box';
      document.body.appendChild(staging);

      const measuredSections = [];
      for (const sec of sections) {
        const temp = document.createElement('div');
        if (sec.type === 'block') {
          temp.innerHTML = sec.html;
          staging.appendChild(temp);
          measuredSections.push({ ...sec, height: temp.offsetHeight });
          staging.removeChild(temp);
        } else {
          const allRows = sec.data.map((row, idx) => sec.renderRow(row, idx));
          temp.innerHTML = buildSectionHtml({
            sectionNumber: sec.sectionNumber,
            headerColor: sec.headerColor,
            columns: sec.columns,
            titleText: `${sec.sectionNumber}. ${sec.sectionTitle} (${getFilterLabel()} - ${sec.data.length} records)`,
            rowsHtml: allRows.join('')
          });
          staging.appendChild(temp);
          const h2El = temp.querySelector('h2');
          const theadEl = temp.querySelector('thead');
          const tbodyEl = temp.querySelector('tbody');
          const headerOverhead = (h2El ? h2El.offsetHeight + 8 : 24) + (theadEl ? theadEl.offsetHeight : 26) + 2;
          const rowHeights = Array.from(tbodyEl ? tbodyEl.children : []).map(tr => tr.offsetHeight);
          staging.removeChild(temp);
          measuredSections.push({ ...sec, allRows, headerOverhead, rowHeights });
        }
      }
      document.body.removeChild(staging);

      // Paginate sections into clean A4 pages, splitting tables strictly at actual page boundaries
      // A4 at 800px width has height ~1131px. With padding (52px) and footer (30px):
      // Page 1 header takes ~85px -> max content height ~930px
      // Continuation pages running header takes ~36px -> max content height ~980px
      const pages = [];
      let currentPage = [];
      let currentHeight = 0;
      let maxLimit = 930;

      const startNewPage = () => {
        if (currentPage.length > 0) {
          pages.push(currentPage);
        }
        currentPage = [];
        currentHeight = 0;
        maxLimit = 980;
      };

      for (const sec of measuredSections) {
        if (sec.type === 'block') {
          const gap = currentPage.length > 0 ? 14 : 0;
          if (currentPage.length > 0 && (currentHeight + gap + sec.height > maxLimit)) {
            startNewPage();
          }
          currentPage.push({ id: sec.id, html: sec.html });
          currentHeight += (currentPage.length > 1 ? 14 : 0) + sec.height;
          continue;
        }

        // Split table rows across pages only when remaining page height is exhausted
        const totalRows = sec.allRows.length;
        const slices = [];
        let rowIdx = 0;

        while (rowIdx < totalRows) {
          const gap = currentPage.length > 0 ? 14 : 0;
          const available = maxLimit - currentHeight - gap;
          const minRowCount = Math.min(2, totalRows - rowIdx);
          let minNeeded = sec.headerOverhead;
          for (let r = 0; r < minRowCount; r++) {
            minNeeded += (sec.rowHeights[rowIdx + r] || 24);
          }

          if (currentPage.length > 0 && available < minNeeded) {
            startNewPage();
            continue;
          }

          let used = sec.headerOverhead;
          const startIdx = rowIdx;
          while (rowIdx < totalRows && (used + (sec.rowHeights[rowIdx] || 24) <= (maxLimit - currentHeight - (currentPage.length > 0 ? 14 : 0)) || rowIdx === startIdx)) {
            used += (sec.rowHeights[rowIdx] || 24);
            rowIdx++;
          }

          const pageTarget = pages.length;
          slices.push({ pageIndex: pageTarget, startIdx, endIdx: rowIdx });
          currentPage.push({ id: `${sec.sectionNumber}_part_${slices.length - 1}`, html: '' });
          currentHeight += (currentPage.length > 1 ? 14 : 0) + used;

          if (rowIdx < totalRows) {
            startNewPage();
          }
        }

        // Populate HTML with accurate Part X/Y labels only when the section actually spans multiple pages
        const totalParts = slices.length;
        slices.forEach((sl, partIdx) => {
          const titleText = partIdx === 0
            ? `${sec.sectionNumber}. ${sec.sectionTitle} (${getFilterLabel()} - ${totalRows} records)`
            : `${sec.sectionNumber}. ${sec.sectionTitle} (Continued - Part ${partIdx + 1}/${totalParts})`;
          const html = buildSectionHtml({
            sectionNumber: sec.sectionNumber,
            headerColor: sec.headerColor,
            columns: sec.columns,
            titleText,
            rowsHtml: sec.allRows.slice(sl.startIdx, sl.endIdx).join('')
          });
          const targetPage = sl.pageIndex < pages.length ? pages[sl.pageIndex] : currentPage;
          const blockSlot = targetPage.find(b => b.id === `${sec.sectionNumber}_part_${partIdx}`);
          if (blockSlot) blockSlot.html = html;
        });
      }

      if (currentPage.length > 0) {
        pages.push(currentPage);
      }

      const totalPages = pages.length;
      const html2canvas = (await import('html2canvas')).default;
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      for (let pIdx = 0; pIdx < totalPages; pIdx++) {
        const pageBlocks = pages[pIdx];
        const isFirstPage = pIdx === 0;

        const pageEl = document.createElement('div');
        pageEl.style.position = 'fixed';
        pageEl.style.left = '-9999px';
        pageEl.style.top = '0';
        pageEl.style.width = '800px';
        pageEl.style.height = '1131px';
        pageEl.style.boxSizing = 'border-box';
        pageEl.style.padding = '26px 32px';
        pageEl.style.backgroundColor = '#ffffff';
        pageEl.style.display = 'flex';
        pageEl.style.flexDirection = 'column';
        pageEl.style.justifyContent = 'space-between';
        pageEl.style.overflow = 'hidden';
        pageEl.style.fontFamily = '"Plus Jakarta Sans", "Noto Sans Tamil", sans-serif';

        pageEl.innerHTML = `
          <div>
            ${isFirstPage ? `
              <!-- Master Header (First Page) -->
              <div style="border-bottom: 2.5px solid #4f46e5; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start;">
                <div>
                  <h1 style="color: #4f46e5; font-size: 18px; font-weight: 900; margin: 0; letter-spacing: -0.5px;">
                    ${(settings.youthName || 'FRANSALIAN YOUTH').toUpperCase()} - EXECUTIVE MASTER REPORT
                  </h1>
                  <p style="color: #64748b; font-size: 11px; margin-top: 3px;">
                    ${settings.churchName || 'St. Mary Cathedral Parish'} • Generated on ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <div style="text-align: right;">
                  <span style="display: inline-block; background-color: #eef2ff; color: #4338ca; border: 1.5px solid #c7d2fe; padding: 4px 10px; border-radius: 9999px; font-size: 10.5px; font-weight: 800;">
                    Scope: ${getFilterLabel()}
                  </span>
                </div>
              </div>
            ` : `
              <!-- Running Header (Page 2+) -->
              <div style="border-bottom: 1.5px solid #cbd5e1; padding-bottom: 6px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <span style="color: #4f46e5; font-size: 11.5px; font-weight: 800;">
                    ${(settings.youthName || 'FRANSALIAN YOUTH').toUpperCase()}
                  </span>
                  <span style="color: #94a3b8; font-size: 10.5px; margin: 0 6px;">•</span>
                  <span style="color: #475569; font-size: 10.5px; font-weight: 600;">Executive Master Report</span>
                </div>
                <span style="background-color: #f1f5f9; color: #475569; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 700;">
                  Scope: ${getFilterLabel()}
                </span>
              </div>
            `}

            <!-- Page Section Blocks -->
            <div style="display: flex; flex-direction: column; gap: 14px;">
              ${pageBlocks.map(b => b.html).join('')}
            </div>
          </div>

          <!-- Clean Footer with Page Number -->
          <div style="border-top: 1px solid #e2e8f0; padding-top: 6px; margin-top: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 9px; color: #94a3b8;">
            <span>${settings.churchName || 'St. Mary Cathedral Parish'} • Fransalian Youth Ministry</span>
            <span style="font-weight: 600; color: #64748b;">CONFIDENTIAL • OFFICIAL CHURCH ARCHIVE</span>
            <span style="font-weight: 800; color: #4f46e5;">Page ${pIdx + 1} of ${totalPages}</span>
          </div>
        `;

        document.body.appendChild(pageEl);

        const canvas = await html2canvas(pageEl, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false
        });

        document.body.removeChild(pageEl);

        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        if (pIdx > 0) {
          pdf.addPage();
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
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

    // All-time available balance
    const allTimeSub = (reportsData.subscriptions || [])
      .filter(s => (s.status || '').toLowerCase() === 'paid')
      .reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const allTimeSec = allSecretOfferings
      .reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const allTimeGen = (reportsData.incomeList || [])
      .filter(i => i.category !== 'Monthly Subscription' && i.source !== 'Monthly Subscription' && i.category !== 'Meeting Secret Offering' && i.source !== 'Meeting Secret Offering')
      .reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const availableCurrentBalance = (allTimeGen + allTimeSub + allTimeSec) - (reportsData.expenseList || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);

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
      { 'Executive Key Indicator': `Monthly Subscriptions Dues Collected (${getFilterLabel()}) (₹)`, 'Value': subCollected },
      { 'Executive Key Indicator': `Meeting Secret Box Offerings Collected (${getFilterLabel()}) (₹)`, 'Value': secretCollected },
      { 'Executive Key Indicator': `General Income & Donations (${getFilterLabel()}) (₹)`, 'Value': generalIncomeTotal },
      { 'Executive Key Indicator': `Total Realized Income (${getFilterLabel()}) (₹)`, 'Value': totalInc },
      { 'Executive Key Indicator': `Total Expenditures Logged (${getFilterLabel()}) (₹)`, 'Value': totalExp },
      { 'Executive Key Indicator': `Period Net Cashflow / Savings (${getFilterLabel()}) (₹)`, 'Value': netBal },
      { 'Executive Key Indicator': 'Available Current Balance (Total Treasury Balance ₹)', 'Value': availableCurrentBalance },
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

          // All-time available balance across all transactions
          const allTimeSub = (reportsData.subscriptions || [])
            .filter(s => (s.status || '').toLowerCase() === 'paid')
            .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
          const allTimeSec = allSecretOfferings.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
          const allTimeGen = (reportsData.incomeList || [])
            .filter(i =>
              i.category !== 'Monthly Subscription' &&
              i.source !== 'Monthly Subscription' &&
              i.category !== 'Meeting Secret Offering' &&
              i.source !== 'Meeting Secret Offering'
            )
            .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
          const availableCurrentBalance = (allTimeGen + allTimeSub + allTimeSec) - (reportsData.expenseList || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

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
                <p className="text-[10px] text-indigo-400 font-semibold">Paid Dues ({getFilterLabel()})</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Secret Box Offerings</p>
                <p className="text-xl font-black text-amber-600">
                  ₹{secretCollected.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-amber-500 font-semibold">Anonymous Box ({getFilterLabel()})</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Expenditure</p>
                <p className="text-xl font-black text-rose-600">
                  ₹{totalExp.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-rose-400 font-semibold">Expense Vouchers ({getFilterLabel()})</p>
              </div>

              <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Available Current Balance</p>
                <p className="text-xl font-black text-slate-900">
                  ₹{availableCurrentBalance.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-slate-400 font-semibold">
                  {filterMode !== 'all' ? `Period Net: ${netBal >= 0 ? '+' : ''}₹${netBal.toLocaleString('en-IN')}` : 'Total Parish Treasury Balance'}
                </p>
              </div>
            </>
          );
        })()}
      </div>

      {/* Analytics Charts Grid - 3D Styled & Clean Layout Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Income vs Expense 3D Bar Chart */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shadow-xs"></span>
                Financial Growth & Cashflow (3D Ledger)
              </h3>
              <p className="text-[11px] font-medium text-slate-500">Comparative income vs expenditure across months</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-xs"></span> Income
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-black border border-rose-200">
                <span className="w-2 h-2 rounded-full bg-rose-500 shadow-xs"></span> Expense
              </span>
            </div>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {monthlyFinanceChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyFinanceChartData}
                  margin={{ top: 20, right: 15, left: -5, bottom: 15 }}
                >
                  <defs>
                    {/* 3D Depth Filter */}
                    <filter id="bar3DDepth" x="-20%" y="-10%" width="140%" height="130%">
                      <feDropShadow dx="3" dy="6" stdDeviation="3.5" floodColor="#0f172a" floodOpacity="0.20" />
                    </filter>
                    {/* 3D Cylindrical Income Gradient */}
                    <linearGradient id="income3DGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#6ee7b7" />
                      <stop offset="35%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#047857" />
                    </linearGradient>
                    {/* 3D Cylindrical Expense Gradient */}
                    <linearGradient id="expense3DGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fda4af" />
                      <stop offset="35%" stopColor="#f43f5e" />
                      <stop offset="100%" stopColor="#9f1239" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="month"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                    dy={6}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `₹${Number(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        const inc = payload.find(p => p.dataKey === 'Income')?.value || 0;
                        const exp = payload.find(p => p.dataKey === 'Expense')?.value || 0;
                        const net = inc - exp;
                        return (
                          <div className="bg-slate-900/95 backdrop-blur-md text-white p-3 rounded-2xl shadow-2xl border border-slate-700/60 min-w-[170px] space-y-2">
                            <div className="flex items-center justify-between border-b border-slate-700/60 pb-1.5">
                              <span className="text-xs font-black text-indigo-300">{label}</span>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/30 text-indigo-200">Summary</span>
                            </div>
                            <div className="space-y-1 text-xs">
                              <div className="flex justify-between items-center">
                                <span className="text-slate-300 flex items-center gap-1.5 font-medium">
                                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Income:
                                </span>
                                <span className="font-bold text-emerald-400">₹{inc.toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-slate-300 flex items-center gap-1.5 font-medium">
                                  <span className="w-2 h-2 rounded-full bg-rose-400"></span> Expense:
                                </span>
                                <span className="font-bold text-rose-400">₹{exp.toLocaleString('en-IN')}</span>
                              </div>
                              <div className="pt-1.5 border-t border-slate-700/60 flex justify-between items-center">
                                <span className="text-slate-400 font-medium">Net Flow:</span>
                                <span className={net >= 0 ? 'font-black text-emerald-300' : 'font-black text-rose-400'}>
                                  {net >= 0 ? '+' : ''}₹{net.toLocaleString('en-IN')}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar
                    dataKey="Income"
                    name="Income"
                    fill="url(#income3DGrad)"
                    filter="url(#bar3DDepth)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={38}
                  />
                  <Bar
                    dataKey="Expense"
                    name="Expense"
                    fill="url(#expense3DGrad)"
                    filter="url(#bar3DDepth)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={38}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-slate-400 text-xs font-semibold">
                No financial transaction entries logged for this period
              </div>
            )}
          </div>
        </div>

        {/* Member Zone Distribution 3D Donut & Clean Layout Analysis */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shadow-xs"></span>
                Parish Youth Zone Distribution (3D Analysis)
              </h3>
              <p className="text-[11px] font-medium text-slate-500">Active membership breakdown across parish anbiyams</p>
            </div>
            <span className="text-[10px] font-extrabold text-emerald-700 uppercase bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              {zoneDistribution.length} Anbiyams
            </span>
          </div>

          {zoneDistribution.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              {/* 3D Donut Chart Container with Center Badge */}
              <div className="sm:col-span-6 relative flex items-center justify-center h-64">
                <svg width="0" height="0" className="absolute">
                  <defs>
                    {/* 3D Donut Drop Shadow Filter */}
                    <filter id="donut3DDepth" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow dx="3" dy="8" stdDeviation="5" floodColor="#0f172a" floodOpacity="0.22" />
                    </filter>
                    {/* 3D Gradients for Each Slice */}
                    {ZONE_3D_PALETTE.map((p) => (
                      <linearGradient key={p.id} id={p.id} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={p.light} />
                        <stop offset="45%" stopColor={p.base} />
                        <stop offset="100%" stopColor={p.dark} />
                      </linearGradient>
                    ))}
                  </defs>
                </svg>

                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload;
                          return (
                            <div className="bg-slate-900/95 backdrop-blur-md text-white p-3 rounded-2xl shadow-2xl border border-slate-700/60 min-w-[150px] space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: item.color }}></span>
                                <span className="font-black text-xs text-slate-100">{item.name}</span>
                              </div>
                              <div className="pt-1 border-t border-slate-700/60 flex justify-between text-xs">
                                <span className="text-slate-400">Members:</span>
                                <span className="font-extrabold text-white">{item.value}</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-slate-400">Share:</span>
                                <span className="font-extrabold text-indigo-300">{item.percent}%</span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Pie
                      data={zoneDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={3.5}
                      filter="url(#donut3DDepth)"
                      animationDuration={900}
                    >
                      {zoneDistribution.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={`url(#${entry.gradId})`}
                          stroke="#ffffff"
                          strokeWidth={2}
                          className="transition-transform duration-300 cursor-pointer"
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>

                {/* Floating 3D Center Badge */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total</span>
                  <span className="text-2xl font-black text-slate-900 leading-none">{totalZoneMembers}</span>
                  <span className="text-[9.5px] font-bold text-indigo-600 mt-0.5">Members</span>
                </div>
              </div>

              {/* Clean Roster Analysis - No Overlapping Labels, Full Points Visible */}
              <div className="sm:col-span-6 max-h-64 overflow-y-auto pr-1 space-y-2">
                {zoneDistribution.map((z, idx) => (
                  <div
                    key={z.name}
                    className="p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100/90 border border-slate-200/80 transition flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shadow-xs shrink-0"
                          style={{ backgroundColor: z.color }}
                        ></span>
                        <span className="text-xs font-bold text-slate-800 truncate" title={z.name}>
                          {z.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-black text-slate-900">{z.value}</span>
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                          {z.percent}%
                        </span>
                      </div>
                    </div>
                    {/* Visual 3D Progress Track */}
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${Math.max(z.percent, 4)}%`,
                          background: `linear-gradient(90deg, ${z.lightColor}, ${z.color})`
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs font-semibold">
              No youth member records available for zone distribution
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
