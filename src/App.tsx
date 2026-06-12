import React, { useState, useEffect } from 'react';
import { format, startOfWeek, addDays, subWeeks, addWeeks, startOfToday } from 'date-fns';
import './index.css';

// --- TYPES ---
type ScheduleBlock = { id: string; time: number; label: string; height: number; repeat?: 'none' | 'daily' | 'weekly' | 'monthly'; originalDateStr?: string; color?: string };
type ScheduleMap = Record<string, ScheduleBlock[]>;
type PriorityType = 'none' | 'red' | 'yellow' | 'green';
type QuadrantItemType = { id: string, text: string, done: boolean, priority: PriorityType, dueDate?: string, energy?: 'high' | 'mid' | 'low' };
type StartupTaskType = { id: string, project: string, title: string, status: 'todo' | 'inprogress' | 'done', color: string, dueDate?: string, energy?: 'high' | 'mid' | 'low', subtasks?: { id: string, text: string, done: boolean }[] };

declare global {
  interface Window {
    api: {
      loadData: () => Promise<any>;
      saveData: (data: any) => Promise<boolean>;
    };
  }
}

const HOURS = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23];

// --- QUADRANT LIST ---
type QuadrantListProps = {
  id: string; title: string; icon: string; items: QuadrantItemType[];
  onToggle: (l: string, i: string) => void; onDelete: (l: string, i: string) => void;
  onEdit: (l: string, i: string, t: string) => void; onAdd: (l: string, t: string) => void;
  onPriorityChange: (l: string, i: string) => void; onSendToSchedule: (t: string) => void;
  onDropItem: (s: string, t: string, i: string) => void;
  onTitleChange: (id: string, newTitle: string) => void;
  onSetDueDate: (l: string, i: string, date: string) => void;
  onEnergyChange: (l: string, i: string) => void;
  onApplyTemplate: (l: string) => void;
  onStartPomodoro?: (id: string, text: string) => void;
};
const QuadrantList = ({ id, title, icon, items, onToggle, onDelete, onEdit, onAdd, onPriorityChange, onSendToSchedule, onDropItem, onTitleChange, onSetDueDate, onEnergyChange, onApplyTemplate, onStartPomodoro }: QuadrantListProps) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newItemText, setNewItemText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  // Auto-collapse when empty
  useEffect(() => {
    if (items.length === 0 && !showAdd) {
      setIsCollapsed(true);
    } else if (items.length > 0) {
      setIsCollapsed(false);
    }
  }, [items.length, showAdd]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isTitleEditing, setIsTitleEditing] = useState(false);
  const [titleInput, setTitleInput] = useState(title);
  const [sortMode, setSortMode] = useState<'none' | 'priority'>('none');
  const [hideCompleted, setHideCompleted] = useState(false);
  const [dateEditingId, setDateEditingId] = useState<string | null>(null);

  const doneCount = items.filter(it => it.done).length;
  const progressPercent = items.length === 0 ? 0 : (doneCount / items.length) * 100;

  let displayItems = [...items];
  if (hideCompleted) displayItems = displayItems.filter(i => !i.done);
  if (sortMode === 'priority') {
    const pMap = { 'red': 3, 'yellow': 2, 'green': 1, 'none': 0 };
    displayItems.sort((a, b) => pMap[b.priority] - pMap[a.priority]);
  }

  const handleAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && newItemText.trim()) { onAdd(id, newItemText.trim()); setNewItemText(''); setShowAdd(false); }
    if (e.key === 'Escape') setShowAdd(false);
  };
  const saveEdit = (itemId: string) => { if (editText.trim()) onEdit(id, itemId, editText.trim()); setEditingId(null); };
  const saveTitle = () => { if (titleInput.trim()) onTitleChange(id, titleInput.trim()); setIsTitleEditing(false); };

  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData('itemId', itemId); e.dataTransfer.setData('sourceListId', id);
    setTimeout(() => document.getElementById(`qitem-${itemId}`)?.classList.add('dragging'), 0);
  };
  const handleDragEnd = (itemId: string) => document.getElementById(`qitem-${itemId}`)?.classList.remove('dragging');
  
  return (
    <div className={`quadrant-section ${isDragOver ? 'drag-over' : ''}`} onDragOver={e=>{e.preventDefault();setIsDragOver(true)}} onDragLeave={()=>setIsDragOver(false)} onDrop={e=>{e.preventDefault();setIsDragOver(false);const itemId=e.dataTransfer.getData('itemId');const source=e.dataTransfer.getData('sourceListId');if(source!==id) onDropItem(source,id,itemId);}}>
      <div className="quadrant-header">
        <div className="quadrant-title-group" onClick={() => setIsCollapsed(!isCollapsed)}>
          <span style={{ fontSize: '14px' }}>{icon}</span>
          {isTitleEditing ? (
            <input autoFocus value={titleInput} onChange={e => setTitleInput(e.target.value)} onBlur={saveTitle} onKeyDown={e => {if(e.key==='Enter')saveTitle(); if(e.key==='Escape')setIsTitleEditing(false);}} onClick={e => e.stopPropagation()} style={{ background: 'transparent', border: '1px solid var(--border-medium)', color: 'var(--text-primary)', padding: '2px 4px', fontSize: '14px', width: '100px' }} />
          ) : (
            <h3 className="quadrant-title" style={{ margin: 0, padding: 0, border: 'none', fontSize: '14px', cursor: 'text' }} onDoubleClick={(e) => {e.stopPropagation(); setIsTitleEditing(true); setTitleInput(title);}}>{title}</h3>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button className="action-btn" title="Sort by Priority" onClick={(e) => {e.stopPropagation(); setSortMode(s => s === 'none' ? 'priority' : 'none');}} style={{ opacity: sortMode === 'priority' ? 1 : 0.5 }}>↕️</button>
          <button className="action-btn" title="Hide Completed" onClick={(e) => {e.stopPropagation(); setHideCompleted(h => !h);}} style={{ opacity: hideCompleted ? 1 : 0.5 }}>{hideCompleted ? '👁️' : '🙈'}</button>
          <button className="action-btn" title="Use Routine Template" onClick={(e) => { e.stopPropagation(); onApplyTemplate(id); }}>📦</button>
          <button className="add-btn" onClick={(e) => { e.stopPropagation(); setShowAdd(true); if(isCollapsed) setIsCollapsed(false); }}>+</button>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', cursor: 'pointer' }} onClick={() => setIsCollapsed(!isCollapsed)}>{isCollapsed ? '▼' : '▲'}</span>
        </div>
      </div>
      {!isCollapsed && (
        <div style={{ animation: 'fadeIn 0.2s ease-out' }}>
          <div className="quadrant-progress-container">
            <div className="quadrant-progress-bar"><div className="quadrant-progress-fill" style={{ width: `${progressPercent}%` }} /></div>
            <div className="quadrant-progress-text">{doneCount}/{items.length} completed</div>
          </div>
          <ul className="quadrant-list">
            {displayItems.map((item) => (
              <li id={`qitem-${item.id}`} key={item.id} className={`quadrant-item ${item.done ? 'strikethrough' : ''}`} onClick={() => onToggle(id, item.id)} draggable onDragStart={(e) => handleDragStart(e, item.id)} onDragEnd={() => handleDragEnd(item.id)}>
                <div className={`priority-dot ${item.priority}`} onClick={(e) => { e.stopPropagation(); onPriorityChange(id, item.id); }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  {editingId === item.id ? (
                    <input autoFocus className="quadrant-input" value={editText} onChange={e => setEditText(e.target.value)} onBlur={() => saveEdit(item.id)} onKeyDown={e => {if(e.key==='Enter')saveEdit(item.id); if(e.key==='Escape')setEditingId(null)}} onClick={e => e.stopPropagation()} style={{ flex: 1 }} />
                  ) : <span className="item-text" onDoubleClick={(e) => {e.stopPropagation();setEditingId(item.id);setEditText(item.text)}}>{item.text} {item.energy === 'high' && <span style={{fontSize:'10px'}} title="High Energy">🔴⚡</span>}{item.energy === 'mid' && <span style={{fontSize:'10px'}} title="Mid Energy">🟡⚡</span>}{item.energy === 'low' && <span style={{fontSize:'10px'}} title="Low Energy">🔵⚡</span>}</span>}
                  
                  {item.dueDate && dateEditingId !== item.id && (
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }} onClick={(e) => {e.stopPropagation(); setDateEditingId(item.id);}}>Due: {item.dueDate}</span>
                  )}
                  {dateEditingId === item.id && (
                    <input type="date" autoFocus value={item.dueDate || ''} onChange={(e) => { onSetDueDate(id, item.id, e.target.value); setDateEditingId(null); }} onBlur={() => setDateEditingId(null)} onClick={(e) => e.stopPropagation()} style={{ fontSize: '10px', marginTop: '2px', background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--border-medium)' }} />
                  )}
                </div>
                <div className="item-actions">
                  {onStartPomodoro && <button className="action-btn" title="Start Pomodoro" onClick={(e) => { e.stopPropagation(); onStartPomodoro(item.id, item.text); }}>🍅</button>}
                  <button className="action-btn" title="Set Energy" onClick={(e) => { e.stopPropagation(); onEnergyChange(id, item.id); }}>⚡</button>
                  <button className="action-btn" title="Set Due Date" onClick={(e) => { e.stopPropagation(); setDateEditingId(item.id); }}>⏳</button>
                  <button className="action-btn schedule" title="Send to Schedule" onClick={(e) => { e.stopPropagation(); onSendToSchedule(item.text); }}>🗓️</button>
                  <button className="action-btn delete" title="Delete" onClick={(e) => { e.stopPropagation(); onDelete(id, item.id); }}>×</button>
                </div>
              </li>
            ))}
            {showAdd && <li className="quadrant-item" style={{ marginTop: '4px' }}><span className="bullet">+</span> <input autoFocus className="quadrant-input" placeholder="Type and press Enter..." value={newItemText} onChange={e => setNewItemText(e.target.value)} onKeyDown={handleAdd} onBlur={() => setShowAdd(false)} /></li>}
          </ul>
        </div>
      )}
    </div>
  );
};


// --- CUSTOM COMPONENTS ---
const CustomSelect = ({ value, onChange, options, style }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedLabel = options.find((o: any) => o.value === value)?.label || value;

  return (
    <div style={{ position: 'relative', width: '100%', ...style }}>
      <div 
        className="form-select" 
        style={{ paddingRight: '2.5rem', userSelect: 'none', borderColor: isOpen ? 'var(--accent-blue)' : '' }} 
        onClick={() => setIsOpen(!isOpen)}
      >
        {selectedLabel}
      </div>
      {isOpen && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setIsOpen(false)} />
          <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '8px', background: 'var(--paper-color)', border: '1px solid var(--border-medium)', borderRadius: '12px', zIndex: 100, overflowY: 'auto', maxHeight: '200px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)', animation: 'slideDown 0.15s ease-out' }}>
            {options.map((o: any) => (
              <div 
                key={o.value}
                onClick={() => { onChange(o.value); setIsOpen(false); }}
                style={{ padding: '12px 16px', cursor: 'pointer', background: value === o.value ? 'rgba(50, 173, 230, 0.15)' : 'transparent', color: value === o.value ? 'var(--accent-blue)' : 'var(--text-primary)', fontWeight: value === o.value ? 'bold' : 'normal', fontSize: '14px' }}
                className="hover-bg-light"
              >
                {o.label}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const MonthYearPicker = ({ currentDate, onChange }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(currentDate.getFullYear());
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  useEffect(() => { setViewYear(currentDate.getFullYear()); }, [currentDate, isOpen]);

  return (
    <div style={{ position: 'relative' }}>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{ minWidth: '110px', textAlign: 'center', fontSize: '15px', fontWeight: 'bold', color: 'var(--text-primary)', cursor: 'pointer', padding: '6px 8px', borderRadius: '8px', transition: 'background 0.2s' }}
        className="hover-bg-pill"
      >
        {format(currentDate, 'MMMM yyyy')}
      </div>
      
      {isOpen && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setIsOpen(false)} />
          <div style={{ position: 'absolute', bottom: '100%', left: '0', marginBottom: '12px', background: 'var(--paper-color)', border: '1px solid var(--border-medium)', borderRadius: '16px', padding: '1rem', width: '250px', zIndex: 100, boxShadow: '0 -10px 40px rgba(0,0,0,0.5)', animation: 'slideUp 0.15s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <button className="nav-btn" onClick={() => setViewYear((y:number) => y - 1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg></button>
              <span style={{ fontWeight: 'bold', fontSize: '16px' }}>{viewYear}</span>
              <button className="nav-btn" onClick={() => setViewYear((y:number) => y + 1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {months.map((m, i) => {
                const isSelected = currentDate.getMonth() === i && currentDate.getFullYear() === viewYear;
                return (
                  <div 
                    key={m}
                    onClick={() => { onChange(new Date(viewYear, i, 1)); setIsOpen(false); }}
                    style={{ padding: '10px 8px', textAlign: 'center', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: isSelected ? 'bold' : 'normal', background: isSelected ? 'var(--accent-blue)' : 'transparent', color: isSelected ? '#fff' : 'var(--text-secondary)' }}
                    className="hover-bg-light"
                  >
                    {m}
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// --- MAIN APP COMPONENT ---
export default function App() {
  const [activeView, setActiveView] = useState<'overview' | 'inbox' | 'priority' | 'startups' | 'analytics' | 'shop'>('overview');
  const [schedule, setSchedule] = useState<ScheduleMap>({});
  
  // Settings & Profile
  const [playerName, setPlayerName] = useState('PLANNER PRO');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [cmdSearch, setCmdSearch] = useState('');
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>('12h');
  
  const [exp, setExp] = useState(0);
  const level = Math.floor(exp / 100) + 1;
  const currentLevelExp = exp % 100;
  
  const earnExp = (amount: number) => setExp(e => e + amount);

  // Core Data States
  const [quadrants, setQuadrants] = useState<{ [key: string]: QuadrantItemType[] }>({
    work: [], home: [], friends: [], passion: []
  });
  const [quadrantTitles, setQuadrantTitles] = useState({
    work: 'Work & Career', home: 'Home & Admin', friends: 'Friends & Networks', passion: 'Projects & Passion'
  });
  const [startupTasks, setStartupTasks] = useState<StartupTaskType[]>([]);
  
  // Tracking & Reflection
  type HabitType = { id: string, name: string, history: Record<string, boolean> };
  const [habits, setHabits] = useState<HabitType[]>([
    { id: '1', name: 'Drink Water 2L', history: {} },
    { id: '2', name: 'Read 10 mins', history: {} },
    { id: '3', name: 'Workout', history: {} }
  ]);
  const [reflections, setReflections] = useState<Record<string, { wentWell: string, toImprove: string }>>({});
  const [isReflectionModalOpen, setIsReflectionModalOpen] = useState(false);
  const [reflectionData, setReflectionData] = useState({ wentWell: '', toImprove: '' });
  
  // Data persistence loading state
  const [dataLoaded, setDataLoaded] = useState(false);

  const [inboxTasks, setInboxTasks] = useState<{id: string, text: string}[]>([]);

  // Date & Clock
  const [currentDate, setCurrentDate] = useState(startOfToday());
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ id: '', dateStr: '', title: '', startTime: 8, endTime: 9, repeat: 'none', color: '#333333' });

  const [isStartupModalOpen, setIsStartupModalOpen] = useState(false);
  const [startupModalData, setStartupModalData] = useState<Partial<StartupTaskType>>({ status: 'todo', color: 'var(--accent-blue)' });
  const [startupProjectFilter, setStartupProjectFilter] = useState<string>('All');

  const [calendarView, setCalendarView] = useState<'day' | 'week'>('week');

  const [pomodoroTime, setPomodoroTime] = useState(25 * 60);
  const [isPomodoroRunning, setIsPomodoroRunning] = useState(false);
  const [pomodoroMode, setPomodoroMode] = useState<'work' | 'break'>('work');
  const [taskTimeLog, setTaskTimeLog] = useState<Record<string, number>>({});
  const [activePomodoroTask, setActivePomodoroTask] = useState<{ id: string, title: string } | null>(null);

  // Gamification Rewards
  type RewardType = { id: string, name: string, cost: number };
  const [rewards, setRewards] = useState<RewardType[]>([
    { id: '1', name: 'Watch 1 Episode of Anime', cost: 50 },
    { id: '2', name: 'Play Video Game 1 hr', cost: 100 },
    { id: '3', name: 'Eat a Snack', cost: 20 }
  ]);
  const [inventory, setInventory] = useState<{id: string, name: string, date: string}[]>([]);
  
  useEffect(() => {
    let interval: any;
    if (isPomodoroRunning && pomodoroTime > 0) {
      interval = setInterval(() => setPomodoroTime(t => t - 1), 1000);
    } else if (isPomodoroRunning && pomodoroTime === 0) {
      setIsPomodoroRunning(false);
      // Optional: Play a sound here
      if (pomodoroMode === 'work' && activePomodoroTask) {
        setTaskTimeLog(prev => ({ ...prev, [activePomodoroTask.id]: (prev[activePomodoroTask.id] || 0) + 25 }));
        earnExp(25); // Bonus EXP for finishing pomodoro
      }
    }
    return () => clearInterval(interval);
  }, [isPomodoroRunning, pomodoroTime, pomodoroMode, activePomodoroTask]);

  const togglePomodoro = () => setIsPomodoroRunning(!isPomodoroRunning);
  const resetPomodoro = (mode: 'work' | 'break') => {
    setIsPomodoroRunning(false);
    setPomodoroMode(mode);
    setPomodoroTime(mode === 'work' ? 25 * 60 : 5 * 60);
  };

  // Drag Resize
  const [resizingEvent, setResizingEvent] = useState<{ id: string, dateStr: string, startY: number, startHeight: number } | null>(null);

  // Load Database from Electron Backend
  useEffect(() => {
    if (window.api && window.api.loadData) {
      window.api.loadData().then(data => {
        if (data.playerName) setPlayerName(data.playerName);
        if (data.timeFormat) setTimeFormat(data.timeFormat);
        if (data.exp !== undefined) setExp(data.exp);
        if (data.quadrants) setQuadrants(data.quadrants);
        if (data.quadrantTitles) setQuadrantTitles(data.quadrantTitles);
        if (data.schedule) setSchedule(data.schedule);
        if (data.startupTasks) setStartupTasks(data.startupTasks);
        if (data.habits) setHabits(data.habits);
        if (data.reflections) setReflections(data.reflections);
        if (data.inboxTasks) setInboxTasks(data.inboxTasks);
        if (data.taskTimeLog) setTaskTimeLog(data.taskTimeLog);
        if (data.rewards) setRewards(data.rewards);
        if (data.inventory) setInventory(data.inventory);
        setDataLoaded(true);
      }).catch(err => {
        console.error("Failed to load data", err);
        setDataLoaded(true);
      });
    } else {
      setDataLoaded(true); // Fallback for web mode
    }
  }, []);

  useEffect(() => {
    if (dataLoaded && window.api && window.api.saveData) {
      window.api.saveData({
        playerName, timeFormat, exp, quadrants, quadrantTitles, schedule, startupTasks, habits, reflections, inboxTasks, taskTimeLog, rewards, inventory
      });
    }
  }, [playerName, timeFormat, exp, quadrants, quadrantTitles, schedule, startupTasks, habits, reflections, inboxTasks, taskTimeLog, rewards, inventory, dataLoaded]);

  useEffect(() => { document.body.setAttribute('data-theme', 'dark'); }, []);
  useEffect(() => { const int = setInterval(() => setCurrentTime(new Date()), 1000); return () => clearInterval(int); }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
        setCmdSearch('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Resize schedule logic for BOTH calendars
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!resizingEvent) return;
      const addedHeight = (e.clientY - resizingEvent.startY) / 30;
      let newHeight = Math.round(Math.max(1, resizingEvent.startHeight + addedHeight));
      
      if (activeView === 'overview') {
        setSchedule(prev => ({ ...prev, [resizingEvent.dateStr]: (prev[resizingEvent.dateStr] || []).map(b => b.id === resizingEvent.id ? { ...b, height: newHeight } : b) }));
      }
    };
    const handleMouseUp = () => setResizingEvent(null);
    if (resizingEvent) { window.addEventListener('mousemove', handleMouseMove); window.addEventListener('mouseup', handleMouseUp); }
    return () => { window.removeEventListener('mousemove', handleMouseMove); window.removeEventListener('mouseup', handleMouseUp); };
  }, [resizingEvent, activeView]);

  // Quadrant Handlers
  const handleQToggle = (listId: string, itemId: string) => {
    setQuadrants(prev => {
      const isNowDone = !prev[listId].find(it => it.id === itemId)?.done;
      if (isNowDone) earnExp(10);
      return {...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, done: !it.done } : it)};
    });
  };
  const handleQDelete = (listId: string, itemId: string) => setQuadrants(prev => ({...prev, [listId]: prev[listId].filter(it => it.id !== itemId)}));
  const handleQEdit = (listId: string, itemId: string, text: string) => setQuadrants(prev => ({...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, text } : it)}));
  const handleQAdd = (listId: string, text: string) => setQuadrants(prev => ({...prev, [listId]: [...prev[listId], { id: Date.now().toString(), text, done: false, priority: 'none' }]}));
  const handleQPriorityChange = (listId: string, itemId: string) => {
    const cycleMap: Record<PriorityType, PriorityType> = { 'none': 'green', 'green': 'yellow', 'yellow': 'red', 'red': 'none' };
    setQuadrants(prev => ({...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, priority: cycleMap[it.priority] || 'none' } : it)}));
  };
  const handleQSetDueDate = (listId: string, itemId: string, date: string) => {
    setQuadrants(prev => ({...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, dueDate: date } : it)}));
  };
  const handleQEnergyChange = (listId: string, itemId: string) => {
    const cycleMap: Record<string, any> = { 'undefined': 'high', 'high': 'mid', 'mid': 'low', 'low': undefined };
    setQuadrants(prev => ({...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, energy: cycleMap[String(it.energy)] } : it)}));
  };
  const handleQApplyTemplate = (listId: string) => {
    const templates = [
      { id: Date.now().toString()+1, text: 'Check Emails', done: false, priority: 'yellow' as PriorityType, energy: 'low' as const },
      { id: Date.now().toString()+2, text: 'Plan Today', done: false, priority: 'red' as PriorityType, energy: 'mid' as const },
      { id: Date.now().toString()+3, text: 'Review Code', done: false, priority: 'green' as PriorityType, energy: 'high' as const }
    ];
    setQuadrants(prev => ({...prev, [listId]: [...prev[listId], ...templates]}));
  };
  const handleQTitleChange = (listId: string, newTitle: string) => setQuadrantTitles(prev => ({...prev, [listId]: newTitle}));
  
  const handleQSendToSchedule = (text: string) => {
    setModalData({ id: '', dateStr: format(currentTime, 'yyyy-MM-dd'), title: text, startTime: currentTime.getHours(), endTime: currentTime.getHours() + 1, repeat: 'none', color: '#333333' });
    setIsModalOpen(true);
  };
  const handleQDropItem = (s: string, t: string, i: string) => {
    setQuadrants(prev => {
      const itemToMove = prev[s].find(it => it.id === i);
      if (!itemToMove) return prev;
      return { ...prev, [s]: prev[s].filter(it => it.id !== i), [t]: [...prev[t], itemToMove] };
    });
  };

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // Kanban Drag/Drop functions
  const onDragStartKanban = (e: React.DragEvent, id: string) => e.dataTransfer.setData('taskId', id);
  const onDropKanban = (e: React.DragEvent, status: 'todo' | 'inprogress' | 'done') => {
    const id = e.dataTransfer.getData('taskId');
    setStartupTasks(prev => prev.map(t => t.id === id ? { ...t, status } : t));
    if (status === 'done') earnExp(20);
  };

  // Schedule Drag/Drop functions
  const onDragStartSchedule = (e: React.DragEvent, id: string, dateStr: string) => {
    e.dataTransfer.setData('scheduleId', id);
    e.dataTransfer.setData('originalDateStr', dateStr);
  };
  const onDropSchedule = (e: React.DragEvent, targetDateStr: string, targetHour: number) => {
    const id = e.dataTransfer.getData('scheduleId');
    const originalDateStr = e.dataTransfer.getData('originalDateStr');
    if (!id || !originalDateStr) return;

    setSchedule(prev => {
      const blockToMove = prev[originalDateStr]?.find(b => b.id === id);
      if (!blockToMove) return prev;
      
      const newBlock = { ...blockToMove, time: targetHour, originalDateStr: targetDateStr };
      const newPrev = { ...prev };
      
      // Remove from old location
      newPrev[originalDateStr] = newPrev[originalDateStr].filter(b => b.id !== id);
      if (newPrev[originalDateStr].length === 0) delete newPrev[originalDateStr];
      
      // Add to new location
      if (!newPrev[targetDateStr]) newPrev[targetDateStr] = [];
      newPrev[targetDateStr] = [...newPrev[targetDateStr], newBlock];
      
      return newPrev;
    });
  };

  const handleAutoSchedule = () => {
    let incompleteTasks: QuadrantItemType[] = [];
    Object.values(quadrants).forEach(list => {
      incompleteTasks = [...incompleteTasks, ...list.filter(t => !t.done)];
    });
    if (incompleteTasks.length === 0) return;

    const pMap: Record<string, number> = { 'red': 3, 'yellow': 2, 'green': 1, 'none': 0 };
    const eMap: Record<string, number> = { 'high': 3, 'mid': 2, 'low': 1, 'undefined': 0 };
    incompleteTasks.sort((a, b) => {
      if (pMap[a.priority] !== pMap[b.priority]) return pMap[b.priority] - pMap[a.priority];
      return eMap[String(b.energy)] - eMap[String(a.energy)];
    });

    const dateStr = format(currentDate, 'yyyy-MM-dd');
    const existingBlocks = schedule[dateStr] || [];
    const newBlocks = [...existingBlocks];
    
    let taskIndex = 0;
    for (let hour = 9; hour < 18; hour++) {
      if (taskIndex >= incompleteTasks.length) break;
      const isOccupied = newBlocks.some(b => b.time <= hour && (b.time + b.height) > hour);
      if (!isOccupied) {
        const task = incompleteTasks[taskIndex];
        newBlocks.push({
          id: Date.now().toString() + hour,
          time: hour,
          label: task.text,
          height: 1,
          repeat: 'none',
          originalDateStr: dateStr,
          color: task.priority === 'red' ? 'var(--accent-red)' : task.priority === 'yellow' ? 'var(--accent-gold)' : 'var(--accent-blue)'
        });
        taskIndex++;
      }
    }

    if (taskIndex > 0) {
      setSchedule(prev => ({ ...prev, [dateStr]: newBlocks }));
      alert(`Auto-scheduled ${taskIndex} tasks into today's timeline!`);
    } else {
      alert('No empty slots available today between 09:00 and 18:00.');
    }
  };

  return (
    <div className={`app-layout ${isPomodoroRunning && pomodoroMode === 'work' ? 'focus-mode' : ''}`}>
      {/* SIDEBAR NAVIGATION */}
      <div className="sidebar" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div className="sidebar-logo">
            {playerName}
          </div>
          
          <div className="nav-menu" style={{ overflowY: 'auto', flex: 1, paddingBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <div className={`nav-item ${activeView === 'overview' ? 'active' : ''}`} onClick={() => setActiveView('overview')}>
              <span>🏠</span>
              <span>Overview</span>
            </div>
            <div className={`nav-item ${activeView === 'inbox' ? 'active' : ''}`} onClick={() => setActiveView('inbox')}>
              <span>📥</span>
              <span>Inbox</span>
            </div>
            <div className={`nav-item ${activeView === 'priority' ? 'active' : ''}`} onClick={() => setActiveView('priority')}>
              <span>🎯</span>
              <span>Daily Tasks</span>
            </div>
            <div className={`nav-item ${activeView === 'startups' ? 'active' : ''}`} onClick={() => setActiveView('startups')}>
              <span>🚀</span>
              <span>Startups & Projects</span>
            </div>
            <div className={`nav-item ${activeView === 'analytics' ? 'active' : ''}`} onClick={() => setActiveView('analytics')}>
              <span>📈</span>
              <span>Analytics</span>
            </div>
            
            <div style={{ marginTop: 'auto', paddingTop: '1rem' }}>
              <div style={{ padding: '0.75rem', background: 'var(--bg-color)', borderRadius: '16px', border: '1px solid var(--border-medium)', display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', backgroundColor: 'var(--accent-gold)', color: 'var(--bg-color)', padding: '2px 6px', borderRadius: '6px' }}>LVL {level}</span>
                  <span style={{ fontSize: '1.1rem', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                    {format(currentTime, timeFormat === '12h' ? 'hh:mm:ss' : 'HH:mm:ss')}
                    <span style={{ fontSize: '9px', marginLeft: '4px', color: 'var(--text-secondary)' }}>{timeFormat === '12h' ? format(currentTime, 'a') : ''}</span>
                  </span>
                </div>
                
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', marginBottom: '4px', color: 'var(--text-secondary)', fontWeight: 'bold' }}>
                    <span>EXP</span>
                    <span>{currentLevelExp}/100</span>
                  </div>
                  <div className="progress-bar" style={{ height: '4px' }}>
                    <div className="progress-fill" style={{ width: `${currentLevelExp}%` }} />
                  </div>
                </div>
              </div>
              
              {/* Pomodoro Timer */}
              <div style={{ padding: '1rem', background: isPomodoroRunning && pomodoroMode === 'work' ? 'rgba(255, 69, 58, 0.1)' : 'var(--bg-color)', borderRadius: '16px', border: '1px solid var(--border-medium)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: 'bold', color: isPomodoroRunning ? 'var(--accent-red)' : 'var(--text-secondary)', letterSpacing: '1px', marginBottom: '8px', textAlign: 'center' }}>
                  POMODORO {activePomodoroTask ? <br/> : ''}
                  {activePomodoroTask ? <span style={{ color: 'var(--accent-gold)' }}>{activePomodoroTask.title}</span> : ''}
                </span>
                <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: isPomodoroRunning ? 'var(--accent-red)' : 'var(--text-primary)' }}>
                  {Math.floor(pomodoroTime / 60).toString().padStart(2, '0')}:{(pomodoroTime % 60).toString().padStart(2, '0')}
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  <button className={`btn ${isPomodoroRunning ? 'btn-danger' : 'btn-primary'}`} style={{ padding: '4px 12px', fontSize: '12px' }} onClick={togglePomodoro}>{isPomodoroRunning ? 'Pause' : 'Start'}</button>
                  <button className="btn" style={{ padding: '4px 8px', fontSize: '12px' }} onClick={() => resetPomodoro('work')}>25m</button>
                  <button className="btn" style={{ padding: '4px 8px', fontSize: '12px' }} onClick={() => resetPomodoro('break')}>5m</button>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="nav-menu" style={{ borderTop: '1px solid var(--border-medium)', paddingTop: '1rem' }}>
          <div className="nav-item" onClick={() => setIsSettingsOpen(true)}>
            <span>⚙️</span>
            <span>Settings</span>
          </div>
        </div>
      </div>

      <div className="main-content">
        <div className="dashboard-wrapper" style={{ padding: '2rem 1.5rem 0 1.5rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
          
          {activeView === 'overview' && (
            <div style={{ animation: 'fadeIn 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)', height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '8px', gap: '8px' }}>
                <div className="month-controls" style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-color)', padding: '4px 8px', borderRadius: '12px', border: '1px solid var(--border-medium)' }}>
                  <button className="nav-btn" onClick={() => setCurrentDate(calendarView === 'day' ? addDays(currentDate, -1) : subWeeks(currentDate, 1))}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
                  </button>
                  <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', margin: '0 8px' }}>
                    <MonthYearPicker currentDate={currentDate} onChange={setCurrentDate} />
                    <button onClick={() => setCurrentDate(new Date())} style={{ background: 'none', border: '1px solid var(--accent-gold)', color: 'var(--accent-gold)', fontSize: '10px', cursor: 'pointer', padding: '2px 8px', borderRadius: '12px' }}>Today</button>
                  </div>
                  <button className="nav-btn" onClick={() => setCurrentDate(calendarView === 'day' ? addDays(currentDate, 1) : addWeeks(currentDate, 1))}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="btn" style={{ padding: '4px 12px', fontSize: '12px', background: 'var(--accent-gold)', color: '#000' }} onClick={() => {
                    const todayStr = format(new Date(), 'yyyy-MM-dd');
                    setReflectionData(reflections[todayStr] || { wentWell: '', toImprove: '' });
                    setIsReflectionModalOpen(true);
                  }}>🧠 Daily Reflection</button>
                  <button className={`btn ${calendarView === 'day' ? 'btn-primary' : ''}`} onClick={() => setCalendarView('day')} style={{ padding: '4px 12px', fontSize: '12px', opacity: calendarView === 'day' ? 1 : 0.6 }}>Day</button>
                  <button className={`btn ${calendarView === 'week' ? 'btn-primary' : ''}`} onClick={() => setCalendarView('week')} style={{ padding: '4px 12px', fontSize: '12px', opacity: calendarView === 'week' ? 1 : 0.6 }}>Week</button>
                </div>
              </div>
              
              {/* Habit Tracker */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', padding: '10px 16px', background: 'var(--paper-color)', borderRadius: '12px', border: '1px solid var(--border-medium)', overflowX: 'auto', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold', fontSize: '12px', marginRight: '8px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>HABITS (Today):</span>
                {habits.map(h => {
                  const todayStr = format(new Date(), 'yyyy-MM-dd');
                  const isDone = !!h.history[todayStr];
                  return (
                    <div key={h.id} onContextMenu={(e) => { e.preventDefault(); if (confirm(`Delete habit "${h.name}"?`)) setHabits(prev => prev.filter(x => x.id !== h.id)); }} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: isDone ? 'rgba(48, 209, 88, 0.15)' : 'var(--bg-color)', padding: '4px 12px', borderRadius: '16px', cursor: 'pointer', border: isDone ? '1px solid var(--accent-color)' : '1px solid var(--border-medium)', transition: 'all 0.2s', whiteSpace: 'nowrap' }} onClick={() => {
                      setHabits(prev => prev.map(old => old.id === h.id ? { ...old, history: { ...old.history, [todayStr]: !isDone } } : old));
                      if (!isDone) earnExp(5);
                    }}>
                      <span>{isDone ? '✅' : '⭕'}</span>
                      <span style={{ fontSize: '12px', color: isDone ? 'var(--accent-color)' : 'var(--text-primary)', fontWeight: isDone ? 'bold' : 'normal' }}>{h.name}</span>
                    </div>
                  );
                })}
                <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-color)', padding: '4px 12px', borderRadius: '16px', border: '1px dashed var(--border-medium)', whiteSpace: 'nowrap' }}>
                  <input type="text" placeholder="+ Add Habit..." style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '12px', width: '90px', outline: 'none' }} onKeyDown={e => {
                    if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                      setHabits(prev => [...prev, { id: Date.now().toString(), name: e.currentTarget.value.trim(), history: {} }]);
                      e.currentTarget.value = '';
                    }
                  }} />
                </div>
              </div>

              <div className="notebook-grid" style={{ flex: 1, overflowY: 'auto', gridTemplateColumns: `40px repeat(${calendarView === 'day' ? 1 : 7}, 1fr)` }}>
                 <div className="current-time-line" style={{ top: `${60 + (currentTime.getHours() * 30) + (currentTime.getMinutes() / 60 * 30)}px` }} />
                 <div className="notebook-header-cell" style={{ borderBottom: '2px solid var(--text-primary)', position: 'sticky', top: 0, zIndex: 30, background: 'var(--bg-color)' }}></div>
                 {(calendarView === 'day' ? [currentDate] : weekDays).map(day => (
                   <div key={day.toISOString()} className="notebook-header-cell" style={{ borderBottom: '2px solid var(--text-primary)', position: 'sticky', top: 0, zIndex: 30, background: 'var(--bg-color)' }}>
                      <div className="day-num" style={{ color: format(day,'yyyy-MM-dd')===format(new Date(),'yyyy-MM-dd') ? 'var(--accent-red)' : 'inherit' }}>{format(day, 'd/M')}</div>
                      <div>{format(day, 'EEEE').substring(0,3).toUpperCase()}</div>
                   </div>
                 ))}
                 {HOURS.map(hour => (
                   <React.Fragment key={hour}>
                     <div className="time-label">
                       {timeFormat === '12h' 
                         ? (hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`)
                         : (`${hour.toString().padStart(2, '0')}:00`)
                       }
                     </div>
                     {(calendarView === 'day' ? [currentDate] : weekDays).map(day => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        let block = schedule[dateStr]?.find(s => s.time === hour);
                        
                        if (!block) {
                          for (const [keyDate, blocks] of Object.entries(schedule)) {
                            if (keyDate <= dateStr) {
                              const repeatingBlock = blocks.find(s => s.time === hour && s.repeat && s.repeat !== 'none');
                              if (repeatingBlock) {
                                const origDate = new Date(keyDate);
                                const currDate = day;
                                if (repeatingBlock.repeat === 'daily') {
                                  block = repeatingBlock; break;
                                } else if (repeatingBlock.repeat === 'weekly' && currDate.getDay() === origDate.getDay()) {
                                  block = repeatingBlock; break;
                                } else if (repeatingBlock.repeat === 'monthly' && currDate.getDate() === origDate.getDate()) {
                                  block = repeatingBlock; break;
                                }
                              }
                            }
                          }
                        }

                        return (
                          <div key={`${dateStr}-${hour}`} className="notebook-cell" onDragOver={e => e.preventDefault()} onDrop={e => onDropSchedule(e, dateStr, hour)}>
                            {block ? (
                              <div className="schedule-block animate-fade-in" draggable onDragStart={e => onDragStartSchedule(e, block!.id, block!.originalDateStr || dateStr)} style={{ height: `calc(${block.height * 30}px - 5px)`, borderLeft: `4px solid ${block.color || 'var(--text-primary)'}` }} onClick={(e) => {e.stopPropagation(); setModalData({id: block!.id, dateStr: block!.originalDateStr || dateStr, title: block!.label, startTime: block!.time, endTime: block!.time + block!.height, repeat: block!.repeat || 'none', color: block!.color || '#333333'}); setIsModalOpen(true);}}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flex: 1, overflow: 'hidden' }}>
                                  <span className="schedule-label">{block.label}</span>
                                  {block.repeat && block.repeat !== 'none' && <span style={{fontSize: '10px', opacity: 0.7, marginLeft: '4px'}}>🔁</span>}
                                </div>
                                <div className="resize-handle" onClick={(e) => {e.stopPropagation(); setResizingEvent({id: block!.id, dateStr: block!.originalDateStr || dateStr, startY: e.clientY, startHeight: block!.height})}} />
                              </div>
                            ) : (
                              <div className="add-block" onClick={() => {setModalData({id:'', dateStr, title:'', startTime:hour, endTime:hour+1, repeat:'none', color:'#333333'}); setIsModalOpen(true);}}>+</div>
                            )}
                          </div>
                        )
                      })}
                   </React.Fragment>
                 ))}
              </div>
            </div>
          )}

          {activeView === 'priority' && (
            <div style={{ height: '100%', overflowY: 'auto', paddingRight: '0.5rem', animation: 'fadeIn 0.3s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.5rem', margin: 0 }}>🎯 Daily Tasks</h2>
                <button className="btn btn-primary" onClick={handleAutoSchedule}>✨ Auto-Schedule</button>
              </div>
              <div className="widgets-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem', flex: 1, overflowY: 'auto', paddingBottom: '2rem' }}>
                <QuadrantList id="work" title={quadrantTitles.work} icon="💼" items={quadrants.work} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} onTitleChange={handleQTitleChange} onSetDueDate={handleQSetDueDate} onEnergyChange={handleQEnergyChange} onApplyTemplate={handleQApplyTemplate} onStartPomodoro={(i, t) => { setActivePomodoroTask({id: i, title: t}); setIsPomodoroRunning(true); setPomodoroMode('work'); setPomodoroTime(25*60); }} />
                <QuadrantList id="home" title={quadrantTitles.home} icon="🏡" items={quadrants.home} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} onTitleChange={handleQTitleChange} onSetDueDate={handleQSetDueDate} onEnergyChange={handleQEnergyChange} onApplyTemplate={handleQApplyTemplate} onStartPomodoro={(i, t) => { setActivePomodoroTask({id: i, title: t}); setIsPomodoroRunning(true); setPomodoroMode('work'); setPomodoroTime(25*60); }} />
                <QuadrantList id="friends" title={quadrantTitles.friends} icon="🤝" items={quadrants.friends} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} onTitleChange={handleQTitleChange} onSetDueDate={handleQSetDueDate} onEnergyChange={handleQEnergyChange} onApplyTemplate={handleQApplyTemplate} onStartPomodoro={(i, t) => { setActivePomodoroTask({id: i, title: t}); setIsPomodoroRunning(true); setPomodoroMode('work'); setPomodoroTime(25*60); }} />
                <QuadrantList id="passion" title={quadrantTitles.passion} icon="🚀" items={quadrants.passion} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} onTitleChange={handleQTitleChange} onSetDueDate={handleQSetDueDate} onEnergyChange={handleQEnergyChange} onApplyTemplate={handleQApplyTemplate} onStartPomodoro={(i, t) => { setActivePomodoroTask({id: i, title: t}); setIsPomodoroRunning(true); setPomodoroMode('work'); setPomodoroTime(25*60); }} />
              </div>
            </div>
          )}
          
          {activeView === 'startups' && (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', animation: 'fadeIn 0.3s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.5rem' }}>🚀 Startup & Dashboard Projects</h2>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <select className="form-input" style={{ width: 'auto', padding: '4px 8px' }} value={startupProjectFilter} onChange={e => setStartupProjectFilter(e.target.value)}>
                    <option value="All">All Projects</option>
                    {Array.from(new Set(startupTasks.map(t => t.project))).filter(Boolean).map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <button className="btn btn-primary" onClick={() => { setStartupModalData({ status: 'todo', color: 'var(--accent-blue)', subtasks: [] }); setIsStartupModalOpen(true); }}>+ Add Task</button>
                </div>
              </div>
              <div className="kanban-board" style={{ paddingBottom: '3rem' }}>
                {['todo', 'inprogress', 'done'].map((statusKey) => {
                  const title = statusKey === 'todo' ? 'To Do' : statusKey === 'inprogress' ? 'In Progress' : 'Done';
                  const filtered = startupTasks.filter(t => t.status === statusKey);
                  return (
                    <div key={statusKey} className="kanban-column" onDragOver={e => e.preventDefault()} onDrop={e => onDropKanban(e, statusKey as any)}>
                      <div className="kanban-header">
                        <span>{title}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ background: 'var(--border-medium)', padding: '2px 8px', borderRadius: '12px', color: 'var(--bg-color)' }}>{filtered.length}</span>
                          {statusKey === 'done' && <button onClick={() => setStartupTasks(prev => prev.filter(t => t.status !== 'done'))} style={{ fontSize: '10px', background: 'transparent', border: 'none', color: 'var(--accent-red)', cursor: 'pointer' }}>Clear All</button>}
                        </div>
                      </div>
                      {filtered.filter(t => startupProjectFilter === 'All' || t.project === startupProjectFilter).map(task => (
                        <div key={task.id} className="kanban-card" draggable onDragStart={e => onDragStartKanban(e, task.id)} style={{ borderLeft: `4px solid ${task.color}`, opacity: statusKey === 'done' ? 0.6 : 1 }} onDoubleClick={() => { setStartupModalData(task); setIsStartupModalOpen(true); }}>
                          <div style={{ display:'flex', justifyContent:'space-between' }}>
                            <div style={{ fontSize: '0.75rem', color: task.color, fontWeight: 600, marginBottom: '4px', textDecoration: statusKey==='done' ? 'line-through' : 'none' }}>
                              {task.project} 
                              {task.energy === 'high' && <span style={{marginLeft:'4px',fontSize:'10px'}} title="High Energy">🔴⚡</span>}
                              {task.energy === 'mid' && <span style={{marginLeft:'4px',fontSize:'10px'}} title="Mid Energy">🟡⚡</span>}
                              {task.energy === 'low' && <span style={{marginLeft:'4px',fontSize:'10px'}} title="Low Energy">🔵⚡</span>}
                            </div>
                            <div style={{ display: 'flex', gap: '4px' }}>
                                <button className="action-btn" title="Send to Schedule" onClick={(e) => { e.stopPropagation(); setModalData({ id: '', dateStr: format(currentTime, 'yyyy-MM-dd'), title: task.title, startTime: currentTime.getHours(), endTime: currentTime.getHours() + 1, repeat: 'none', color: task.color }); setIsModalOpen(true); }}>🗓️</button>
                                <button className="action-btn delete" onClick={(e) => { e.stopPropagation(); setStartupTasks(prev => prev.filter(t => t.id !== task.id)); }}>×</button>
                            </div>
                          </div>
                          <p style={{ textDecoration: statusKey==='done' ? 'line-through' : 'none', fontSize: '0.95rem', margin: '4px 0' }}>{task.title}</p>
                          {task.dueDate && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Due: {task.dueDate}</div>}
                          {task.subtasks && task.subtasks.length > 0 && (
                            <div style={{ marginTop: '8px' }}>
                              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '4px' }}>{task.subtasks.filter(s => s.done).length}/{task.subtasks.length} Completed</div>
                              {task.subtasks.map(sub => (
                                <div key={sub.id} style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px', cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setStartupTasks(prev => prev.map(t => t.id === task.id ? { ...t, subtasks: t.subtasks?.map(s => s.id === sub.id ? { ...s, done: !s.done } : s) } : t)); }}>
                                  <input type="checkbox" checked={sub.done} readOnly style={{ accentColor: task.color }} />
                                  <span style={{ fontSize: '0.8rem', textDecoration: sub.done ? 'line-through' : 'none', color: sub.done ? 'var(--text-muted)' : 'var(--text-primary)' }}>{sub.text}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeView === 'analytics' && (
            <div style={{ height: '100%', overflowY: 'auto', paddingRight: '0.5rem', animation: 'fadeIn 0.3s' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>📈 Analytics & Insights</h2>
              <div className="widgets-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ background: 'var(--paper-color)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border-medium)' }}>
                  <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Total Tasks Completed</h3>
                  <div style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--accent-blue)' }}>
                    {Object.values(quadrants).reduce((acc, curr) => acc + curr.filter(t => t.done).length, 0) + startupTasks.filter(t => t.status === 'done').length}
                  </div>
                </div>
                <div style={{ background: 'var(--paper-color)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border-medium)' }}>
                  <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Total Habits Completed</h3>
                  <div style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--accent-color)' }}>
                    {habits.reduce((acc, curr) => acc + Object.values(curr.history).filter(v => v).length, 0)}
                  </div>
                </div>
                <div style={{ background: 'var(--paper-color)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border-medium)' }}>
                  <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Focus Time (Pomodoro)</h3>
                  <div style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--accent-red)' }}>
                    {Math.floor(Object.values(taskTimeLog).reduce((acc, curr) => acc + curr, 0) / 60)}h {Object.values(taskTimeLog).reduce((acc, curr) => acc + curr, 0) % 60}m
                  </div>
                </div>
              </div>

              <div style={{ background: 'var(--paper-color)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border-medium)', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>Habit Consistency (Last 14 Days)</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {habits.map(h => (
                    <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '120px', fontSize: '0.85rem' }}>{h.name}</div>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {Array.from({length: 14}).map((_, i) => {
                          const dStr = format(addDays(currentDate, -13 + i), 'yyyy-MM-dd');
                          const isDone = !!h.history[dStr];
                          return (
                            <div key={i} title={dStr} style={{ width: '16px', height: '16px', borderRadius: '4px', background: isDone ? 'var(--accent-color)' : 'var(--bg-color)', border: '1px solid var(--border-medium)' }} />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Reward shop removed per user request */}

          {activeView === 'inbox' && (
            <div style={{ height: '100%', overflowY: 'auto', paddingRight: '0.5rem', animation: 'fadeIn 0.3s' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>📥 Inbox (Brain Dump)</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>Quickly capture anything here. Move them to Daily Tasks later.</p>
              
              <div style={{ display: 'flex', gap: '8px', marginBottom: '1rem' }}>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Type an idea or task and press Enter..." 
                  onKeyDown={e => {
                    const val = e.currentTarget.value;
                    if (e.key === 'Enter' && val.trim()) {
                      setInboxTasks(prev => [...prev, { id: Date.now().toString(), text: val.trim() }]);
                      e.currentTarget.value = '';
                    }
                  }} 
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {inboxTasks.map(task => (
                  <div key={task.id} style={{ padding: '16px', background: 'var(--paper-color)', borderRadius: '12px', border: '1px solid var(--border-medium)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '1rem' }}>{task.text}</span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn" style={{ fontSize: '12px', padding: '6px 12px', background: 'var(--accent-blue)', color: '#000' }} onClick={() => {
                        // Create a task in Work quadrant directly
                        setQuadrants(prev => ({ ...prev, work: [...prev.work, { id: Date.now().toString(), text: task.text, done: false, priority: 'none' }] }));
                        setInboxTasks(prev => prev.filter(t => t.id !== task.id));
                      }}>To Daily</button>
                      <button className="btn btn-danger" style={{ fontSize: '12px', padding: '6px 12px' }} onClick={() => setInboxTasks(prev => prev.filter(t => t.id !== task.id))}>Delete</button>
                    </div>
                  </div>
                ))}
                {inboxTasks.length === 0 && <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '3rem', fontSize: '1.2rem' }}>Inbox is empty. Your mind is clear! 🍃</div>}
              </div>
            </div>
          )}

        </div>

      </div>

      {/* EVENT MODAL (Calendar) */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{modalData.id ? 'Edit Event' : 'Create Event'}</h2>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label>Event Name</label>
                <input type="text" className="form-input" placeholder="e.g. Weekly Meeting" value={modalData.title} onChange={e => setModalData({...modalData, title: e.target.value})} autoFocus />
              </div>
              <div className="form-group">
                <label>Date (วัน/เดือน/ปี)</label>
                <input type="date" className="form-input" value={modalData.dateStr} onChange={e => setModalData({...modalData, dateStr: e.target.value})} />
              </div>
              <div className="time-row">
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Start</label>
                  <CustomSelect 
                    value={modalData.startTime} 
                    onChange={(val: any) => setModalData({...modalData, startTime: parseFloat(val)})} 
                    options={HOURS.map(h => ({ value: h, label: `${h}:00` }))}
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>End</label>
                  <CustomSelect 
                    value={modalData.endTime} 
                    onChange={(val: any) => setModalData({...modalData, endTime: parseFloat(val)})} 
                    options={HOURS.map(h => ({ value: h+1, label: `${h+1}:00` }))}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Repeat (การเกิดซ้ำ)</label>
                <CustomSelect 
                  value={modalData.repeat} 
                  onChange={(val: any) => setModalData({...modalData, repeat: val})} 
                  options={[
                    { value: 'none', label: 'One-time (เกิดครั้งเดียว)' },
                    { value: 'daily', label: 'Daily (ทุกวัน)' },
                    { value: 'weekly', label: 'Weekly (ทุกสัปดาห์)' },
                    { value: 'monthly', label: 'Monthly (ทุกเดือน)' }
                  ]}
                />
              </div>
              <div className="form-group">
                <label>Color</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {['#333333', 'var(--accent-red)', 'var(--accent-blue)', 'var(--accent-gold)', '#4CAF50', '#9C27B0'].map(c => (
                    <div key={c} onClick={() => setModalData({...modalData, color: c})} style={{ width: '24px', height: '24px', borderRadius: '50%', background: c, cursor: 'pointer', border: modalData.color === c ? '2px solid white' : '2px solid transparent' }} />
                  ))}
                </div>
              </div>
              <div className="modal-actions">
                {modalData.id ? <button className="btn btn-danger" onClick={() => { setSchedule(prev => ({...prev, [modalData.dateStr]: (prev[modalData.dateStr] || []).filter(b => b.id !== modalData.id)})); setIsModalOpen(false); }}>Delete</button> : <div />}
                <button className="btn btn-primary" onClick={() => {
                  if (!modalData.title.trim()) return;
                  setSchedule(prev => {
                    const newState = { ...prev };
                    if (modalData.id && newState[modalData.dateStr]) newState[modalData.dateStr] = newState[modalData.dateStr].filter(b => b.id !== modalData.id);
                    const newId = modalData.id || Date.now().toString();
                    newState[modalData.dateStr] = [...(newState[modalData.dateStr] || []), { id: newId, time: modalData.startTime, label: modalData.title, height: Math.max(1, Math.round(modalData.endTime - modalData.startTime)), repeat: modalData.repeat as any, originalDateStr: modalData.dateStr, color: modalData.color }];
                    return newState;
                  });
                  setIsModalOpen(false);
                }}>Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STARTUP TASK MODAL */}
      {isStartupModalOpen && (
        <div className="modal-overlay" onClick={() => setIsStartupModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2>{startupModalData.id ? 'Edit Startup Task' : 'Add Startup Task'}</h2>
              <button className="modal-close" onClick={() => setIsStartupModalOpen(false)}>×</button>
            </div>
            <div className="modal-form">
              <div className="time-row">
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Project Name</label>
                  <input type="text" className="form-input" placeholder="e.g. Planner Dashboard" value={startupModalData.project || ''} onChange={e => setStartupModalData({...startupModalData, project: e.target.value})} autoFocus />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Due Date</label>
                  <input type="date" className="form-input" value={startupModalData.dueDate || ''} onChange={e => setStartupModalData({...startupModalData, dueDate: e.target.value})} />
                </div>
              </div>
              <div className="form-group">
                <label>Task Details</label>
                <input type="text" className="form-input" placeholder="e.g. Design landing page" value={startupModalData.title || ''} onChange={e => setStartupModalData({...startupModalData, title: e.target.value})} />
              </div>
              
              <div className="form-group">
                <label>Sub-tasks</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' }}>
                  {(startupModalData.subtasks || []).map((sub, idx) => (
                    <div key={sub.id} style={{ display: 'flex', gap: '4px' }}>
                      <input type="text" className="form-input" value={sub.text} onChange={e => { const newSubs = [...(startupModalData.subtasks || [])]; newSubs[idx].text = e.target.value; setStartupModalData({...startupModalData, subtasks: newSubs}); }} style={{ flex: 1, padding: '4px 8px', fontSize: '0.85rem' }} />
                      <button className="btn" style={{ padding: '4px 8px' }} onClick={() => { const newSubs = (startupModalData.subtasks || []).filter(s => s.id !== sub.id); setStartupModalData({...startupModalData, subtasks: newSubs}); }}>×</button>
                    </div>
                  ))}
                </div>
                <button className="btn" style={{ fontSize: '0.8rem', padding: '4px 8px' }} onClick={() => setStartupModalData({...startupModalData, subtasks: [...(startupModalData.subtasks || []), { id: Date.now().toString(), text: '', done: false }] })}>+ Add Sub-task</button>
              </div>

              <div className="time-row">
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Status</label>
                  <CustomSelect 
                    value={startupModalData.status || 'todo'} 
                    onChange={(val: any) => setStartupModalData({...startupModalData, status: val})} 
                    options={[
                      { value: 'todo', label: 'To Do' },
                      { value: 'inprogress', label: 'In Progress' },
                      { value: 'done', label: 'Done' }
                    ]}
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Energy Level</label>
                  <CustomSelect 
                    value={startupModalData.energy || 'none'} 
                    onChange={(val: any) => setStartupModalData({...startupModalData, energy: val === 'none' ? undefined : val})} 
                    options={[
                      { value: 'none', label: 'None' },
                      { value: 'high', label: '🔴 High Energy' },
                      { value: 'mid', label: '🟡 Mid Energy' },
                      { value: 'low', label: '🔵 Low Energy' }
                    ]}
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Color</label>
                  <CustomSelect 
                    value={startupModalData.color || 'var(--accent-blue)'} 
                    onChange={(val: any) => setStartupModalData({...startupModalData, color: val})} 
                    options={[
                      { value: 'var(--accent-blue)', label: 'Blue' },
                      { value: 'var(--accent-gold)', label: 'Gold' },
                      { value: 'var(--accent-red)', label: 'Red' },
                      { value: 'var(--accent-green)', label: 'Green' }
                    ]}
                  />
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <div />
              <button className="btn btn-primary" onClick={() => {
                if (!startupModalData.title) return;
                if (startupModalData.id) {
                  setStartupTasks(prev => prev.map(t => t.id === startupModalData.id ? { ...t, ...startupModalData } : t));
                } else {
                  setStartupTasks(prev => [...prev, { id: Date.now().toString(), project: startupModalData.project || 'General', title: startupModalData.title || '', status: startupModalData.status || 'todo', color: startupModalData.color || 'var(--accent-blue)', subtasks: startupModalData.subtasks, dueDate: startupModalData.dueDate, energy: startupModalData.energy }]);
                }
                setIsStartupModalOpen(false);
              }}>Save Task</button>
            </div>
          </div>
        </div>
      )}

      {/* REFLECTION MODAL */}
      {isReflectionModalOpen && (
        <div className="modal-overlay" onClick={() => setIsReflectionModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2>🧠 Daily Reflection</h2>
              <button className="modal-close" onClick={() => setIsReflectionModalOpen(false)}>×</button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label>What went well today?</label>
                <textarea className="form-input" rows={3} placeholder="I focused well on..." value={reflectionData.wentWell} onChange={e => setReflectionData({...reflectionData, wentWell: e.target.value})} autoFocus />
              </div>
              <div className="form-group">
                <label>What could be improved?</label>
                <textarea className="form-input" rows={3} placeholder="I got distracted by..." value={reflectionData.toImprove} onChange={e => setReflectionData({...reflectionData, toImprove: e.target.value})} />
              </div>
            </div>
            <div className="modal-actions">
              <div />
              <button className="btn btn-primary" onClick={() => {
                const todayStr = format(new Date(), 'yyyy-MM-dd');
                setReflections(prev => ({ ...prev, [todayStr]: reflectionData }));
                setIsReflectionModalOpen(false);
                earnExp(10);
              }}>Save Reflection</button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {isSettingsOpen && (
        <div className="modal-overlay" onClick={() => setIsSettingsOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Settings & Preferences</h2>
              <button className="modal-close" onClick={() => setIsSettingsOpen(false)}>×</button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label>Player Name (Sidebar Title)</label>
                <input type="text" className="form-input" value={playerName} onChange={e => setPlayerName(e.target.value)} />
              </div>

              <div className="form-group">
                <label>Time Format</label>
                <CustomSelect 
                  value={timeFormat} 
                  onChange={(val: any) => setTimeFormat(val as '12h'|'24h')} 
                  options={[
                    { value: '12h', label: '12-Hour (AM/PM)' },
                    { value: '24h', label: '24-Hour' }
                  ]}
                />
              </div>

              <div className="form-group" style={{ marginTop: '1.5rem', padding: '1rem', border: '1px solid var(--accent-red)', borderRadius: '8px', backgroundColor: 'rgba(255, 69, 58, 0.05)' }}>
                <label style={{ color: 'var(--accent-red)' }}>Danger Zone</label>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>This will permanently erase all tasks, schedules, and settings from the database.</p>
                <button className="btn btn-danger" style={{ width: '100%', border: '1px solid var(--accent-red)' }} onClick={() => {
                  if (confirm('Are you absolutely sure you want to delete all data? This cannot be undone.')) {
                    if (window.api && window.api.saveData) {
                      window.api.saveData({});
                      window.location.reload();
                    }
                  }
                }}>Clear All Data</button>
              </div>

              <div className="modal-actions" style={{ marginTop: '2rem' }}>
                <div />
                <button className="btn btn-primary" onClick={() => setIsSettingsOpen(false)}>Save Settings</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* COMMAND PALETTE */}
      <CommandPalette 
        isOpen={isCommandPaletteOpen} 
        onClose={() => setIsCommandPaletteOpen(false)} 
        cmdSearch={cmdSearch}
        setCmdSearch={setCmdSearch}
        onAction={(actionType: string) => {
          setIsCommandPaletteOpen(false);
          if (['overview', 'priority', 'startups', 'analytics'].includes(actionType)) setActiveView(actionType as any);
          if (actionType === 'settings') setIsSettingsOpen(true);
          if (actionType === 'reflection') {
            const todayStr = format(new Date(), 'yyyy-MM-dd');
            setReflectionData(reflections[todayStr] || { wentWell: '', toImprove: '' });
            setIsReflectionModalOpen(true);
          }
        }} 
      />

    </div>
  );
}

function CommandPalette({ isOpen, onClose, onAction, cmdSearch, setCmdSearch }: any) {
  if (!isOpen) return null;
  const actions = [
    { id: 'nav-overview', label: 'Go to Overview', action: () => onAction('overview') },
    { id: 'nav-daily', label: 'Go to Daily Tasks', action: () => onAction('priority') },
    { id: 'nav-startups', label: 'Go to Startups & Projects', action: () => onAction('startups') },
    { id: 'nav-analytics', label: 'Go to Analytics', action: () => onAction('analytics') },
    { id: 'action-reflection', label: '🧠 Daily Reflection', action: () => onAction('reflection') },
    { id: 'action-settings', label: '⚙️ Settings', action: () => onAction('settings') }
  ];
  
  const filtered = actions.filter(a => a.label.toLowerCase().includes(cmdSearch.toLowerCase()));

  return (
    <div className="modal-overlay" onClick={onClose} style={{ alignItems: 'flex-start', paddingTop: '10vh' }}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px', padding: '1rem' }}>
        <input 
          autoFocus 
          type="text" 
          className="form-input" 
          placeholder="Type a command... (e.g. Go to Analytics)" 
          value={cmdSearch} 
          onChange={e => setCmdSearch(e.target.value)} 
          style={{ fontSize: '1.2rem', padding: '12px' }} 
        />
        <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {filtered.map(a => (
            <div key={a.id} style={{ padding: '12px', background: 'var(--bg-color)', borderRadius: '8px', cursor: 'pointer', border: '1px solid var(--border-medium)' }} onClick={a.action} onMouseEnter={e => (e.currentTarget.style.background = 'var(--border-light)')} onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-color)')}>
              {a.label}
            </div>
          ))}
          {filtered.length === 0 && <div style={{ padding: '12px', color: 'var(--text-secondary)' }}>No actions found.</div>}
        </div>
      </div>
    </div>
  );
}
