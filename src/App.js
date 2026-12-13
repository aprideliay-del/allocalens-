import React, { useState, useEffect, useMemo, useRef } from 'react';

/* =========================================================
   CONSTANTS, UTILS, DATASET ATTRIBUTES
   ========================================================= */
const CAP = 40;
const r1 = (n) => Math.round(n * 10) / 10;
const pct = (h) => Math.round((h / CAP) * 100);
const util = (e) => pct(e.hours);
const initials = (n) => n.split(' ').filter(Boolean).map((s) => s[0]).join('').slice(0, 2).toUpperCase();
const fmt = (n) => new Intl.NumberFormat('en-US').format(n);
const nowStr = () => new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Revised Status Thresholds (100% = 40h/week hard capacity)
const allocStatusP = (u) => (u > 100 ? 'reassign' : u < 70 ? 'sub' : 'optimal');
const allocStatus = (e) => allocStatusP(util(e));

const STATUS_META = {
  optimal: {
    label: 'Optimal',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    icon: 'check',
    hex: '#059669',
    bar: 'bg-emerald-600',
    range: '70%–100% (28–40h/week) • Healthy balanced capacity',
    policy: 'Balanced workload within the 40h weekly limit. Eligible for new tasks only if sufficient spare headroom remains.',
  },
  sub: {
    label: 'Suboptimal',
    cls: 'bg-amber-50 text-amber-800 border-amber-300',
    icon: 'info',
    hex: '#d97706',
    bar: 'bg-amber-500',
    range: 'Below 70% (<28h/week) • Under-utilized capacity',
    policy: 'Significant spare capacity available. Prioritized to absorb new or reassigned tasks.',
  },
  reassign: {
    label: 'Requires Reassignment',
    cls: 'bg-red-50 text-red-800 border-red-300',
    icon: 'alert',
    hex: '#dc2626',
    bar: 'bg-red-600',
    range: 'Above 100% (>40h/week) • Overloaded (workload must be reduced)',
    policy: 'Exceeds 40h weekly limit. Active tasks must be reduced/reallocated, and employee is blocked from new assignments.',
  },
};

const SKILL_LEVEL_META = {
  High: { rank: 3, cls: 'bg-indigo-50 text-indigo-800 border-indigo-300', desc: 'Advanced proficiency (suitable for High, Medium, and Low complexity tasks)' },
  Medium: { rank: 2, cls: 'bg-sky-50 text-sky-800 border-sky-300', desc: 'Intermediate proficiency (suitable for Medium and Low complexity tasks)' },
  Low: { rank: 1, cls: 'bg-slate-100 text-slate-700 border-slate-300', desc: 'Foundational proficiency (suitable for Low complexity tasks)' },
};

const PRIORITY_META = {
  Critical: 'bg-red-50 text-red-800 border-red-300',
  High: 'bg-orange-50 text-orange-800 border-orange-300',
  Medium: 'bg-sky-50 text-sky-800 border-sky-300',
  Low: 'bg-slate-100 text-slate-700 border-slate-300',
};
const TASK_STATUS_META = {
  'Needs Candidates': 'bg-amber-50 text-amber-800 border-amber-300',
  'In Progress': 'bg-blue-50 text-blue-800 border-blue-300',
};
const REC_STATUS_META = {
  Pending: 'bg-sky-50 text-sky-800 border-sky-300',
  Accepted: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  Dismissed: 'bg-slate-100 text-slate-700 border-slate-300',
  Superseded: 'bg-slate-100 text-slate-700 border-slate-300',
};

// Employee records aligned with actual dataset attributes (Skill Level Tier, Department, Tenure, Weekly Hours)
const initialEmployees = [
  { id: 'EMP-8842', name: 'Elena Vance', title: 'Senior Software Engineer', dept: 'Engineering', pod: 'Platform Infrastructure', location: 'San Francisco (Remote)', tenure: 5, hours: 30, skillLevel: 'High' },
  { id: 'EMP-7710', name: 'Marcus Chen', title: 'Staff Systems Architect', dept: 'Engineering', pod: 'Platform Infrastructure', location: 'Singapore', tenure: 8, hours: 34, skillLevel: 'High' },
  { id: 'EMP-6403', name: 'Lucas Moreau', title: 'Backend Engineer', dept: 'Engineering', pod: 'Core Services', location: 'Paris', tenure: 3, hours: 19, skillLevel: 'Medium' },
  { id: 'EMP-5521', name: 'David Kim', title: 'Lead Frontend Engineer', dept: 'Engineering', pod: 'Platform Infrastructure', location: 'Seoul', tenure: 6, hours: 46, skillLevel: 'Medium' },
  { id: 'EMP-5102', name: 'Alex Rivera', title: 'Software Engineer', dept: 'Engineering', pod: 'Identity', location: 'Austin', tenure: 2, hours: 36, skillLevel: 'Low' },
  { id: 'EMP-3302', name: 'Omar Haddad', title: 'Backend Engineer', dept: 'Engineering', pod: 'Billing', location: 'Dubai', tenure: 4, hours: 45, skillLevel: 'Medium' },
  { id: 'EMP-4890', name: 'Priya Nair', title: 'Product Manager', dept: 'Product', pod: 'Growth', location: 'Bengaluru', tenure: 5, hours: 32, skillLevel: 'High' },
  { id: 'EMP-2985', name: 'Julia Becker', title: 'Product Analyst', dept: 'Product', pod: 'Growth', location: 'Berlin', tenure: 2, hours: 22, skillLevel: 'Medium' },
  { id: 'EMP-4377', name: 'Sofia Almeida', title: 'UX Designer', dept: 'UX', pod: 'Design Systems', location: 'Lisbon', tenure: 3, hours: 28, skillLevel: 'High' },
  { id: 'EMP-3664', name: 'Hana Tanaka', title: 'UX Researcher', dept: 'UX', pod: 'Design Systems', location: 'Tokyo', tenure: 2, hours: 20, skillLevel: 'Medium' },
  { id: 'EMP-3921', name: 'Rahmat Hidayat', title: 'DevOps Engineer', dept: 'Operations', pod: 'Reliability', location: 'Jakarta', tenure: 5, hours: 42, skillLevel: 'High' },
  { id: 'EMP-2610', name: 'Ben Okafor', title: 'Site Reliability Engineer', dept: 'Operations', pod: 'Reliability', location: 'Lagos', tenure: 4, hours: 26, skillLevel: 'Medium' },
];
const DEPTS = ['Engineering', 'Product', 'UX', 'Operations'];

const initialTasks = [
  { id: 'TSK-203', name: 'Project Planning Dashboard', desc: 'Planning & analytics dashboard module for Product Managers', dept: 'Product', complexity: 'High', priority: 'High', hours: 20, weekly: 5, status: 'Needs Candidates', assignedId: null },
  { id: 'TSK-802', name: 'Database System Migration', desc: 'Refactor core schema & multi-region database replication', dept: 'Engineering', complexity: 'High', priority: 'Critical', hours: 40, weekly: 6, status: 'In Progress', assignedId: 'EMP-5521' },
  { id: 'TSK-741', name: 'Enterprise Multi-Tenant Auth', desc: 'Identity federation and SSO lifecycle integration hooks', dept: 'Engineering', complexity: 'High', priority: 'High', hours: 32, weekly: 2, status: 'In Progress', assignedId: 'EMP-5102' },
  { id: 'TSK-689', name: 'Realtime Analytics Pipeline Webhook', desc: 'Connect streaming cluster events to data warehouse', dept: 'Engineering', complexity: 'Medium', priority: 'Medium', hours: 24, weekly: 6, status: 'Needs Candidates', assignedId: null },
  { id: 'TSK-650', name: 'API Gateway Schema Consolidation', desc: 'Combine billing, auth, and user service subgraphs', dept: 'Engineering', complexity: 'High', priority: 'High', hours: 45, weekly: 8, status: 'In Progress', assignedId: 'EMP-7710' },
  { id: 'TSK-512', name: 'CI/CD Pipeline Cache Optimization', desc: 'Distributed build runner caching and reliability tuning', dept: 'Operations', complexity: 'Low', priority: 'Low', hours: 16, weekly: 4, status: 'In Progress', assignedId: 'EMP-3921' },
  { id: 'TSK-715', name: 'Billing Service Hardening', desc: 'Index review, load stabilization & query optimization', dept: 'Engineering', complexity: 'Medium', priority: 'High', hours: 36, weekly: 8, status: 'In Progress', assignedId: 'EMP-3302' },
  { id: 'TSK-403', name: 'Cache Cluster Memory Sharding', desc: 'Memory allocation tuning and eviction policy setup', dept: 'Operations', complexity: 'Medium', priority: 'Medium', hours: 20, weekly: 5, status: 'Needs Candidates', assignedId: null },
  { id: 'TSK-330', name: 'Design System Accessibility Audit', desc: 'Component contrast verification and usability testing', dept: 'UX', complexity: 'Medium', priority: 'Medium', hours: 28, weekly: 6, status: 'Needs Candidates', assignedId: null },
];

const initialTriage = [
  { taskId: 'TSK-802', kind: 'overcapacity', currentId: 'EMP-5521', proposedId: 'EMP-8842', reason: 'Current assignee (David Kim, 115%) exceeds the 40h weekly capacity limit and requires workload reduction. Elena Vance (75% load, High skill level) has sufficient spare hours and meets the High task complexity.' },
  { taskId: 'TSK-741', kind: 'skillgap', currentId: 'EMP-5102', proposedId: 'EMP-7710', reason: 'Task requires High complexity execution, whereas current assignee (Alex Rivera) is classified at Low skill level. Marcus Chen holds a High skill level in Engineering with remaining capacity.' },
  { taskId: 'TSK-715', kind: 'overcapacity', currentId: 'EMP-3302', proposedId: 'EMP-6403', reason: 'Current assignee (Omar Haddad, 113%) is overloaded and must have tasks reduced. Lucas Moreau (48% load, Medium skill level) is under-utilized with 21h/week of spare capacity.' },
  { taskId: 'TSK-512', kind: 'overcapacity', currentId: 'EMP-3921', proposedId: 'EMP-2610', reason: 'Current assignee (Rahmat Hidayat, 105%) exceeds 100% weekly capacity. Ben Okafor (65% load, Medium skill level) in Operations has 14h/week available.' },
];

const initialRecs = [
  { id: 'REC-1', impact: 'High', type: 'Workload Reduction', taskId: 'TSK-802', toId: 'EMP-8842', status: 'Pending' },
  { id: 'REC-2', impact: 'High', type: 'Skill Level Alignment', taskId: 'TSK-741', toId: 'EMP-7710', status: 'Pending' },
  { id: 'REC-3', impact: 'Medium', type: 'Workload Reduction', taskId: 'TSK-715', toId: 'EMP-6403', status: 'Pending' },
  { id: 'REC-4', impact: 'Medium', type: 'Workload Reduction', taskId: 'TSK-512', toId: 'EMP-2610', status: 'Pending' },
];

/* =========================================================
   ELIGIBILITY & REALISTIC SUITABILITY SCORING
   ========================================================= */
// Exclude overloaded staff (>= 40h) and staff whose post-assignment load would exceed 40h
const isEligibleCandidate = (task, emp) => {
  if (!task || !emp) return false;
  if (emp.id === task.assignedId) return false;
  if (emp.hours >= CAP || allocStatus(emp) === 'reassign') return false;
  if (emp.hours + task.weekly > CAP) return false;
  return true;
};

// Realistic scoring based strictly on dataset attributes:
// 1. Skill Level Tier vs Task Complexity (40%)
// 2. Remaining Spare Capacity / Headroom (40%) - prioritizes employees with larger free hours over those near 90-95%
// 3. Department Alignment & Experience Tenure (20%)
const skillFitScore = (emp, task) => {
  const empRank = SKILL_LEVEL_META[emp.skillLevel]?.rank ?? 1;
  const reqRank = SKILL_LEVEL_META[task.complexity]?.rank ?? 2;
  if (empRank > reqRank) return 100;
  if (empRank === reqRank) return 90;
  if (empRank === reqRank - 1) return 50;
  return 20;
};

const headroomScore = (emp, task) => {
  const currentSpare = Math.max(0, CAP - emp.hours);
  const postSpare = Math.max(0, CAP - (emp.hours + task.weekly));
  // Weighted average of current spare hours and post-assignment spare hours against a 24h benchmark
  const weightedSpare = currentSpare * 0.4 + postSpare * 0.6;
  return Math.min(100, Math.round((weightedSpare / 24) * 100));
};

const deptTenureScore = (emp, task) => {
  const deptPts = emp.dept === task.dept ? 85 : 30;
  const tenurePts = Math.min(15, emp.tenure * 2);
  return deptPts + tenurePts;
};

const matchScore = (task, emp) => {
  const sFit = skillFitScore(emp, task);
  const hFit = headroomScore(emp, task);
  const dFit = deptTenureScore(emp, task);
  return Math.round(sFit * 0.4 + hFit * 0.4 + dFit * 0.2);
};

const baselineFor = (task, toId, employees) => {
  const cur = employees.find((e) => e.id === task.assignedId);
  if (cur && cur.id !== toId) return cur;
  return employees
    .filter((e) => e.id !== toId && isEligibleCandidate(task, e))
    .map((e) => ({ e, s: matchScore(task, e) }))
    .sort((a, b) => b.s - a.s)[0]?.e;
};

const triageView = (item, employees, tasks) => {
  const task = tasks.find((t) => t.id === item.taskId);
  const cur = employees.find((e) => e.id === item.currentId);
  const prop = employees.find((e) => e.id === item.proposedId);
  if (!task || !cur || !prop) return null;
  return {
    task, cur, prop,
    score: matchScore(task, prop),
    curSkill: skillFitScore(cur, task),
    propSkill: skillFitScore(prop, task),
    trigger: item.kind === 'overcapacity'
      ? `Overloaded (${util(cur)}%) — Reduce Load`
      : `Skill Mismatch (${cur.skillLevel} vs ${task.complexity})`,
  };
};

/* =========================================================
   MENU & ROUTING
   ========================================================= */
const MENUS = {
  hr: [
    { group: 'CORE', items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
      { id: 'employees', label: 'Employees', icon: 'users' },
      { id: 'tasks', label: 'Tasks', icon: 'tasks' },
    ] },
    { group: 'DECISION SUPPORT', items: [
      { id: 'analysis', label: 'Allocation Analysis', icon: 'chart' },
      { id: 'status', label: 'Allocation Status', icon: 'clock' },
      { id: 'recommendations', label: 'Recommendations', icon: 'bolt' },
      { id: 'compare', label: 'Compare Candidates', icon: 'compare' },
    ] },
  ],
  pm: [
    { group: 'PROJECT OPERATIONS', items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
      { id: 'tasks', label: 'Tasks', icon: 'tasks' },
      { id: 'candidates', label: 'Candidates', icon: 'users' },
    ] },
  ],
};
const findMenu = (role, page) => {
  for (const g of MENUS[role]) for (const it of g.items) if (it.id === page) return { group: g.group, item: it };
  return null;
};
const parseHash = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
const navigate = (to) => { window.location.hash = '/' + to; };

/* =========================================================
   UI KIT
   ========================================================= */
const ICONS = {
  dashboard: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  tasks: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>,
  chart: <><path d="M18 20V10" /><path d="M12 20V4" /><path d="M6 20v-6" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  bolt: <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />,
  compare: <><path d="M16 3h5v5" /><path d="M8 3H3v5" /><path d="M21 3l-7 7" /><path d="M3 3l7 7" /><path d="M16 21h5v-5" /><path d="M8 21H3v-5" /><path d="M21 21l-7-7" /><path d="M3 21l7-7" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>,
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,
  menu: <><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></>,
  eye: <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></>,
  check: <polyline points="20 6 9 17 4 12" />,
  alert: <><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  info: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>,
  x: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  chevL: <polyline points="15 18 9 12 15 6" />,
  chevR: <polyline points="9 18 15 12 9 6" />,
  arrowLeft: <><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></>,
  mail: <><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /><polyline points="22,6 12,13 2,6" /></>,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  layers: <><path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" /></>,
};
const Icon = ({ name, className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
);

const btn = (kind = 'primary', size = 'md') =>
  `inline-flex items-center justify-center gap-2 rounded-lg font-bold transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'} ${{
    primary: 'bg-slate-900 text-white hover:bg-slate-700',
    secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-100',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'text-slate-700 hover:bg-slate-100',
  }[kind]}`;
const inputCls = 'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-800';

const Card = ({ className = '', id, children }) => (
  <div id={id} className={`bg-white rounded-xl border border-slate-300 shadow-sm min-w-0 ${className}`}>{children}</div>
);

const Badge = ({ cls, icon, children }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border whitespace-nowrap ${cls}`}>
    {icon && <Icon name={icon} className="w-3.5 h-3.5" />}{children}
  </span>
);
const StatusBadge = ({ s }) => <Badge cls={STATUS_META[s].cls} icon={STATUS_META[s].icon}>{STATUS_META[s].label}</Badge>;
const SkillBadge = ({ level }) => <Badge cls={SKILL_LEVEL_META[level]?.cls || SKILL_LEVEL_META.Low.cls}>{level} Skill</Badge>;
const PriorityBadge = ({ p }) => <Badge cls={PRIORITY_META[p]}>{p === 'Critical' ? '▲▲ ' : p === 'High' ? '▲ ' : p === 'Low' ? '▼ ' : '● '}{p}</Badge>;

const Bar = ({ value, max = 100, color = 'bg-slate-800', mark }) => (
  <div className="relative w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin="0" aria-valuemax={max}>
    <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
    {mark != null && <div className="absolute top-0 bottom-0 w-0.5 bg-slate-900" style={{ left: `${(mark / max) * 100}%` }} />}
  </div>
);
const UtilBar = ({ value, status }) => <Bar value={value} max={120} mark={100} color={STATUS_META[status].bar} />;

const StackBar = ({ parts, total }) => (
  <div className="flex w-full h-2.5 rounded-full overflow-hidden bg-slate-100 border border-slate-200">
    {parts.map((p) => p.value > 0 && (
      <div key={p.key} className={STATUS_META[p.key].bar} style={{ width: `${(p.value / (total || 1)) * 100}%` }} title={`${STATUS_META[p.key].label}: ${fmt(p.value)}`} />
    ))}
  </div>
);

const Avatar = ({ name, size = 'w-9 h-9', dark = true }) => (
  <div className={`${size} rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${dark ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-800 border border-slate-300'}`}>{initials(name)}</div>
);

const PageHeader = ({ title, desc, actions }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 break-words">{title}</h1>
      {desc && <p className="text-sm text-slate-600 mt-1 max-w-3xl">{desc}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

const StatusLegendCard = () => (
  <Card className="p-4 bg-slate-50/70">
    <div className="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2.5">Allocation Status Definitions & Action Rules (40h/Week Standard)</div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
      {['sub', 'optimal', 'reassign'].map((k) => (
        <div key={k} className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge s={k} />
            <span className="font-bold text-slate-700">{k === 'sub' ? '< 70%' : k === 'optimal' ? '70%–100%' : '> 100%'}</span>
          </div>
          <p className="text-slate-600 leading-relaxed">{STATUS_META[k].policy}</p>
        </div>
      ))}
    </div>
  </Card>
);

const StatCard = ({ label, value, unit, note, icon }) => (
  <Card className="p-4 flex flex-col">
    <div className="flex items-start justify-between gap-2">
      <span className="text-xs font-extrabold text-slate-600 uppercase tracking-wider">{label}</span>
      <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0"><Icon name={icon} /></span>
    </div>
    <div className="mt-2 flex items-baseline gap-2 flex-wrap">
      <span className="text-2xl xl:text-3xl font-extrabold text-slate-900 tabular-nums break-all">{value}</span>
      {unit && <span className="text-sm font-bold text-slate-600">{unit}</span>}
    </div>
    {note && <div className="text-xs text-slate-600 font-medium mt-1.5 space-y-1.5">{note}</div>}
  </Card>
);

const Empty = ({ children }) => <div className="py-10 px-4 text-center text-sm font-semibold text-slate-500">{children}</div>;

function usePaged(items, initialSize = 5, label = 'items') {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialSize);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const cur = Math.min(page, pages);
  return {
    slice: items.slice((cur - 1) * pageSize, cur * pageSize),
    reset: () => setPage(1),
    pagerProps: { page: cur, setPage, total: items.length, pageSize, setPageSize: (n) => { setPageSize(n); setPage(1); }, label },
  };
}
function Pager({ page, setPage, total, pageSize, setPageSize, label }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-700">
      <div>Showing <b className="text-slate-900">{fmt(from)}–{fmt(to)}</b> of <b className="text-slate-900">{fmt(total)}</b> {label}</div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">Rows
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="border border-slate-300 rounded-md px-2 py-1 bg-white text-sm">
            {[5, 10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-1.5">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className={btn('secondary', 'sm')}><Icon name="chevL" />Prev</button>
          <span className="px-2 font-bold text-slate-900">{fmt(page)} / {fmt(pages)}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className={btn('secondary', 'sm')}>Next<Icon name="chevR" /></button>
        </div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children, footer, size = 'md', z = 'z-50' }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  const w = { md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return (
    <div className={`fixed inset-0 ${z} bg-slate-900/60 flex items-center justify-center p-4`} onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" className={`bg-white rounded-2xl w-full ${w} max-h-[90vh] flex flex-col shadow-2xl border border-slate-300`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-slate-500 hover:text-slate-900 cursor-pointer"><Icon name="x" className="w-5 h-5" /></button>
        </div>
        <div className="p-5 overflow-y-auto text-sm text-slate-700">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

function ConfirmDialog({ cfg, onClose }) {
  if (!cfg) return null;
  return (
    <Modal z="z-[70]" title={cfg.title} onClose={onClose} footer={<>
      {!cfg.hideCancel && <button className={btn('secondary')} onClick={onClose}>Cancel</button>}
      <button className={btn(cfg.tone === 'danger' ? 'danger' : 'primary')} onClick={() => { onClose(); cfg.onConfirm && cfg.onConfirm(); }}>{cfg.confirmLabel || 'OK'}</button>
    </>}>
      {cfg.body}
    </Modal>
  );
}

function NotificationsModal({ items, onClose }) {
  return (
    <Modal title="Notifications" onClose={onClose} footer={<button className={btn('secondary')} onClick={onClose}>Close</button>}>
      {items.length === 0 ? <Empty>No new notifications.</Empty> : (
        <ul className="divide-y divide-slate-200 -my-2">
          {items.map((n) => (
            <li key={n.key} className="py-3 flex items-start gap-3">
              <span className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${n.cls}`}><Icon name={n.icon} /></span>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-slate-900 break-words">{n.title}</div>
                <div className="text-xs text-slate-600 break-words">{n.desc}</div>
                {n.time && <div className="text-xs text-slate-400 mt-0.5">{n.time}</div>}
              </div>
              {n.onOpen && <button className={btn('secondary', 'sm')} onClick={() => { onClose(); n.onOpen(); }}>{n.actionLabel}</button>}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function Toast({ toast, onClose }) {
  if (!toast) return null;
  const m = {
    success: { cls: 'bg-emerald-50 border-emerald-500 text-emerald-900', icon: 'check' },
    error: { cls: 'bg-red-50 border-red-500 text-red-900', icon: 'alert' },
    info: { cls: 'bg-sky-50 border-sky-500 text-sky-900', icon: 'info' },
  }[toast.type];
  return (
    <div className="fixed top-4 inset-x-0 z-[100] flex justify-center px-4 pointer-events-none">
      <div role="status" className={`pointer-events-auto flex items-start gap-3 w-full max-w-lg px-5 py-4 rounded-xl border-2 shadow-2xl ${m.cls}`}>
        <Icon name={m.icon} className="w-5 h-5 mt-0.5 shrink-0" />
        <p className="flex-1 text-sm font-semibold break-words">{toast.msg}</p>
        <button onClick={onClose} aria-label="Dismiss notification" className="cursor-pointer"><Icon name="x" /></button>
      </div>
    </div>
  );
}

function Donut({ segments, total }) {
  const R = 15.9155;
  let offset = 0;
  return (
    <svg viewBox="0 0 36 36" className="w-36 h-36 -rotate-90" role="img" aria-label="Allocation distribution">
      <circle cx="18" cy="18" r={R} fill="none" stroke="#e2e8f0" strokeWidth="4" />
      {segments.map((s) => {
        const p = total ? (s.value / total) * 100 : 0;
        const el = <circle key={s.key} cx="18" cy="18" r={R} fill="none" stroke={s.hex} strokeWidth="4" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={-offset} />;
        offset += p;
        return el;
      })}
    </svg>
  );
}

/* =========================================================
   LOGIN
   ========================================================= */
function LoginPage({ onLogin, onForgot }) {
  const [role, setRole] = useState('hr');
  const [email, setEmail] = useState('elena.rostova@enterprise.allocalens.io');
  const [password, setPassword] = useState('password123');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});

  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!email) er.email = 'Email is required.';
    else if (!emailOk(email)) er.email = 'Invalid email format.';
    if (!password) er.password = 'Password is required.';
    else if (password.length < 6) er.password = 'Password must be at least 6 characters.';
    setErrors(er);
    if (Object.keys(er).length) return;
    onLogin(role, email);
  };

  const RoleBtn = ({ id, title, sub }) => (
    <button type="button" onClick={() => setRole(id)} aria-pressed={role === id}
      className={`p-3 rounded-xl text-left transition cursor-pointer border-2 ${role === id ? 'bg-white border-slate-900 shadow-sm' : 'bg-slate-50 border-slate-300 hover:bg-white'}`}>
      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Icon name={id === 'hr' ? 'users' : 'tasks'} className="w-4 h-4" />{title}
        {role === id && <Icon name="check" className="w-4 h-4 ml-auto" />}
      </div>
      <div className="text-xs text-slate-600 font-semibold mt-0.5">{sub}</div>
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="px-6 py-4 bg-white border-b border-slate-200 flex items-center gap-2.5">
        <div className="w-8 h-8 bg-slate-900 rounded-xl flex items-center justify-center text-white"><Icon name="layers" className="w-5 h-5" /></div>
        <span className="font-extrabold tracking-wider text-slate-900">ALLOCALENS</span>
      </header>
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-extrabold text-slate-900">ALLOCALENS</h1>
          <p className="text-sm text-slate-600 mt-1">Role-Based Resource Allocation & Decision Support System</p>
        </div>
        <div className="w-full max-w-md bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-md">
          <h2 className="text-xl font-bold text-slate-900 text-center">Sign in to your account</h2>
          <p className="text-sm text-slate-600 text-center mt-1 mb-5">Choose your role, then enter your credentials</p>

          <p className="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">Select role workspace</p>
          <div className="grid grid-cols-2 gap-3 mb-5">
            <RoleBtn id="hr" title="HR / Manager" sub="Executive View" />
            <RoleBtn id="pm" title="Project Manager" sub="PM Portal" />
          </div>

          <form className="space-y-4" onSubmit={submit} noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-bold text-slate-700 mb-1">Work Email Address</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-500"><Icon name="mail" /></span>
                <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputCls} pl-10`} />
              </div>
              {errors.email && <p className="text-xs font-semibold text-red-700 mt-1">{errors.email}</p>}
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="pw" className="text-sm font-bold text-slate-700">Password</label>
                <button type="button" onClick={() => onForgot(email)} className="text-xs font-bold text-slate-900 hover:underline cursor-pointer">Forgot password?</button>
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-500"><Icon name="lock" /></span>
                <input id="pw" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} pl-10 pr-11`} />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-slate-900 cursor-pointer">
                  <Icon name={show ? 'eyeOff' : 'eye'} className="w-5 h-5" />
                </button>
              </div>
              {errors.password && <p className="text-xs font-semibold text-red-700 mt-1">{errors.password}</p>}
            </div>
            <button type="submit" className={`${btn('primary')} w-full py-3`}>Sign In</button>
          </form>
        </div>
      </main>
    </div>
  );
}

/* =========================================================
   LAYOUT: SIDEBAR
   ========================================================= */
function SidebarBody({ menus, page, go, compact, user, onProfile, onLogout, onToggle, showToggle }) {
  return (
    <div className="flex flex-col h-full">
      <div className={`px-4 pt-5 pb-4 flex items-center gap-2.5 ${compact ? 'justify-center' : ''}`}>
        <div className="w-9 h-9 bg-white/10 rounded-xl flex items-center justify-center text-white shrink-0"><Icon name="layers" className="w-5 h-5" /></div>
        {!compact && <div><div className="text-white font-extrabold tracking-wider text-sm">ALLOCALENS</div><div className="text-[11px] text-slate-400 font-bold">RESOURCE ALLOCATION</div></div>}
      </div>
      <button onClick={onProfile} title="Edit profile" className={`mx-3 mb-4 p-2.5 rounded-xl bg-[#1e293b] border border-slate-700 hover:bg-slate-800 flex items-center gap-3 cursor-pointer text-left ${compact ? 'justify-center' : ''}`}>
        <Avatar name={user.name} dark={false} />
        {!compact && <div className="min-w-0"><div className="text-sm font-bold text-white truncate">{user.name}</div><div className="text-xs text-slate-300 truncate">{user.roleName}</div></div>}
      </button>
      <nav className="flex-1 overflow-y-auto px-3 space-y-5" aria-label="Main menu">
        {menus.map((g) => (
          <div key={g.group}>
            {!compact && <p className="px-3 mb-2 text-[11px] font-bold tracking-wider text-slate-400">{g.group}</p>}
            <div className="space-y-1">
              {g.items.map((it) => {
                const active = page === it.id;
                return (
                  <button key={it.id} onClick={() => go(it.id)} title={it.label} aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition cursor-pointer text-left ${compact ? 'justify-center' : ''} ${active ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}>
                    <Icon name={it.icon} className="w-5 h-5 shrink-0" />
                    {!compact && <span className="truncate">{it.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3 border-t border-slate-800 space-y-1">
        {showToggle && (
          <button onClick={onToggle} title={compact ? 'Expand sidebar' : 'Collapse sidebar'} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer ${compact ? 'justify-center' : ''}`}>
            <Icon name={compact ? 'chevR' : 'chevL'} className="w-5 h-5" />{!compact && 'Collapse'}
          </button>
        )}
        <button onClick={onLogout} title="Logout" className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer ${compact ? 'justify-center' : ''}`}>
          <Icon name="logout" className="w-5 h-5" />{!compact && 'Logout'}
        </button>
      </div>
    </div>
  );
}

/* =========================================================
   MODALS: PROFILE, ADD TASK
   ========================================================= */
function ProfileModal({ user, onClose, onSave }) {
  const [f, setF] = useState({ name: user.name, email: user.email, phone: user.phone || '' });
  const [err, setErr] = useState({});
  const save = () => {
    const e = {};
    if (!f.name.trim()) e.name = 'Name is required.';
    if (!emailOk(f.email)) e.email = 'Invalid email format.';
    setErr(e);
    if (!Object.keys(e).length) onSave(f);
  };
  return (
    <Modal title="Edit Profile" onClose={onClose} footer={<><button className={btn('secondary')} onClick={onClose}>Cancel</button><button className={btn('primary')} onClick={save}>Save Changes</button></>}>
      <div className="flex items-center gap-4 mb-5">
        <div className="w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center font-extrabold text-lg">{initials(f.name || user.name)}</div>
        <div><div className="font-extrabold text-slate-900">{user.roleName}</div><div className="text-xs text-slate-500">Role cannot be changed by the user</div></div>
      </div>
      <div className="space-y-4">
        <div><label className="block text-sm font-bold mb-1">Full Name</label><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />{err.name && <p className="text-xs font-semibold text-red-700 mt-1">{err.name}</p>}</div>
        <div><label className="block text-sm font-bold mb-1">Email</label><input className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />{err.email && <p className="text-xs font-semibold text-red-700 mt-1">{err.email}</p>}</div>
        <div><label className="block text-sm font-bold mb-1">Phone Number</label><input className={inputCls} value={f.phone} placeholder="+62 ..." onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
      </div>
    </Modal>
  );
}

function AddTaskModal({ onClose, onCreate }) {
  const [f, setF] = useState({ name: '', desc: '', dept: 'Engineering', complexity: 'Medium', priority: 'High', hours: 20, weekly: 5 });
  const [err, setErr] = useState({});
  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!f.name.trim()) er.name = 'Task name is required.';
    if (!(Number(f.hours) > 0)) er.hours = 'Must be greater than 0.';
    if (!(Number(f.weekly) > 0)) er.weekly = 'Must be greater than 0.';
    setErr(er);
    if (Object.keys(er).length) return;
    onCreate({ ...f, hours: Number(f.hours), weekly: Number(f.weekly) });
  };
  const sel = (k, opts) => (
    <select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={inputCls}>{opts.map((o) => <option key={o}>{o}</option>)}</select>
  );
  return (
    <Modal title="Add New Task" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div><label className="block text-sm font-bold mb-1">Task Name</label><input className={inputCls} value={f.name} placeholder="e.g. Cache Cluster Optimization" onChange={(e) => setF({ ...f, name: e.target.value })} />{err.name && <p className="text-xs font-semibold text-red-700 mt-1">{err.name}</p>}</div>
        <div><label className="block text-sm font-bold mb-1">Description</label><input className={inputCls} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} /></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="block text-sm font-bold mb-1">Department</label>{sel('dept', DEPTS)}</div>
          <div><label className="block text-sm font-bold mb-1">Complexity (Required Skill Level)</label>{sel('complexity', ['High', 'Medium', 'Low'])}</div>
          <div><label className="block text-sm font-bold mb-1">Priority</label>{sel('priority', ['Critical', 'High', 'Medium', 'Low'])}</div>
          <div><label className="block text-sm font-bold mb-1">Total (hours)</label><input type="number" min="1" className={inputCls} value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} />{err.hours && <p className="text-xs font-semibold text-red-700 mt-1">{err.hours}</p>}</div>
          <div className="sm:col-span-2"><label className="block text-sm font-bold mb-1">Weekly load (h/week)</label><input type="number" min="1" max={CAP} className={inputCls} value={f.weekly} onChange={(e) => setF({ ...f, weekly: e.target.value })} />{err.weekly && <p className="text-xs font-semibold text-red-700 mt-1">{err.weekly}</p>}</div>
        </div>
        <div className="flex justify-end gap-2 pt-2"><button type="button" className={btn('secondary')} onClick={onClose}>Cancel</button><button type="submit" className={btn('primary')}>Create Task</button></div>
      </form>
    </Modal>
  );
}

/* =========================================================
   PAGES — HR
   ========================================================= */
function HRDashboard({ ctx }) {
  const { employees, tasks, triage, history, navigate: go, requestApprove, requestKeep, runCheck, lastCheck, setEmpPreset, focusTaskId, setFocusTaskId } = ctx;
  const [idx, setIdx] = useState(0);
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState(null);

  const total = employees.length;
  const st = useMemo(() => {
    const counts = { optimal: 0, sub: 0, reassign: 0 };
    const dep = {};
    DEPTS.forEach((d) => { dep[d] = { n: 0, optimal: 0, sub: 0, reassign: 0 }; });
    let sum = 0;
    employees.forEach((e) => { const k = allocStatus(e); counts[k]++; dep[e.dept].n++; dep[e.dept][k]++; sum += e.hours; });
    return { counts, dep, avgHours: r1(sum / (employees.length || 1)), avgUtil: Math.round((sum / (employees.length || 1) / CAP) * 100) };
  }, [employees]);
  const avgStatus = allocStatusP(st.avgUtil);
  const avgWord = { optimal: 'a healthy range', sub: 'under-used', reassign: 'overloaded' }[avgStatus];

  const views = triage.map((i) => ({ item: i, v: triageView(i, employees, tasks) })).filter((x) => x.v);
  const rows = views.filter(({ item, v }) => {
    const s = q.toLowerCase();
    return !s || [item.taskId, v.task.name, v.cur.name, v.prop.name].some((x) => x.toLowerCase().includes(s));
  });
  const pg = usePaged(rows, 5, 'flagged reallocations');
  const active = views[Math.min(idx, Math.max(0, views.length - 1))];

  useEffect(() => {
    if (!focusTaskId) return;
    const i = views.findIndex((x) => x.item.taskId === focusTaskId);
    if (i >= 0) setIdx(i);
    setTimeout(() => document.getElementById('decision-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    setFocusTaskId(null);
  }, [focusTaskId]); // eslint-disable-line

  const ctxItems = [
    { icon: 'clock', label: 'Weekly Capacity Limit', value: `${CAP} hours per employee (100%)` },
    { icon: 'users', label: 'Departments Covered', value: DEPTS.join(', ') },
    { icon: 'bolt', label: 'Last Allocation Check', value: lastCheck || 'Not run yet' },
  ];

  return (
    <>
      <PageHeader title="Executive Dashboard & Decision Support"
        desc="Overview of resource allocation and the queue of reassignment decisions to reduce overloaded staff and resolve skill-level mismatches."
        actions={<button className={btn('primary')} onClick={runCheck}><Icon name="bolt" />Run System Allocation Check</button>} />

      <Card className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 md:divide-x md:divide-slate-200">
        {ctxItems.map((x, i) => (
          <div key={x.label} className={`flex items-center gap-3 min-w-0 ${i > 0 ? 'md:pl-4' : ''}`}>
            <span className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0"><Icon name={x.icon} className="w-5 h-5" /></span>
            <div className="min-w-0"><div className="text-xs font-extrabold text-slate-600 uppercase tracking-wider">{x.label}</div><div className="font-bold text-slate-900 break-words">{x.value}</div></div>
          </div>
        ))}
      </Card>

      <StatusLegendCard />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Employees" value={fmt(total)} unit="people" icon="users"
          note={<p>{fmt(st.counts.optimal)} optimal • {fmt(st.counts.sub)} suboptimal • {fmt(st.counts.reassign)} requires reassignment</p>} />
        <StatCard label="Total Tasks" value={fmt(tasks.length)} unit="tasks" icon="tasks"
          note={<p>{fmt(tasks.filter((t) => !t.assignedId).length)} still without an assignee</p>} />
        <StatCard label="Average Workload" value={st.avgUtil} unit="% of a 40-hour week" icon="clock"
          note={<><UtilBar value={st.avgUtil} status={avgStatus} /><p>On average each person is booked {st.avgHours} of {CAP} hours per week, which is {avgWord}.</p></>} />
        <StatCard label="Pending Reassignments" value={fmt(triage.length)} unit="to review" icon="alert"
          note={<p>Tasks where the assignee exceeds 100% load (must reduce tasks) or lacks required skill level.</p>} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-stretch">
        <Card className="p-5 flex flex-col xl:col-span-2">
          <h2 className="text-base font-extrabold text-slate-900">Workforce Allocation Distribution</h2>
          <p className="text-sm text-slate-600 mt-0.5">Spread across workload thresholds based on a strict 40-hour weekly cap.</p>

          <div className="flex flex-wrap items-center justify-center gap-6 py-5">
            <div className="relative">
              <Donut total={total} segments={['optimal', 'sub', 'reassign'].map((k) => ({ key: k, value: st.counts[k], hex: STATUS_META[k].hex }))} />
              <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-extrabold text-slate-900 tabular-nums">{fmt(total)}</span><span className="text-[10px] font-extrabold text-slate-600 uppercase">Total Staff</span></div>
            </div>
            <ul className="space-y-3 text-sm min-w-0">
              {['optimal', 'sub', 'reassign'].map((k) => (
                <li key={k} className="flex items-start gap-2">
                  <span className="w-3 h-3 rounded-full mt-1 shrink-0" style={{ background: STATUS_META[k].hex }} />
                  <div><div className="font-bold text-slate-900">{STATUS_META[k].label}: {fmt(st.counts[k])} ({Math.round((st.counts[k] / (total || 1)) * 100)}%)</div>
                    <div className="text-xs text-slate-600">{STATUS_META[k].range}</div></div>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-slate-200 pt-4 flex-1">
            <p className="text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-3">By department</p>
            <div className="space-y-4">
              {DEPTS.map((d) => (
                <div key={d}>
                  <div className="flex justify-between gap-2 text-sm font-bold text-slate-800 mb-1.5"><span>{d}</span><span className="text-slate-600 font-semibold tabular-nums">{fmt(st.dep[d].n)} people</span></div>
                  <StackBar total={st.dep[d].n} parts={['optimal', 'sub', 'reassign'].map((k) => ({ key: k, value: st.dep[d][k] }))} />
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1.5 text-xs text-slate-600 tabular-nums">
                    {['optimal', 'sub', 'reassign'].map((k) => (<span key={k} className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: STATUS_META[k].hex }} />{fmt(st.dep[d][k])} {k === 'optimal' ? 'optimal' : k === 'sub' ? 'suboptimal' : 'overloaded'}</span>))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-red-50 border border-red-200 rounded-xl p-3 mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-sm text-red-900 min-w-0"><Icon name="alert" className="w-5 h-5 shrink-0 mt-0.5" /><span><b>Action Required:</b> {fmt(st.counts.reassign)} {st.counts.reassign === 1 ? 'person exceeds' : 'people exceed'} 100% capacity (&gt;40h) and need tasks reduced.</span></div>
            <button className={btn('danger', 'sm')} onClick={() => { setEmpPreset('reassign'); go('employees'); }}>View Overloaded Staff</button>
          </div>
        </Card>

        <Card id="decision-panel" className="p-5 flex flex-col xl:col-span-3">
          {active ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div><h2 className="text-base font-extrabold text-slate-900">Reassignment Decision Panel</h2><p className="text-sm text-slate-600 mt-0.5">Transfer tasks away from overloaded or mismatched staff to eligible candidates.</p></div>
                <div className="flex items-center gap-1">
                  <button aria-label="Previous" disabled={idx <= 0} onClick={() => setIdx(Math.max(0, idx - 1))} className={btn('secondary', 'sm')}><Icon name="chevL" /></button>
                  <span className="text-sm font-bold px-1 tabular-nums">{Math.min(idx, views.length - 1) + 1} / {views.length}</span>
                  <button aria-label="Next" disabled={idx >= views.length - 1} onClick={() => setIdx(Math.min(views.length - 1, idx + 1))} className={btn('secondary', 'sm')}><Icon name="chevR" /></button>
                </div>
              </div>
              <div className="mt-4 pb-4 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-2"><Badge cls="bg-slate-100 text-slate-900 border-slate-300">{active.v.task.id}</Badge><PriorityBadge p={active.v.task.priority} /><Badge cls="bg-red-50 text-red-800 border-red-300" icon="alert">{active.v.trigger}</Badge></div>
                <h3 className="text-sm font-extrabold text-slate-900 mt-2">{active.v.task.name}</h3>
                <p className="text-xs text-slate-600">{active.v.task.dept} • Complexity: <b>{active.v.task.complexity}</b> • {active.v.task.hours} h total • {active.v.task.weekly} h/week</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 my-4 items-stretch">
                <div className="p-3 rounded-xl border border-slate-300 bg-slate-50 text-center">
                  <div className="text-xs font-extrabold text-slate-600 uppercase mb-2">Current Assignee</div>
                  <div className="flex justify-center"><Avatar name={active.v.cur.name} dark={false} size="w-10 h-10" /></div>
                  <div className="font-extrabold text-slate-900 text-sm mt-1">{active.v.cur.name}</div>
                  <div className="text-xs text-slate-600">{active.v.cur.title}</div>
                  <div className="mt-1.5 flex flex-wrap justify-center gap-1"><StatusBadge s={allocStatus(active.v.cur)} /><SkillBadge level={active.v.cur.skillLevel} /></div>
                  <div className="text-xs font-bold text-slate-700 mt-1.5">{active.v.cur.hours}h / {CAP}h ({util(active.v.cur)}%)</div>
                </div>
                <div className="hidden sm:flex items-center text-slate-400"><Icon name="chevR" className="w-6 h-6" /></div>
                <div className="p-3 rounded-xl border-2 border-slate-900 bg-slate-100 text-center">
                  <div className="text-xs font-extrabold text-slate-900 uppercase mb-2">Eligible Candidate</div>
                  <div className="flex justify-center"><Avatar name={active.v.prop.name} size="w-10 h-10" /></div>
                  <div className="font-extrabold text-slate-900 text-sm mt-1">{active.v.prop.name}</div>
                  <div className="text-xs text-slate-600">{active.v.prop.title}</div>
                  <div className="mt-1.5 flex flex-wrap justify-center gap-1"><Badge cls="bg-emerald-50 text-emerald-800 border-emerald-300" icon="check">Suitability {active.v.score}%</Badge><SkillBadge level={active.v.prop.skillLevel} /></div>
                  <div className="text-xs font-bold text-slate-700 mt-1.5">{active.v.prop.hours}h → {r1(active.v.prop.hours + active.v.task.weekly)}h / {CAP}h ({pct(active.v.prop.hours + active.v.task.weekly)}%)</div>
                </div>
              </div>
              <div className="space-y-3 text-sm">
                <p className="text-xs font-extrabold text-slate-600 uppercase tracking-wider">Dataset Attribute Comparison</p>
                <div><div className="flex justify-between flex-wrap gap-x-2 text-xs font-bold text-slate-800 mb-1"><span>Skill level vs task complexity ({active.v.task.complexity})</span><span>{active.v.cur.name.split(' ')[0]} ({active.v.cur.skillLevel}) vs {active.v.prop.name.split(' ')[0]} ({active.v.prop.skillLevel})</span></div><Bar value={active.v.propSkill} /></div>
                <div><div className="flex justify-between flex-wrap gap-x-2 text-xs font-bold text-slate-800 mb-1"><span>Candidate workload after transfer (limit = 100% / 40h)</span><span>{util(active.v.cur)}% (current) vs {pct(active.v.prop.hours + active.v.task.weekly)}% (candidate after)</span></div><UtilBar value={pct(active.v.prop.hours + active.v.task.weekly)} status={allocStatusP(pct(active.v.prop.hours + active.v.task.weekly))} /></div>
              </div>
              <div className="bg-slate-100 border border-slate-300 rounded-lg p-3 mt-4 text-sm text-slate-700"><b className="text-slate-900 block mb-1">Recommendation Rationale</b>{active.item.reason}</div>
              <div className="mt-auto pt-4 flex flex-wrap gap-2">
                <button className={`${btn('primary')} flex-1`} onClick={() => requestApprove(active.item.taskId, active.item.proposedId)}><Icon name="check" />Approve Reassignment</button>
                <button className={`${btn('secondary')} flex-1`} onClick={() => requestKeep(active.item.taskId)}>Keep Current</button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 flex items-center justify-center mb-3"><Icon name="check" className="w-6 h-6" /></div>
              <h3 className="font-extrabold text-slate-900">All Reassignments Cleared</h3>
              <p className="text-sm text-slate-600 mt-1">There are no triage items that need action right now.</p>
              <button className={`${btn('secondary')} mt-4`} onClick={() => go('status')}>View Decision Log ({history.length})</button>
            </div>
          )}
        </Card>
      </div>

      <Card id="triage-queue" className="overflow-hidden">
        <div className="p-5 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-base font-extrabold text-slate-900">Reassignment Triage Queue</h2><p className="text-sm text-slate-600">Only eligible candidates (&lt;40h capacity after transfer) are proposed.</p></div>
          <div className="relative"><span className="absolute inset-y-0 left-2.5 flex items-center text-slate-500"><Icon name="search" /></span>
            <input value={q} onChange={(e) => { setQ(e.target.value); pg.reset(); }} placeholder="Filter tasks or engineers..." className={`${inputCls} pl-9 w-60 max-w-full`} /></div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead><tr className="bg-slate-100 border-y border-slate-200 text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              <th className="py-3 px-4">Task</th><th className="py-3 px-4">Primary Trigger</th><th className="py-3 px-4">Current Assignee</th><th className="py-3 px-4">Eligible Candidate</th><th className="py-3 px-4">Suitability</th><th className="py-3 px-4 text-right">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-200">
              {pg.slice.length === 0 ? <tr><td colSpan="6"><Empty>No triage items in the queue.</Empty></td></tr> : pg.slice.map(({ item, v }) => (
                <tr key={item.taskId} className="hover:bg-slate-50">
                  <td className="py-3 px-4"><div className="font-extrabold text-slate-900">{item.taskId}</div><div className="text-xs text-slate-600">{v.task.name} ({v.task.complexity})</div></td>
                  <td className="py-3 px-4"><Badge cls="bg-red-50 text-red-800 border-red-300" icon="alert">{v.trigger}</Badge></td>
                  <td className="py-3 px-4"><div className="flex items-center gap-2"><Avatar name={v.cur.name} size="w-8 h-8" /><div><div className="font-bold text-slate-900">{v.cur.name}</div><div className="text-xs text-slate-600">{v.cur.hours}h ({util(v.cur)}%) • {v.cur.skillLevel}</div></div></div></td>
                  <td className="py-3 px-4"><div className="flex items-center gap-2"><Avatar name={v.prop.name} size="w-8 h-8" /><div><div className="font-bold text-slate-900">{v.prop.name}</div><div className="text-xs text-slate-600">{v.prop.hours}h ({util(v.prop)}%) • {v.prop.skillLevel}</div></div></div></td>
                  <td className="py-3 px-4"><Badge cls="bg-slate-900 text-white border-slate-900">{v.score}%</Badge></td>
                  <td className="py-3 px-4 text-right"><div className="inline-flex gap-2"><button className={btn('primary', 'sm')} onClick={() => requestApprove(item.taskId, item.proposedId)}>Approve</button><button className={btn('secondary', 'sm')} onClick={() => setDetail({ item, v })}>Details</button></div></td>
                </tr>))}
            </tbody>
          </table>
        </div>
        <Pager {...pg.pagerProps} />
      </Card>

      {detail && (
        <Modal size="lg" title={`${detail.item.taskId} — ${detail.v.task.name}`} onClose={() => setDetail(null)} footer={<>
          <button className={btn('secondary')} onClick={() => setDetail(null)}>Close</button>
          <button className={btn('primary')} onClick={() => { const d = detail; setDetail(null); requestApprove(d.item.taskId, d.item.proposedId); }}>Approve Reassignment</button></>}>
          <div className="bg-slate-100 border border-slate-300 rounded-xl p-3 mb-4"><div className="text-xs font-extrabold text-slate-600 uppercase mb-1">Triage analysis</div><p>{detail.item.reason}</p></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <div className="p-3 border border-slate-300 rounded-xl"><div className="text-xs font-bold text-slate-500 uppercase">Current assignee</div><div className="font-extrabold text-slate-900">{detail.v.cur.name}</div><div>Workload: {detail.v.cur.hours}h ({util(detail.v.cur)}%) • Skill Level: <b>{detail.v.cur.skillLevel}</b></div>
              <button className="text-xs font-bold underline mt-2 cursor-pointer" onClick={() => { setDetail(null); go(`employees/${detail.v.cur.id}`); }}>View {detail.v.cur.name}'s profile →</button></div>
            <div className="p-3 border-2 border-slate-900 rounded-xl bg-slate-50"><div className="text-xs font-bold text-slate-900 uppercase">Recommended candidate</div><div className="font-extrabold text-slate-900">{detail.v.prop.name}</div><div>Suitability: {detail.v.score}% • Workload: {detail.v.prop.hours}h ({util(detail.v.prop)}%) • Skill Level: <b>{detail.v.prop.skillLevel}</b></div>
              <button className="text-xs font-bold underline mt-2 cursor-pointer" onClick={() => { setDetail(null); go(`employees/${detail.v.prop.id}`); }}>View {detail.v.prop.name}'s profile →</button></div>
          </div>
        </Modal>
      )}
    </>
  );
}

function EmployeesPage({ ctx }) {
  const { employees, navigate: go, empPreset, setEmpPreset } = ctx;
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('all');
  const [st, setSt] = useState(empPreset || 'all');
  useEffect(() => { setEmpPreset('all'); }, []); // eslint-disable-line
  const rows = employees.filter((e) => {
    const s = q.toLowerCase();
    return (!s || [e.name, e.id, e.title, e.pod, e.skillLevel].some((x) => x.toLowerCase().includes(s))) && (dept === 'all' || e.dept === dept) && (st === 'all' || allocStatus(e) === st);
  });
  const pg = usePaged(rows, 10, 'employees');
  return (
    <>
      <PageHeader title="Employees" desc="Employee directory showing dataset skill level tiers, weekly hours, and allocation status." />
      <StatusLegendCard />
      <Card className="overflow-hidden">
        <div className="p-4 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50">
          <div className="relative flex-1 min-w-[200px]"><span className="absolute inset-y-0 left-2.5 flex items-center text-slate-500"><Icon name="search" /></span>
            <input value={q} onChange={(e) => { setQ(e.target.value); pg.reset(); }} placeholder="Search name, ID, role, skill level..." className={`${inputCls} pl-9`} /></div>
          <select value={dept} onChange={(e) => { setDept(e.target.value); pg.reset(); }} className={`${inputCls} w-auto`} aria-label="Filter by department"><option value="all">All departments</option>{DEPTS.map((d) => <option key={d}>{d}</option>)}</select>
          <select value={st} onChange={(e) => { setSt(e.target.value); pg.reset(); }} className={`${inputCls} w-auto`} aria-label="Filter by status"><option value="all">All statuses</option>{Object.keys(STATUS_META).map((k) => <option key={k} value={k}>{STATUS_META[k].label}</option>)}</select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead><tr className="bg-slate-100 border-b border-slate-200 text-xs font-extrabold text-slate-700 uppercase tracking-wider"><th className="py-3 px-4">Employee</th><th className="py-3 px-4">Role & Dept</th><th className="py-3 px-4">Skill Level</th><th className="py-3 px-4">Workload</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-200">
              {pg.slice.length === 0 ? <tr><td colSpan="6"><Empty>No employees match your search.</Empty></td></tr> : pg.slice.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => go(`employees/${e.id}`)}>
                  <td className="py-3 px-4"><div className="flex items-center gap-3"><Avatar name={e.name} /><div className="min-w-0"><div className="font-extrabold text-slate-900">{e.name}</div><div className="text-xs text-slate-500 font-mono">{e.id}</div></div></div></td>
                  <td className="py-3 px-4"><div className="font-semibold text-slate-900">{e.title}</div><div className="text-xs text-slate-600">{e.dept} • {e.pod}</div></td>
                  <td className="py-3 px-4"><SkillBadge level={e.skillLevel} /></td>
                  <td className="py-3 px-4 w-52"><div className="text-xs font-bold text-slate-800 mb-1">{e.hours}h / {CAP}h ({util(e)}%)</div><UtilBar value={util(e)} status={allocStatus(e)} /></td>
                  <td className="py-3 px-4"><StatusBadge s={allocStatus(e)} /></td>
                  <td className="py-3 px-4 text-right"><button className={btn('secondary', 'sm')} onClick={(ev) => { ev.stopPropagation(); go(`employees/${e.id}`); }}>View</button></td>
                </tr>))}
            </tbody>
          </table>
        </div>
        <Pager {...pg.pagerProps} />
      </Card>
    </>
  );
}

function EmployeeDetail({ ctx, id }) {
  const { employees, tasks, triage, navigate: go, requestApprove, requestKeep, setCompareIds, setCompareTaskId } = ctx;
  const emp = employees.find((e) => e.id === id);
  if (!emp) return (<><PageHeader title="Employee not found" /><Card className="p-6"><p className="mb-3">No employee with ID <b>{id}</b> exists.</p><button className={btn('primary')} onClick={() => go('employees')}>Back to Employees</button></Card></>);
  const s = allocStatus(emp);
  const myTasks = tasks.filter((t) => t.assignedId === emp.id);
  const item = triage.find((i) => i.proposedId === emp.id || i.currentId === emp.id);
  const v = item && triageView(item, employees, tasks);
  const isProposed = item && item.proposedId === emp.id;

  const goCompare = () => {
    const eligibleOther = employees.find((e) => e.id !== emp.id && allocStatus(e) !== 'reassign');
    const otherId = item ? (isProposed ? item.currentId : item.proposedId) : eligibleOther?.id;
    setCompareIds([emp.id, otherId].filter(Boolean));
    if (item) setCompareTaskId(item.taskId);
    go('compare');
  };

  return (
    <>
      <Card className="p-5 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white font-extrabold text-xl flex items-center justify-center shrink-0">{initials(emp.name)}</div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl md:text-2xl font-extrabold text-slate-900">{emp.name}</h1><Badge cls="bg-slate-100 text-slate-800 border-slate-300">{emp.id}</Badge><SkillBadge level={emp.skillLevel} /></div>
            <p className="text-sm font-bold text-slate-800 mt-0.5">{emp.title} • {emp.pod}</p>
            <p className="text-xs text-slate-600 mt-1">{emp.dept} • {emp.tenure} yrs tenure • {emp.location}</p>
          </div>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1"><span className="text-xs font-extrabold text-slate-600 uppercase">Allocation status</span><StatusBadge s={s} /></div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Dataset Skill Tier" value={emp.skillLevel} unit="Level" note={<p>{SKILL_LEVEL_META[emp.skillLevel]?.desc}</p>} icon="chart" />
        <StatCard label="Weekly Workload" value={emp.hours} unit={`/ ${CAP} h (${util(emp)}%)`} note={<UtilBar value={util(emp)} status={s} />} icon="clock" />
        <StatCard label="Spare Headroom" value={r1(Math.max(0, CAP - emp.hours))} unit="h/week" note={<p>{emp.hours > CAP ? `Over capacity by ${r1(emp.hours - CAP)} h — reduce tasks` : emp.hours === CAP ? 'At 100% capacity — 0h available' : 'Available for new allocation'}</p>} icon="plus" />
        <StatCard label="Active Assignments" value={myTasks.length} unit="tasks" note={<p>{item ? '1 task flagged for triage' : 'None flagged'}</p>} icon="tasks" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card className="p-5 flex flex-col">
          <h2 className="text-base font-extrabold text-slate-900">Competency & Dataset Profile</h2>
          <p className="text-sm text-slate-600 mb-4">Verified attributes sourced directly from the employee dataset.</p>

          <div className="space-y-4">
            <div>
              <div className="text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-2">Skill Level Classification</div>
              <div className="grid grid-cols-3 gap-2">
                {['Low', 'Medium', 'High'].map((lvl) => {
                  const active = emp.skillLevel === lvl;
                  return (
                    <div key={lvl} className={`p-3 rounded-xl border text-center ${active ? 'border-slate-900 bg-slate-900 text-white font-extrabold' : 'border-slate-200 bg-slate-50 text-slate-400 font-semibold'}`}>
                      <div className="text-sm">{lvl}</div>
                      <div className="text-[11px] mt-0.5">{active ? 'Assigned Tier' : 'Tier'}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                <div className="text-xs font-bold text-slate-500 uppercase">Department & Pod</div>
                <div className="font-extrabold text-slate-900 mt-0.5">{emp.dept}</div>
                <div className="text-xs text-slate-600">{emp.pod}</div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                <div className="text-xs font-bold text-slate-500 uppercase">Experience Tenure</div>
                <div className="font-extrabold text-slate-900 mt-0.5">{emp.tenure} Years</div>
                <div className="text-xs text-slate-600">{emp.location}</div>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
              <b className="text-slate-900">Status Action Policy:</b> {STATUS_META[s].policy}
            </div>
          </div>
        </Card>

        <Card className="p-5 flex flex-col">
          <h2 className="text-base font-extrabold text-slate-900">Decision Support & Rationale</h2>
          {v ? (
            <>
              <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 mt-3">
                <Badge cls="bg-slate-200 text-slate-900 border-slate-300">{isProposed ? 'Eligible candidate' : 'Current assignee (flagged)'}</Badge>
                <p className="font-extrabold text-slate-900 mt-2">{v.task.id} {v.task.name}</p>
                <p className="text-sm mt-1">{item.reason}</p>
                <p className="text-sm mt-2 font-semibold">{v.cur.name} ({util(v.cur)}%, {v.cur.skillLevel}) → {v.prop.name} ({util(v.prop)}%, {v.prop.skillLevel}) • Suitability {v.score}%</p>
              </div>
              <div className="mt-auto pt-4 flex flex-wrap gap-2 justify-between">
                <button className={btn('secondary')} onClick={goCompare}><Icon name="compare" />Compare Candidates</button>
                <div className="flex flex-wrap gap-2"><button className={btn('secondary')} onClick={() => requestKeep(item.taskId)}>Keep Current</button><button className={btn('primary')} onClick={() => requestApprove(item.taskId, item.proposedId)}><Icon name="check" />Approve Reassignment</button></div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col justify-center"><p className="text-sm text-slate-600 mt-3">No active triage recommendation for this employee.</p>
              <div className="mt-4"><button className={btn('secondary')} onClick={goCompare}><Icon name="compare" />Compare Candidates</button></div></div>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="p-5 pb-3"><h2 className="text-base font-extrabold text-slate-900">Active Assignments</h2></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm min-w-[560px]">
          <thead><tr className="bg-slate-100 border-y border-slate-200 text-xs font-extrabold text-slate-700 uppercase"><th className="py-3 px-4">Task</th><th className="py-3 px-4">Complexity</th><th className="py-3 px-4">Priority</th><th className="py-3 px-4">Weekly Load</th><th className="py-3 px-4">Status</th></tr></thead>
          <tbody className="divide-y divide-slate-200">{myTasks.length === 0 ? <tr><td colSpan="5"><Empty>No tasks assigned yet.</Empty></td></tr> : myTasks.map((t) => (
            <tr key={t.id}><td className="py-3 px-4"><div className="font-extrabold">{t.id}</div><div className="text-xs text-slate-600">{t.name}</div></td><td className="py-3 px-4 font-semibold">{t.complexity}</td><td className="py-3 px-4"><PriorityBadge p={t.priority} /></td><td className="py-3 px-4 font-bold">{t.weekly} h/week</td>
              <td className="py-3 px-4"><div className="flex flex-wrap gap-1"><Badge cls={TASK_STATUS_META[t.status]}>{t.status}</Badge>{item && item.taskId === t.id && <Badge cls="bg-red-50 text-red-800 border-red-300" icon="alert">Flagged</Badge>}</div></td></tr>))}</tbody></table></div>
      </Card>
    </>
  );
}

function AnalysisPage({ ctx }) {
  const { employees, toast } = ctx;
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastAnalyzed, setLastAnalyzed] = useState('Ready');

  const handleRunAnalysis = () => {
    setIsAnalyzing(true);
    setTimeout(() => {
      setIsAnalyzing(false);
      setLastAnalyzed('Completed');
      if (toast) toast('success', 'Allocation analysis successfully executed and updated.');
    }, 800);
  };

  const total = employees.length;
  const over = employees.filter((e) => allocStatus(e) === 'reassign').length;
  const subs = employees.filter((e) => allocStatus(e) === 'sub');
  const idleHours = r1(subs.reduce((a, e) => a + (CAP - e.hours), 0));
  const avg = Math.round(employees.reduce((a, e) => a + util(e), 0) / (total || 1));
  const byDept = DEPTS.map((d) => { const l = employees.filter((e) => e.dept === d); return { d, n: l.length, avg: l.length ? Math.round(l.reduce((a, e) => a + util(e), 0) / l.length) : 0 }; });
  const ranked = [...employees].sort((a, b) => util(b) - util(a)).slice(0, 10);

  return (
    <>
      <PageHeader 
        title="Allocation Analysis" 
        desc={`Workload and capacity risk across departments (40h/week standard). Status: ${lastAnalyzed}`}
        actions={
          <button 
            className={btn('primary')} 
            onClick={handleRunAnalysis} 
            disabled={isAnalyzing}
          >
            <Icon name="bolt" />
            {isAnalyzing ? 'Running Analysis...' : 'Run Analysis'}
          </button>
        } 
      />

      {isAnalyzing ? (
        <Card className="p-12 text-center my-6">
          <div className="w-10 h-10 mx-auto rounded-full border-4 border-slate-200 border-t-slate-900 animate-spin mb-3" />
          <p className="font-bold text-slate-700">Processing workload distribution and metrics...</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard label="Requires Reassignment (>100%)" value={Math.round((over / (total || 1)) * 100)} unit="%" note={<p>{fmt(over)} of {fmt(total)} employees exceed 40h/week and need tasks reduced</p>} icon="alert" />
            <StatCard label="Average Workload" value={avg} unit="%" note={<p>Average against a 40-hour week</p>} icon="chart" />
            <StatCard label="Unused Capacity (<70%)" value={fmt(idleHours)} unit="h/week" note={<p>{fmt(subs.length)} suboptimal (under-utilized) employees available for allocation</p>} icon="clock" />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mt-6">
            <Card className="p-5">
              <h2 className="text-base font-extrabold text-slate-900 mb-4">Workload by Department</h2>
              <div className="space-y-4">{byDept.map((x) => { const k = allocStatusP(x.avg); return (
                <div key={x.d}><div className="flex justify-between flex-wrap gap-2 text-sm font-bold text-slate-800 mb-1"><span>{x.d} ({fmt(x.n)} people)</span><span>{x.avg}% • {STATUS_META[k].label}</span></div><UtilBar value={x.avg} status={k} /></div>); })}</div>
              <p className="text-xs text-slate-500 mt-3">The black line marks 100% capacity (40 hours/week).</p>
            </Card>
            <Card className="p-5">
              <h2 className="text-base font-extrabold text-slate-900 mb-4">Top 10 Highest Workloads</h2>
              <div className="space-y-3">{ranked.map((e) => (
                <div key={e.id}><div className="flex justify-between gap-2 text-sm font-bold text-slate-800 mb-1"><span className="truncate">{e.name} <span className="text-xs font-normal text-slate-500">({e.skillLevel})</span></span><span className="shrink-0">{e.hours}h ({util(e)}%)</span></div><UtilBar value={util(e)} status={allocStatus(e)} /></div>))}</div>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function StatusPage({ ctx }) {
  const { employees, history, navigate: go } = ctx;
  const total = employees.length;
  const counts = { optimal: 0, sub: 0, reassign: 0 };
  employees.forEach((e) => { counts[allocStatus(e)]++; });
  const pg = usePaged(history, 5, 'decisions');
  return (
    <>
      <PageHeader title="Allocation Status Monitor" desc="Current allocation status of all employees and the history of reassignment decisions." />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {['optimal', 'sub', 'reassign'].map((k) => {
          const share = Math.round((counts[k] / (total || 1)) * 100);
          return (
            <Card key={k} className="p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2"><StatusBadge s={k} /><span className="text-xs font-bold text-slate-600">{share}% of staff</span></div>
              <div className="mt-3 text-3xl xl:text-4xl font-extrabold text-slate-900 tabular-nums break-all leading-tight">{fmt(counts[k])}</div>
              <div className="text-sm text-slate-600">of {fmt(total)} employees</div>
              <div className="mt-3"><Bar value={share} color={STATUS_META[k].bar} /></div>
              <p className="text-xs font-semibold text-slate-700 mt-2">{STATUS_META[k].range}</p>
              <p className="text-xs text-slate-500 mt-1">{STATUS_META[k].policy}</p>
            </Card>
          );
        })}
      </div>
      <Card className="overflow-hidden">
        <div className="p-5 pb-3"><h2 className="text-base font-extrabold text-slate-900">Status by Department</h2></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm min-w-[520px]">
          <thead><tr className="bg-slate-100 border-y border-slate-200 text-xs font-extrabold text-slate-700 uppercase"><th className="py-3 px-4">Department</th><th className="py-3 px-4">Total</th><th className="py-3 px-4">Optimal (70–100%)</th><th className="py-3 px-4">Suboptimal (&lt;70%)</th><th className="py-3 px-4">Requires Reassignment (&gt;100%)</th></tr></thead>
          <tbody className="divide-y divide-slate-200">{DEPTS.map((d) => { const l = employees.filter((e) => e.dept === d); const c = (k) => l.filter((e) => allocStatus(e) === k).length; return (
            <tr key={d}><td className="py-3 px-4 font-bold">{d}</td><td className="py-3 px-4 tabular-nums">{fmt(l.length)}</td><td className="py-3 px-4 tabular-nums">{fmt(c('optimal'))}</td><td className="py-3 px-4 tabular-nums">{fmt(c('sub'))}</td><td className="py-3 px-4 font-bold text-red-700 tabular-nums">{fmt(c('reassign'))}</td></tr>); })}</tbody></table></div>
      </Card>
      <Card className="overflow-hidden">
        <div className="p-5 pb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-extrabold text-slate-900">Decision Log</h2><button className={btn('secondary', 'sm')} onClick={() => go('dashboard')}>Open Triage Queue</button></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm min-w-[640px]">
          <thead><tr className="bg-slate-100 border-y border-slate-200 text-xs font-extrabold text-slate-700 uppercase"><th className="py-3 px-4">Date</th><th className="py-3 px-4">Task</th><th className="py-3 px-4">Decision</th><th className="py-3 px-4">From → To</th><th className="py-3 px-4">By</th></tr></thead>
          <tbody className="divide-y divide-slate-200">{pg.slice.length === 0 ? <tr><td colSpan="5"><Empty>No decisions yet. Approving or keeping an assignee from the Triage Queue will be logged here.</Empty></td></tr> : pg.slice.map((h) => (
            <tr key={h.id}><td className="py-3 px-4 whitespace-nowrap">{h.time}</td><td className="py-3 px-4 font-bold">{h.taskId}</td><td className="py-3 px-4"><Badge cls={h.action === 'Approved' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-slate-100 text-slate-700 border-slate-300'} icon={h.action === 'Approved' ? 'check' : 'info'}>{h.action}</Badge></td><td className="py-3 px-4">{h.from || '—'} → {h.to || '—'}</td><td className="py-3 px-4">{h.by}</td></tr>))}</tbody></table></div>
        <Pager {...pg.pagerProps} />
      </Card>
    </>
  );
}

function RecommendationsPage({ ctx }) {
  const { recs, tasks, employees, requestApprove, askConfirm, setRecs, toast, setCompareIds, setCompareTaskId, navigate: go } = ctx;
  const [filter, setFilter] = useState('Pending');
  const list = recs.filter((r) => filter === 'All' || r.status === filter);
  const pg = usePaged(list, 5, 'recommendations');
  const IMPACT = { High: 'bg-red-50 text-red-800 border-red-300', Medium: 'bg-amber-50 text-amber-800 border-amber-300', Low: 'bg-slate-100 text-slate-700 border-slate-300' };
  const openCompare = (task, base, to) => { setCompareTaskId(task.id); setCompareIds([base.id, to.id]); go('compare'); };

  return (
    <>
      <PageHeader title="Recommendations" desc="Suggested workload reductions and task reassignments. Overloaded staff (>40h) are strictly excluded from receiving tasks." />
      <div className="flex flex-wrap gap-2">{['Pending', 'Accepted', 'Dismissed', 'All'].map((f) => (
        <button key={f} onClick={() => { setFilter(f); pg.reset(); }} aria-pressed={filter === f} className={btn(filter === f ? 'primary' : 'secondary', 'sm')}>{f} ({f === 'All' ? recs.length : recs.filter((r) => r.status === f).length})</button>))}</div>
      <div className="space-y-4">
        {pg.slice.length === 0 ? <Card><Empty>No recommendations match this filter.</Empty></Card> : pg.slice.map((r) => {
          const task = tasks.find((t) => t.id === r.taskId);
          const to = employees.find((e) => e.id === r.toId);
          if (!task || !to) return null;
          // Ensure recommended candidate is still eligible when Pending
          if (r.status === 'Pending' && !isEligibleCandidate(task, to)) return null;
          const base = baselineFor(task, to.id, employees);
          if (!base) return null;
          const hasCurrent = !!task.assignedId && task.assignedId !== to.id;
          const afterBase = hasCurrent ? r1(base.hours - task.weekly) : r1(base.hours + task.weekly);
          const afterTo = r1(to.hours + task.weekly);
          const sBase = matchScore(task, base);
          const sTo = matchScore(task, to);
          const baseLabel = hasCurrent ? 'Current assignee' : 'Next best eligible';
          const hi = 'font-extrabold text-slate-900';
          return (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 basis-72">
                  <div className="flex flex-wrap items-center gap-2"><Badge cls={IMPACT[r.impact]}>{r.impact.toUpperCase()} IMPACT</Badge><Badge cls="bg-slate-100 text-slate-800 border-slate-300">{r.type}</Badge><Badge cls={REC_STATUS_META[r.status]}>{r.status}</Badge></div>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-2">{hasCurrent ? `Reassign ${task.id} from ${base.name} to ${to.name}` : `Assign ${task.id} to ${to.name}`}</h3>
                  <p className="text-sm text-slate-600 mt-1">{task.name} • {task.dept} • Complexity: <b>{task.complexity}</b> • {task.weekly} h/week</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className={btn('secondary')} onClick={() => openCompare(task, base, to)}><Icon name="compare" />Compare in detail</button>
                  {r.status === 'Pending' && (<>
                    <button className={btn('secondary')} onClick={() => askConfirm({ title: 'Dismiss recommendation?', body: <p>The recommendation for <b>{task.id}</b> will be marked as Dismissed and will not be applied.</p>, confirmLabel: 'Dismiss', tone: 'danger', onConfirm: () => { setRecs((p) => p.map((x) => (x.id === r.id ? { ...x, status: 'Dismissed' } : x))); toast('info', `Recommendation ${r.id} dismissed.`); } })}>Dismiss</button>
                    <button className={btn('primary')} onClick={() => requestApprove(r.taskId, r.toId)}><Icon name="check" />Accept</button>
                  </>)}
                </div>
              </div>

              {r.status === 'Pending' && (
                <>
                  <div className="mt-4 overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-sm min-w-[480px]">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                          <th className="py-2 px-3 w-48">Dataset Attribute</th>
                          <th className="py-2 px-3"><span className="block normal-case font-semibold text-slate-500">{baseLabel}</span>{base.name}</th>
                          <th className="py-2 px-3 bg-slate-200/60"><span className="block normal-case font-semibold text-slate-500">Recommended Eligible</span>{to.name}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        <tr><td className="py-2 px-3 font-bold">Overall Suitability Score</td><td className={`py-2 px-3 ${sBase > sTo ? hi : ''}`}>{sBase}%</td><td className={`py-2 px-3 bg-slate-50 ${sTo >= sBase ? hi : ''}`}>{sTo}%</td></tr>
                        <tr><td className="py-2 px-3 font-bold">Workload (Now → After)</td>
                          <td className="py-2 px-3">{base.hours}h ({util(base)}%) → {afterBase}h ({pct(afterBase)}%)</td>
                          <td className="py-2 px-3 bg-slate-50">{to.hours}h ({util(to)}%) → {afterTo}h ({pct(afterTo)}%)</td></tr>
                        <tr><td className="py-2 px-3 font-bold">Spare Hours Remaining (After)</td>
                          <td className="py-2 px-3">{r1(Math.max(0, CAP - afterBase))}h free</td>
                          <td className={`py-2 px-3 bg-slate-50 ${CAP - afterTo >= CAP - afterBase ? hi : ''}`}>{r1(Math.max(0, CAP - afterTo))}h free</td></tr>
                        <tr><td className="py-2 px-3 font-bold">Skill Level vs Complexity ({task.complexity})</td>
                          <td className="py-2 px-3">{base.skillLevel} ({skillFitScore(base, task)}%)</td>
                          <td className={`py-2 px-3 bg-slate-50 ${skillFitScore(to, task) >= skillFitScore(base, task) ? hi : ''}`}>{to.skillLevel} ({skillFitScore(to, task)}%)</td></tr>
                        <tr><td className="py-2 px-3 font-bold">Department & Tenure</td>
                          <td className="py-2 px-3">{base.dept} • {base.tenure} yrs</td>
                          <td className="py-2 px-3 bg-slate-50">{to.dept} • {to.tenure} yrs</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">{hasCurrent ? `"After" for ${base.name} shows workload reduction once the task is moved away.` : '"After" shows remaining weekly headroom if assigned.'} Bold = better value.</p>
                </>
              )}
            </Card>);
        })}
      </div>
      <Card className="overflow-hidden"><Pager {...pg.pagerProps} /></Card>
    </>
  );
}

function ComparePage({ ctx }) {
  const { employees, tasks, recs, compareIds, setCompareIds, compareTaskId, setCompareTaskId, navigate: go } = ctx;
  const task = tasks.find((t) => t.id === compareTaskId) || tasks[0];
  const slots = [0, 1, 2].map((i) => compareIds[i] || '');
  const setSlot = (i, v) => { const n = [...slots]; n[i] = v; setCompareIds(n.filter(Boolean)); };
  const cands = slots.map((id) => employees.find((e) => e.id === id)).filter(Boolean);
  const data = cands.map((e) => ({ e, eligible: isEligibleCandidate(task, e), score: matchScore(task, e), after: e.hours + task.weekly }));
  const eligibleScores = data.filter((d) => d.eligible).map((d) => d.score);
  const best = eligibleScores.length ? Math.max(...eligibleScores) : 0;

  return (
    <>
      <PageHeader title="Compare Candidates" desc="Compare 2–3 employees for a task using verified dataset attributes (Skill Level Tier, Department, Tenure, and Remaining Hours)." />
      <Card className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div><label className="block text-sm font-bold mb-1">Task</label><select className={inputCls} value={task.id} onChange={(e) => setCompareTaskId(e.target.value)}>{tasks.map((t) => <option key={t.id} value={t.id}>{t.id} — {t.name}</option>)}</select></div>
        {slots.map((id, i) => (
          <div key={i}><label className="block text-sm font-bold mb-1">Candidate {i + 1}{i === 2 ? ' (optional)' : ''}</label>
            <select className={inputCls} value={id} onChange={(e) => setSlot(i, e.target.value)}>
              <option value="">— Select —</option>
              {employees.filter((e) => e.id === id || !slots.includes(e.id)).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.dept} • {e.skillLevel} • {e.hours}h/{CAP}h{allocStatus(e) === 'reassign' ? ' - Overloaded' : ''})
                </option>
              ))}
            </select></div>))}
      </Card>
      {recs.some((r) => r.status === 'Pending') && (
        <Card className="p-4">
          <p className="text-xs font-extrabold text-slate-600 uppercase tracking-wider mb-2">Quick load from pending recommendations</p>
          <div className="flex flex-wrap gap-2">
            {recs.filter((r) => r.status === 'Pending').map((r) => {
              const t = tasks.find((x) => x.id === r.taskId);
              const to = employees.find((e) => e.id === r.toId);
              const base = t && to && baselineFor(t, to.id, employees);
              if (!t || !to || !base) return null;
              const on = compareTaskId === t.id && compareIds.includes(to.id) && compareIds.includes(base.id);
              return (
                <button key={r.id} aria-pressed={on} className={btn(on ? 'primary' : 'secondary', 'sm')}
                  onClick={() => { setCompareTaskId(t.id); setCompareIds([base.id, to.id]); }}>
                  {t.id}: {base.name.split(' ')[0]} vs {to.name.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </Card>
      )}
      <Card className="p-5"><div className="text-sm"><b className="text-slate-900">{task.id} {task.name}</b> • Department: <b>{task.dept}</b> • Complexity: <b>{task.complexity}</b> • Load: <b>{task.weekly} h/week</b></div></Card>
      {data.length < 2 ? <Card><Empty>Select at least 2 candidates to compare.</Empty></Card> : (
        <Card className="overflow-hidden"><div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[600px]">
            <thead><tr className="bg-slate-100 border-b border-slate-200"><th className="py-3 px-4 w-52 text-xs font-extrabold text-slate-700 uppercase">Dataset Criteria</th>
              {data.map((d) => (
                <th key={d.e.id} className="py-3 px-4 align-top">
                  <div className="flex items-center gap-2"><Avatar name={d.e.name} size="w-8 h-8" /><div><div className="font-extrabold text-slate-900">{d.e.name}</div><div className="text-xs font-normal text-slate-600">{d.e.title}</div></div></div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {!d.eligible && <Badge cls="bg-red-50 text-red-800 border-red-300" icon="alert">Excluded (Exceeds 40h Cap)</Badge>}
                    {d.eligible && d.score === best && <Badge cls="bg-emerald-50 text-emerald-800 border-emerald-300" icon="check">Best Eligible Fit</Badge>}
                  </div>
                </th>
              ))}</tr></thead>
            <tbody className="divide-y divide-slate-200">
              <tr><td className="py-3 px-4 font-bold">Suitability Score</td>{data.map((d) => <td key={d.e.id} className="py-3 px-4">{d.eligible ? <span className="text-lg font-extrabold">{d.score}%</span> : <span className="text-xs font-bold text-red-700">Ineligible (Overload)</span>}</td>)}</tr>
              <tr><td className="py-3 px-4 font-bold">Current Workload</td>{data.map((d) => <td key={d.e.id} className="py-3 px-4">{d.e.hours}h / {CAP}h ({util(d.e)}%)</td>)}</tr>
              <tr><td className="py-3 px-4 font-bold">Workload If Assigned</td>{data.map((d) => <td key={d.e.id} className="py-3 px-4"><div className="font-semibold">{r1(d.after)}h ({pct(d.after)}%)</div><div className="mt-1"><StatusBadge s={allocStatusP(pct(d.after))} /></div></td>)}</tr>
              <tr><td className="py-3 px-4 font-bold">Spare Hours Left (After)</td>{data.map((d) => <td key={d.e.id} className="py-3 px-4 font-semibold">{d.after > CAP ? <span className="text-red-700">-{r1(d.after - CAP)}h (Over limit)</span> : `${r1(CAP - d.after)}h free`}</td>)}</tr>
              <tr><td className="py-3 px-4 font-bold">Skill Level Tier</td>{data.map((d) => <td key={d.e.id} className="py-3 px-4"><div className="flex items-center gap-2"><SkillBadge level={d.e.skillLevel} /><span className="text-xs text-slate-600">({skillFitScore(d.e, task)}% match vs {task.complexity})</span></div></td>)}</tr>
              <tr><td className="py-3 px-4 font-bold">Department & Tenure</td>{data.map((d) => <td key={d.e.id} className="py-3 px-4">{d.e.dept} ({d.e.dept === task.dept ? 'Aligned' : 'Cross-dept'}) • {d.e.tenure} yrs</td>)}</tr>
              <tr><td className="py-3 px-4 font-bold">Profile</td>{data.map((d) => <td key={d.e.id} className="py-3 px-4"><button className={btn('secondary', 'sm')} onClick={() => go(`employees/${d.e.id}`)}>View profile</button></td>)}</tr>
            </tbody></table></div></Card>)}
    </>
  );
}

/* =========================================================
   PAGES — PM & SHARED
   ========================================================= */
function PMDashboard({ ctx }) {
  const { tasks, navigate: go, setSelectedTaskId } = ctx;
  const hi = tasks.filter((t) => t.priority === 'Critical' || t.priority === 'High');
  const un = tasks.filter((t) => !t.assignedId);
  return (
    <>
      <PageHeader title="Project Dashboard" desc="Overview of active tasks and unassigned tasks ready for eligible candidate allocation."
        actions={<button className={btn('primary')} onClick={() => go('candidates')}><Icon name="users" />Find Candidates</button>} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Active Pod Tasks" value={tasks.length} unit="tasks" note={<p>All current tasks</p>} icon="tasks" />
        <StatCard label="High Priority Items" value={hi.length} unit="Critical / High" note={<p>Needs prompt attention</p>} icon="alert" />
        <StatCard label="Needs Candidates" value={un.length} unit="tasks" note={<p>No assignee yet</p>} icon="users" />
      </div>
      <Card className="overflow-hidden">
        <div className="p-5 pb-3"><h2 className="text-base font-extrabold text-slate-900">Tasks Needing Candidates</h2></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm min-w-[540px]">
          <thead><tr className="bg-slate-100 border-y border-slate-200 text-xs font-extrabold text-slate-700 uppercase"><th className="py-3 px-4">Task</th><th className="py-3 px-4">Dept & Complexity</th><th className="py-3 px-4">Priority</th><th className="py-3 px-4 text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-200">{un.length === 0 ? <tr><td colSpan="4"><Empty>All tasks have an assignee.</Empty></td></tr> : un.map((t) => (
            <tr key={t.id}><td className="py-3 px-4"><div className="font-extrabold">{t.id}</div><div className="text-xs text-slate-600">{t.name}</div></td><td className="py-3 px-4"><span className="font-semibold">{t.dept}</span> • {t.complexity}</td><td className="py-3 px-4"><PriorityBadge p={t.priority} /></td>
              <td className="py-3 px-4 text-right"><button className={btn('secondary', 'sm')} onClick={() => { setSelectedTaskId(t.id); go('candidates'); }}>Find Candidates</button></td></tr>))}</tbody></table></div>
      </Card>
    </>
  );
}

function TasksPage({ ctx }) {
  const { tasks, empById, role, selectedTaskId, setSelectedTaskId, navigate: go, openAddTask } = ctx;
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const cnt = { all: tasks.length, needs: tasks.filter((t) => !t.assignedId).length, high: tasks.filter((t) => t.priority === 'Critical' || t.priority === 'High').length, prog: tasks.filter((t) => t.status === 'In Progress').length };
  const rows = tasks.filter((t) => {
    const s = q.toLowerCase();
    if (s && ![t.id, t.name, t.desc, t.dept].some((x) => x.toLowerCase().includes(s))) return false;
    if (filter === 'needs') return !t.assignedId;
    if (filter === 'high') return t.priority === 'Critical' || t.priority === 'High';
    if (filter === 'prog') return t.status === 'In Progress';
    return true;
  });
  const pg = usePaged(rows, 5, 'tasks');
  const Tab = ({ id, label, n }) => <button onClick={() => { setFilter(id); pg.reset(); }} aria-pressed={filter === id} className={btn(filter === id ? 'primary' : 'secondary', 'sm')}>{label} ({n})</button>;
  return (
    <>
      <PageHeader title={role === 'pm' ? 'Task Management' : 'Tasks Overview'} desc={role === 'pm' ? 'Manage task specifications and find eligible candidates for unstaffed tasks.' : 'Monitor all tasks and their assignees (read-only).'}
        actions={role === 'pm' && <button className={btn('primary')} onClick={openAddTask}><Icon name="plus" />Add New Task</button>} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Active Tasks" value={cnt.all} unit="tasks" note={<p>All current tasks</p>} icon="tasks" />
        <StatCard label="High Priority" value={cnt.high} unit="Critical / High" icon="alert" />
        <StatCard label="Unstaffed" value={cnt.needs} unit="tasks" note={<p>No assignee yet</p>} icon="users" />
      </div>
      <Card className="overflow-hidden">
        <div className="p-4 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50">
          <div className="flex flex-wrap gap-2"><Tab id="all" label="All" n={cnt.all} /><Tab id="needs" label="Needs Candidates" n={cnt.needs} /><Tab id="high" label="High Priority" n={cnt.high} /><Tab id="prog" label="In Progress" n={cnt.prog} /></div>
          <div className="ml-auto">
            <div className="relative"><span className="absolute inset-y-0 left-2.5 flex items-center text-slate-500"><Icon name="search" /></span><input value={q} onChange={(e) => { setQ(e.target.value); pg.reset(); }} placeholder="Search tasks..." className={`${inputCls} pl-9 w-52`} /></div>
          </div>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm min-w-[740px]">
          <thead><tr className="bg-slate-100 border-b border-slate-200 text-xs font-extrabold text-slate-700 uppercase tracking-wider"><th className="py-3 px-4">Task</th><th className="py-3 px-4">Dept</th><th className="py-3 px-4">Assigned To</th><th className="py-3 px-4 hidden xl:table-cell">Complexity</th><th className="py-3 px-4">Priority</th><th className="py-3 px-4">Workload</th><th className="py-3 px-4">Status</th>{role === 'pm' && <th className="py-3 px-4 text-right">Action</th>}</tr></thead>
          <tbody className="divide-y divide-slate-200">{pg.slice.length === 0 ? <tr><td colSpan="8"><Empty>No tasks match this filter.</Empty></td></tr> : pg.slice.map((t) => (
            <tr key={t.id} className={selectedTaskId === t.id ? 'bg-slate-100' : 'hover:bg-slate-50'}>
              <td className="py-3 px-4 max-w-xs"><div className="font-extrabold text-slate-900">{t.id} • {t.name}</div><div className="text-xs text-slate-600 break-words">{t.desc}</div></td>
              <td className="py-3 px-4 font-semibold">{t.dept}</td>
              <td className="py-3 px-4">{t.assignedId ? <span className="font-bold">{empById(t.assignedId)?.name}</span> : <Badge cls="bg-amber-50 text-amber-800 border-amber-300" icon="info">Unassigned</Badge>}</td>
              <td className="py-3 px-4 hidden xl:table-cell">{t.complexity}</td><td className="py-3 px-4"><PriorityBadge p={t.priority} /></td>
              <td className="py-3 px-4 whitespace-nowrap"><div className="font-bold">{t.hours} h total</div><div className="text-xs text-slate-600">{t.weekly} h/week</div></td>
              <td className="py-3 px-4"><Badge cls={TASK_STATUS_META[t.status]}>{t.status}</Badge></td>
              {role === 'pm' && <td className="py-3 px-4 text-right">{!t.assignedId ? <button className={btn('primary', 'sm')} onClick={() => { setSelectedTaskId(t.id); go('candidates'); }}>Find Candidates</button> : <span className="text-xs text-slate-500">—</span>}</td>}
            </tr>))}</tbody></table></div>
        <Pager {...pg.pagerProps} />
      </Card>
    </>
  );
}

function CandidatesPage({ ctx }) {
  const { tasks, employees, selectedTaskId, setSelectedTaskId, requestApprove, navigate: go } = ctx;
  const unassigned = tasks.filter((t) => !t.assignedId);
  const task = unassigned.find((t) => t.id === selectedTaskId) || unassigned[0];
  if (!task) return (<><PageHeader title="Candidate Allocation" /><Card className="p-8 text-center"><div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 flex items-center justify-center mb-3"><Icon name="check" className="w-6 h-6" /></div><h2 className="font-extrabold text-slate-900">All tasks have an assignee</h2><button className={`${btn('primary')} mt-4`} onClick={() => go('tasks')}>Back to Tasks</button></Card></>);

  // Strictly exclude overloaded employees (>=40h) and those whose remaining hours are insufficient for this task
  const eligible = employees
    .filter((e) => isEligibleCandidate(task, e))
    .map((e) => ({ e, score: matchScore(task, e) }))
    .sort((a, b) => b.score - a.score);
  const top = eligible.slice(0, 3);
  const excludedCount = employees.length - eligible.length;

  return (
    <>
      <PageHeader title="Candidate Allocation" desc="Top eligible candidates ranked by Skill Level match (40%), Remaining Spare Hours (40%), and Department/Tenure (20%). Overloaded staff (>40h) are automatically excluded." />
      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[240px] flex-1"><label className="block text-sm font-bold mb-1">Task that needs a candidate</label>
            <select className={inputCls} value={task.id} onChange={(e) => setSelectedTaskId(e.target.value)}>{unassigned.map((t) => <option key={t.id} value={t.id}>{t.id} — {t.name}</option>)}</select></div>
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <PriorityBadge p={task.priority} />
            <Badge cls="bg-slate-100 text-slate-800 border-slate-300">{task.dept}</Badge>
            <Badge cls="bg-slate-100 text-slate-800 border-slate-300">Complexity: {task.complexity}</Badge>
            <Badge cls="bg-slate-100 text-slate-800 border-slate-300">{task.weekly} h/week</Badge>
          </div>
        </div>
        {excludedCount > 0 && (
          <p className="text-xs text-slate-500 mt-3 flex items-center gap-1.5">
            <Icon name="info" className="w-4 h-4 shrink-0" />
            <span>{excludedCount} employees were automatically excluded because they are already at/above 100% capacity (40h/week) or lack {task.weekly}h of spare weekly headroom.</span>
          </p>
        )}
      </Card>

      {top.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-amber-50 border border-amber-300 text-amber-800 flex items-center justify-center mb-3"><Icon name="alert" className="w-6 h-6" /></div>
          <h2 className="font-extrabold text-slate-900">No Eligible Candidates Available</h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">Every employee either exceeds the 40-hour weekly capacity limit or has fewer than {task.weekly} spare hours remaining. Reduce workload on overloaded staff first.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {top.map(({ e, score }, i) => {
            const buf = CAP - e.hours;
            const after = buf - task.weekly;
            const afterHours = e.hours + task.weekly;
            const label = after <= 2 ? 'Tight Buffer' : buf >= 14 ? 'High Spare Capacity' : 'Balanced Headroom';
            return (
              <Card key={e.id} className={`p-5 flex flex-col ${i === 0 ? 'border-2 border-slate-900' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0"><Avatar name={e.name} size="w-10 h-10" /><div className="min-w-0"><h3 className="font-extrabold text-slate-900 truncate">{e.name}</h3><p className="text-xs text-slate-600 truncate">{e.title}</p></div></div>
                  <div className="text-center bg-slate-100 border border-slate-300 rounded-xl px-2.5 py-1"><div className="text-sm font-extrabold">{score}%</div><div className="text-[9px] font-extrabold uppercase">Suitability</div></div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {i === 0 && <Badge cls="bg-emerald-50 text-emerald-800 border-emerald-300" icon="check">Best Eligible Match</Badge>}
                  <SkillBadge level={e.skillLevel} />
                  <StatusBadge s={allocStatus(e)} />
                </div>
                <div className="mt-4">
                  <div className="flex justify-between gap-2 text-xs font-bold text-slate-700 mb-1">
                    <span>Remaining Headroom ({label})</span>
                    <span>{r1(buf)}h free → {r1(after)}h left</span>
                  </div>
                  <Bar value={Math.max(0, Math.min(100, (after / CAP) * 100))} color={after <= 2 ? 'bg-amber-500' : 'bg-emerald-600'} />
                  <div className="text-[11px] text-slate-500 mt-1">Post-assignment load: <b>{r1(afterHours)}h / {CAP}h ({pct(afterHours)}%)</b></div>
                </div>
                <div className="mt-4 flex-1 border-t border-slate-200 pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-slate-600">Skill Level vs Task ({task.complexity}):</span><b className="text-slate-900">{e.skillLevel} ({skillFitScore(e, task)}%)</b></div>
                  <div className="flex justify-between"><span className="text-slate-600">Department Alignment:</span><b className="text-slate-900">{e.dept} ({e.dept === task.dept ? 'Exact Match' : 'Cross-Dept'})</b></div>
                  <div className="flex justify-between"><span className="text-slate-600">Experience Tenure:</span><b className="text-slate-900">{e.tenure} years</b></div>
                </div>
                <button className={`${btn(i === 0 ? 'primary' : 'secondary')} mt-5 w-full`} onClick={() => requestApprove(task.id, e.id)}>Assign Candidate</button>
              </Card>);
          })}
        </div>
      )}
    </>
  );
}

/* =========================================================
   APP
   ========================================================= */
export default function App() {
  const [user, setUser] = useState(null);
  const [path, setPath] = useState(parseHash());
  const [navStack, setNavStack] = useState(['dashboard']);
  const [employees, setEmployees] = useState(initialEmployees);
  const [tasks, setTasks] = useState(initialTasks);
  const [triage, setTriage] = useState(initialTriage);
  const [recs, setRecs] = useState(initialRecs);
  const [history, setHistory] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('TSK-203');
  const [compareIds, setCompareIds] = useState(['EMP-8842', 'EMP-6403']);
  const [compareTaskId, setCompareTaskId] = useState('TSK-802');
  const [empPreset, setEmpPreset] = useState('all');
  const [lastCheck, setLastCheck] = useState('');
  const [toastState, setToastState] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [check, setCheck] = useState(null);
  const [collapsed, setCollapsed] = useState(typeof window !== 'undefined' && window.innerWidth < 1280);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [gq, setGq] = useState('');
  const [bellOpen, setBellOpen] = useState(false);
  const [focusTaskId, setFocusTaskId] = useState(null);
  const empRef = useRef(employees);
  empRef.current = employees;

  useEffect(() => {
    const on = () => setPath(parseHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1279px)');
    const on = () => setCollapsed(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  useEffect(() => {
    if (!toastState) return undefined;
    const t = setTimeout(() => setToastState(null), 4500);
    return () => clearTimeout(t);
  }, [toastState]);

  const role = user ? user.role : null;
  const page = path[0] || 'dashboard';
  const allowed = role ? MENUS[role].flatMap((g) => g.items.map((i) => i.id)) : [];

  useEffect(() => {
    if (!user) { if (path[0] !== 'login') navigate('login'); return; }
    if (path[0] === 'login' || !path[0] || !allowed.includes(path[0])) navigate('dashboard');
  }, [user, path]); // eslint-disable-line

  const toast = (type, msg) => setToastState({ type, msg, k: Date.now() });
  const askConfirm = (cfg) => setConfirm(cfg);
  const empById = (id) => employees.find((e) => e.id === id);

  const go = (to) => {
    setBellOpen(false);
    setGq('');
    setNavStack((prev) => (prev[prev.length - 1] === to ? prev : [...prev, to]));
    navigate(to);
  };

  const goBack = () => {
    setBellOpen(false);
    setGq('');
    if (navStack.length > 1) {
      const nextStack = navStack.slice(0, -1);
      const prevRoute = nextStack[nextStack.length - 1];
      setNavStack(nextStack);
      navigate(prevRoute);
    } else if (page !== 'dashboard' || path.length > 1) {
      setNavStack(['dashboard']);
      navigate('dashboard');
    }
  };

  const login = (r, email) => {
    setUser(r === 'hr'
      ? { role: 'hr', roleName: 'HR Manager', name: 'Elena Rostova', email, phone: '' }
      : { role: 'pm', roleName: 'Project Manager (Eng Pod A)', name: 'John Doe', email, phone: '' });
    setNavStack(['dashboard']);
    navigate('dashboard');
    toast('success', r === 'hr' ? 'Signed in as HR Manager.' : 'Signed in to the PM workspace.');
  };
  const logout = () => {
    askConfirm({ title: 'Log out?', body: <p>You will be signed out of this session.</p>, confirmLabel: 'Log out', onConfirm: () => { setUser(null); setMobileOpen(false); setNavStack(['dashboard']); navigate('login'); toast('info', 'You have been logged out.'); } });
  };

  const addHistory = (e) => setHistory((p) => [{ id: Date.now() + Math.random(), time: nowStr(), by: user.name, ...e }, ...p]);

  const impactBody = (task, to) => {
    const from = empById(task.assignedId);
    return (
      <div className="space-y-3">
        <p>{from ? <>Move <b>{task.id} {task.name}</b> from <b>{from.name}</b> to <b>{to.name}</b>?</> : <>Assign <b>{task.id} {task.name}</b> to <b>{to.name}</b>?</>}</p>
        <ul className="list-disc pl-5 space-y-1">
          {from && <li>{from.name}: {from.hours}h ({util(from)}%) → {r1(from.hours - task.weekly)}h ({pct(from.hours - task.weekly)}%) — <i>workload reduced</i></li>}
          <li>{to.name}: {to.hours}h ({util(to)}%) → {r1(to.hours + task.weekly)}h ({pct(to.hours + task.weekly)}%) • {r1(CAP - (to.hours + task.weekly))}h spare remaining</li>
        </ul>
        {pct(to.hours + task.weekly) > 100 && <p className="text-red-700 font-semibold flex items-start gap-1"><Icon name="alert" className="w-4 h-4 mt-0.5 shrink-0" />Warning: This candidate's workload will exceed 100% of capacity.</p>}
      </div>
    );
  };

  const applyAssignment = (taskId, toId) => {
    const task = tasks.find((t) => t.id === taskId);
    const to = empById(toId);
    const from = empById(task.assignedId);
    setEmployees((p) => p.map((e) => (e.id === from?.id ? { ...e, hours: r1(e.hours - task.weekly) } : e.id === toId ? { ...e, hours: r1(e.hours + task.weekly) } : e)));
    setTasks((p) => p.map((t) => (t.id === taskId ? { ...t, assignedId: toId, status: 'In Progress' } : t)));
    setTriage((p) => p.filter((i) => i.taskId !== taskId));
    setRecs((p) => p.map((r) => (r.taskId === taskId && r.status === 'Pending' ? { ...r, status: r.toId === toId ? 'Accepted' : 'Superseded' } : r)));
    addHistory({ taskId, action: 'Approved', from: from?.name, to: to.name });
    toast('success', `${task.id} was successfully ${from ? 'moved' : 'assigned'} to ${to.name}.`);
  };
  const requestApprove = (taskId, toId) => {
    const task = tasks.find((t) => t.id === taskId);
    const to = empById(toId);
    if (!task || !to) return;
    askConfirm({ title: 'Confirm approval', body: impactBody(task, to), confirmLabel: 'Yes, Approve', onConfirm: () => applyAssignment(taskId, toId) });
  };
  const requestKeep = (taskId) => {
    const task = tasks.find((t) => t.id === taskId);
    const from = empById(task.assignedId);
    askConfirm({ title: 'Keep the current assignee?', body: <p>The recommendation for <b>{task.id}</b> will be dismissed and <b>{from?.name}</b> remains the assignee.</p>, confirmLabel: 'Yes, Keep Current', onConfirm: () => {
      setTriage((p) => p.filter((i) => i.taskId !== taskId));
      setRecs((p) => p.map((r) => (r.taskId === taskId && r.status === 'Pending' ? { ...r, status: 'Dismissed' } : r)));
      addHistory({ taskId, action: 'Kept', from: from?.name, to: from?.name });
      toast('info', `${task.id} stays with ${from?.name}.`);
    } });
  };

  const runCheck = () => {
    setCheck({ phase: 'running' });
    setTimeout(() => {
      const list = empRef.current;
      const c = { reassign: 0, sub: 0, optimal: 0 };
      list.forEach((e) => { c[allocStatus(e)]++; });
      setLastCheck(nowStr());
      setCheck({ phase: 'done', result: c, total: list.length });
    }, 1500);
  };

  const createTask = (f) => {
    let n = tasks.length + 1; let id = `TSK-${900 + n}`;
    while (tasks.some((t) => t.id === id)) { n++; id = `TSK-${900 + n}`; }
    setTasks((p) => [{ id, name: f.name, desc: f.desc || 'No description.', dept: f.dept, complexity: f.complexity, priority: f.priority, hours: f.hours, weekly: f.weekly, status: 'Needs Candidates', assignedId: null }, ...p]);
    setSelectedTaskId(id); setShowAdd(false);
    toast('success', `Task ${id} was added.`);
  };

  const ctx = { role, employees, tasks, triage, recs, history, empById, navigate: go, goBack, requestApprove, requestKeep, runCheck, lastCheck, selectedTaskId, setSelectedTaskId, compareIds, setCompareIds, compareTaskId, setCompareTaskId, empPreset, setEmpPreset, focusTaskId, setFocusTaskId, openAddTask: () => setShowAdd(true), askConfirm, setRecs, toast };

  if (!user) {
    return (
      <>
        <Toast toast={toastState} onClose={() => setToastState(null)} />
        <LoginPage onLogin={login} onForgot={(email) => askConfirm({ title: 'Reset Password', hideCancel: true, confirmLabel: 'OK',
          body: <p>{emailOk(email) ? 'If this account exists, password reset instructions have been sent to the registered email address. Please check your inbox.' : 'Please enter a valid work email address first.'}</p> })} />
        <ConfirmDialog cfg={confirm} onClose={() => setConfirm(null)} />
      </>
    );
  }

  const menu = findMenu(role, page);
  const crumbs = [{ label: 'Home', to: 'dashboard' }];
  if (menu) {
    if (page !== 'dashboard') crumbs.push({ label: menu.group.charAt(0) + menu.group.slice(1).toLowerCase() });
    crumbs.push({ label: menu.item.label, to: path[1] ? page : undefined });
    if (page === 'employees' && path[1]) crumbs.push({ label: empById(path[1])?.name || path[1] });
  }
  const canGoBack = navStack.length > 1 || page !== 'dashboard' || path.length > 1;

  const s = gq.trim().toLowerCase();
  const results = s ? [
    ...(role === 'hr' ? employees.filter((e) => [e.name, e.id, e.title, e.skillLevel].some((x) => x.toLowerCase().includes(s))).map((e) => ({ key: e.id, label: e.name, sub: `${e.id} • ${e.title} (${e.skillLevel})`, onClick: () => go(`employees/${e.id}`) })) : []),
    ...tasks.filter((t) => [t.id, t.name, t.dept].some((x) => x.toLowerCase().includes(s))).map((t) => ({ key: t.id, label: `${t.id} ${t.name}`, sub: `Task • ${t.dept}`, onClick: () => { setSelectedTaskId(t.id); go('tasks'); } })),
  ].slice(0, 6) : [];

  const unassigned = tasks.filter((t) => !t.assignedId);
  const notifications = [
    ...(role === 'hr' ? triage.map((i) => {
      const v = triageView(i, employees, tasks);
      if (!v) return null;
      return {
        key: `tri-${i.taskId}`, icon: 'alert', cls: STATUS_META.reassign.cls,
        title: `${i.taskId} needs a decision`,
        desc: `${v.task.name} • ${v.trigger} • Eligible: ${v.prop.name}`,
        actionLabel: 'Review',
        onOpen: () => { setFocusTaskId(i.taskId); go('dashboard'); },
      };
    }).filter(Boolean) : []),
    ...(role === 'pm' && unassigned.length > 0 ? [{
      key: 'pm-unassigned', icon: 'users', cls: STATUS_META.sub.cls,
      title: `${unassigned.length} ${unassigned.length === 1 ? 'task needs' : 'tasks need'} a candidate`,
      desc: unassigned.slice(0, 3).map((t) => t.id).join(', ') + (unassigned.length > 3 ? ', ...' : ''),
      actionLabel: 'Find candidates',
      onOpen: () => go('candidates'),
    }] : []),
    ...history.slice(0, 5).map((h) => ({
      key: `h-${h.id}`,
      icon: h.action === 'Approved' ? 'check' : 'info',
      cls: h.action === 'Approved' ? STATUS_META.optimal.cls : 'bg-slate-100 text-slate-700 border-slate-300',
      title: h.action === 'Approved' ? `${h.taskId} reassignment approved` : `${h.taskId} kept with current assignee`,
      desc: `${h.from || '—'} → ${h.to || '—'}`,
      time: h.time,
      ...(role === 'hr' ? { actionLabel: 'View log', onOpen: () => go('status') } : {}),
    })),
  ];
  const badgeCount = role === 'hr' ? triage.length : unassigned.length;

  let content = null;
  if (page === 'dashboard') content = role === 'hr' ? <HRDashboard ctx={ctx} /> : <PMDashboard ctx={ctx} />;
  else if (page === 'employees') content = path[1] ? <EmployeeDetail ctx={ctx} id={path[1]} /> : <EmployeesPage ctx={ctx} />;
  else if (page === 'tasks') content = <TasksPage ctx={ctx} />;
  else if (page === 'candidates') content = <CandidatesPage ctx={ctx} />;
  else if (page === 'analysis') content = <AnalysisPage ctx={ctx} />;
  else if (page === 'status') content = <StatusPage ctx={ctx} />;
  else if (page === 'recommendations') content = <RecommendationsPage ctx={ctx} />;
  else if (page === 'compare') content = <ComparePage ctx={ctx} />;

  const sideProps = { menus: MENUS[role], page, user, onProfile: () => { setShowProfile(true); setMobileOpen(false); }, onLogout: logout };

  return (
    <div className="h-screen flex bg-slate-50 text-slate-800 antialiased font-sans overflow-hidden">
      <Toast toast={toastState} onClose={() => setToastState(null)} />

      <aside className={`hidden md:flex shrink-0 bg-[#0f172a] text-slate-300 border-r border-slate-800 transition-all duration-200 ${collapsed ? 'w-20' : 'w-64'}`}>
        <div className="w-full"><SidebarBody {...sideProps} go={go} compact={collapsed} showToggle onToggle={() => setCollapsed(!collapsed)} /></div>
      </aside>
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div className="w-72 max-w-[85vw] bg-[#0f172a] text-slate-300 shadow-2xl"><SidebarBody {...sideProps} go={(p) => { go(p); setMobileOpen(false); }} compact={false} showToggle={false} /></div>
          <div className="flex-1 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-3 sm:px-4 md:px-6 py-3 flex items-center gap-3 shadow-sm">
          <button className="md:hidden p-2 rounded-lg border border-slate-300 cursor-pointer" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Icon name="menu" className="w-5 h-5" /></button>
          <div className="relative flex-1 min-w-0 max-w-xl">
            <span className="absolute inset-y-0 left-3 flex items-center text-slate-500"><Icon name="search" /></span>
            <input value={gq} onChange={(e) => setGq(e.target.value)} placeholder={role === 'hr' ? 'Search employees or tasks...' : 'Search tasks...'} className={`${inputCls} pl-10`} />
            {s && (
              <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-slate-300 rounded-xl shadow-xl z-30 overflow-hidden">
                {results.length === 0 ? <div className="px-4 py-3 text-sm text-slate-500">No results.</div> : results.map((r) => (
                  <button key={r.key} onClick={r.onClick} className="w-full text-left px-4 py-2.5 hover:bg-slate-100 cursor-pointer"><div className="text-sm font-bold text-slate-900 truncate">{r.label}</div><div className="text-xs text-slate-600 truncate">{r.sub}</div></button>))}
              </div>)}
          </div>
          <div className="ml-auto flex items-center gap-3 shrink-0">
            <button onClick={() => setBellOpen(true)} aria-label="Notifications" className="relative p-2 rounded-full border border-slate-300 hover:bg-slate-100 cursor-pointer">
              <Icon name="bell" className="w-5 h-5" />
              {badgeCount > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">{badgeCount}</span>}
            </button>
            <button onClick={() => setShowProfile(true)} title="Edit profile" className="flex items-center gap-2 px-2 xl:px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 cursor-pointer text-left">
              <Avatar name={user.name} size="w-7 h-7" /><div className="hidden xl:block leading-tight max-w-[160px]"><div className="text-xs font-extrabold text-slate-900 truncate">{user.name}</div><div className="text-[11px] text-slate-600 truncate">{user.roleName}</div></div>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-6 space-y-6 max-w-[1600px] mx-auto">
            <div className="flex flex-wrap items-center gap-3">
              {canGoBack && (
                <button type="button" onClick={goBack} className={btn('secondary', 'sm')}>
                  <Icon name="arrowLeft" className="w-4 h-4" />
                  Back
                </button>
              )}
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-600">
                {crumbs.map((c, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <span aria-hidden="true">/</span>}
                    {c.to && i < crumbs.length - 1 ? <button onClick={() => go(c.to)} className="hover:underline text-slate-800 cursor-pointer">{c.label}</button> : <span className={i === crumbs.length - 1 ? 'text-slate-900 font-extrabold' : ''}>{c.label}</span>}
                  </React.Fragment>))}
              </nav>
            </div>
            {content}
          </div>
        </main>

        <footer className="bg-white border-t border-slate-200 px-4 md:px-6 py-2.5 text-xs font-semibold text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <span>© Allocalens Enterprise Workspace</span><span>Role: {user.roleName}</span>
        </footer>
      </div>

      {bellOpen && <NotificationsModal items={notifications} onClose={() => setBellOpen(false)} />}
      {showProfile && <ProfileModal user={user} onClose={() => setShowProfile(false)} onSave={(f) => { setUser({ ...user, ...f, name: f.name.trim() }); setShowProfile(false); toast('success', 'Profile updated.'); }} />}
      {showAdd && <AddTaskModal onClose={() => setShowAdd(false)} onCreate={createTask} />}
      {check && (
        <Modal z="z-[60]" title="System Allocation Check" onClose={() => check.phase === 'done' && setCheck(null)}
          footer={check.phase === 'done' && <><button className={btn('secondary')} onClick={() => setCheck(null)}>Close</button><button className={btn('primary')} onClick={() => { setCheck(null); go('analysis'); }}>View Analysis</button></>}>
          {check.phase === 'running' ? (
            <div className="flex flex-col items-center py-6 gap-3"><div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-slate-900 animate-spin" /><p className="font-semibold">Analyzing {fmt(employees.length)} employees and {tasks.length} tasks...</p></div>
          ) : (
            <div className="space-y-3">
              <p className="font-semibold text-slate-900">Check completed on {lastCheck}.</p>
              <ul className="space-y-2">{['optimal', 'sub', 'reassign'].map((k) => <li key={k} className="flex items-center justify-between gap-2"><StatusBadge s={k} /><b>{fmt(check.result[k])} employees</b></li>)}</ul>
              <p className="text-sm">The triage queue currently has <b>{triage.length}</b> {triage.length === 1 ? 'item' : 'items'} waiting for a decision.</p>
            </div>)}
        </Modal>
      )}
      <ConfirmDialog cfg={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}