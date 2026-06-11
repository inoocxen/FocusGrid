import React, { useState, useEffect } from 'react';
import { format, startOfWeek, addDays, subWeeks, addWeeks, startOfToday } from 'date-fns';
import './index.css';

// --- TYPES ---
type ScheduleBlock = { id: string; time: number; label: string; height: number };
type ScheduleMap = Record<string, ScheduleBlock[]>;
type PriorityType = 'none' | 'red' | 'yellow' | 'green';
type QuadrantItemType = { id: string, text: string, done: boolean, priority: PriorityType };
type StartupTaskType = { id: string, project: string, title: string, status: 'todo' | 'inprogress' | 'done', color: string };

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
};
const QuadrantList = ({ id, title, icon, items, onToggle, onDelete, onEdit, onAdd, onPriorityChange, onSendToSchedule, onDropItem }: QuadrantListProps) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newItemText, setNewItemText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const doneCount = items.filter(it => it.done).length;
  const progressPercent = items.length === 0 ? 0 : (doneCount / items.length) * 100;

  const handleAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && newItemText.trim()) { onAdd(id, newItemText.trim()); setNewItemText(''); setShowAdd(false); }
    if (e.key === 'Escape') setShowAdd(false);
  };
  const saveEdit = (itemId: string) => { if (editText.trim()) onEdit(id, itemId, editText.trim()); setEditingId(null); };

  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData('itemId', itemId); e.dataTransfer.setData('sourceListId', id);
    setTimeout(() => document.getElementById(`qitem-${itemId}`)?.classList.add('dragging'), 0);
  };
  const handleDragEnd = (itemId: string) => document.getElementById(`qitem-${itemId}`)?.classList.remove('dragging');
  
  return (
    <div className={`quadrant-section ${isDragOver ? 'drag-over' : ''}`} onDragOver={e=>{e.preventDefault();setIsDragOver(true)}} onDragLeave={()=>setIsDragOver(false)} onDrop={e=>{e.preventDefault();setIsDragOver(false);const itemId=e.dataTransfer.getData('itemId');const source=e.dataTransfer.getData('sourceListId');if(source!==id) onDropItem(source,id,itemId);}}>
      <div className="quadrant-header" onClick={() => setIsCollapsed(!isCollapsed)}>
        <div className="quadrant-title-group"><span style={{ fontSize: '14px' }}>{icon}</span><h3 className="quadrant-title" style={{ margin: 0, padding: 0, border: 'none', fontSize: '14px' }}>{title}</h3></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button className="add-btn" onClick={(e) => { e.stopPropagation(); setShowAdd(true); if(isCollapsed) setIsCollapsed(false); }}>+</button>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{isCollapsed ? '▼' : '▲'}</span>
        </div>
      </div>
      {!isCollapsed && (
        <div style={{ animation: 'fadeIn 0.2s ease-out' }}>
          <div className="quadrant-progress-container">
            <div className="quadrant-progress-bar"><div className="quadrant-progress-fill" style={{ width: `${progressPercent}%` }} /></div>
            <div className="quadrant-progress-text">{doneCount}/{items.length} completed</div>
          </div>
          <ul className="quadrant-list">
            {items.map((item) => (
              <li id={`qitem-${item.id}`} key={item.id} className={`quadrant-item ${item.done ? 'strikethrough' : ''}`} onClick={() => onToggle(id, item.id)} draggable onDragStart={(e) => handleDragStart(e, item.id)} onDragEnd={() => handleDragEnd(item.id)}>
                <div className={`priority-dot ${item.priority}`} onClick={(e) => { e.stopPropagation(); onPriorityChange(id, item.id); }} />
                {editingId === item.id ? (
                  <input autoFocus className="quadrant-input" value={editText} onChange={e => setEditText(e.target.value)} onBlur={() => saveEdit(item.id)} onKeyDown={e => {if(e.key==='Enter')saveEdit(item.id); if(e.key==='Escape')setEditingId(null)}} onClick={e => e.stopPropagation()} style={{ flex: 1 }} />
                ) : <span className="item-text" style={{ flex: 1 }} onDoubleClick={(e) => {e.stopPropagation();setEditingId(item.id);setEditText(item.text)}}>{item.text}</span>}
                <div className="item-actions">
                  <button className="action-btn schedule" onClick={(e) => { e.stopPropagation(); onSendToSchedule(item.text); }}>🗓️</button>
                  <button className="action-btn delete" onClick={(e) => { e.stopPropagation(); onDelete(id, item.id); }}>×</button>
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
  const [activeView, setActiveView] = useState<'overview' | 'priority' | 'startups'>('overview');
  const [schedule, setSchedule] = useState<ScheduleMap>({});
  
  // Settings & Profile
  const [playerName, setPlayerName] = useState('PLANNER PRO');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>('12h');
  
  const [exp, setExp] = useState(0);
  const level = Math.floor(exp / 100) + 1;
  const currentLevelExp = exp % 100;
  
  const earnExp = (amount: number) => setExp(e => e + amount);

  // Core Data States (Empty by default)
  const [quadrants, setQuadrants] = useState<{ [key: string]: QuadrantItemType[] }>({
    work: [], home: [], friends: [], passion: []
  });
  const [startupTasks, setStartupTasks] = useState<StartupTaskType[]>([]);
  
  // Data persistence loading state
  const [dataLoaded, setDataLoaded] = useState(false);

  // Date & Clock
  const [currentDate, setCurrentDate] = useState(startOfToday());
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ id: '', dateStr: '', title: '', startTime: 8, endTime: 9, repeat: 'none' });

  const [isStartupModalOpen, setIsStartupModalOpen] = useState(false);
  const [startupModalData, setStartupModalData] = useState<Partial<StartupTaskType>>({ status: 'todo', color: 'var(--accent-blue)' });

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
        if (data.schedule) setSchedule(data.schedule);
        if (data.startupTasks) setStartupTasks(data.startupTasks);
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
        playerName, timeFormat, exp, quadrants, schedule, startupTasks
      });
    }
  }, [playerName, timeFormat, exp, quadrants, schedule, startupTasks, dataLoaded]);

  useEffect(() => { document.body.setAttribute('data-theme', 'dark'); }, []);
  useEffect(() => { const int = setInterval(() => setCurrentTime(new Date()), 1000); return () => clearInterval(int); }, []);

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

  // Quadrant Methods
  const handleQToggle = (listId: string, itemId: string) => {
    setQuadrants(prev => {
      const isNowDone = !prev[listId].find(it => it.id === itemId)?.done;
      if (isNowDone) earnExp(10);
      return { ...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, done: isNowDone } : it) };
    });
  };
  const handleQDelete = (listId: string, itemId: string) => setQuadrants(prev => ({...prev, [listId]: prev[listId].filter(it => it.id !== itemId)}));
  const handleQEdit = (listId: string, itemId: string, text: string) => setQuadrants(prev => ({...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, text } : it)}));
  const handleQAdd = (listId: string, text: string) => setQuadrants(prev => ({...prev, [listId]: [...prev[listId], { id: Date.now().toString(), text, done: false, priority: 'none' }]}));
  const handleQPriorityChange = (listId: string, itemId: string) => {
    const cycleMap: Record<PriorityType, PriorityType> = { 'none': 'green', 'green': 'yellow', 'yellow': 'red', 'red': 'none' };
    setQuadrants(prev => ({...prev, [listId]: prev[listId].map(it => it.id === itemId ? { ...it, priority: cycleMap[it.priority] || 'none' } : it)}));
  };
  const handleQSendToSchedule = (text: string) => {
    setModalData({ id: '', dateStr: format(currentTime, 'yyyy-MM-dd'), title: text, startTime: currentTime.getHours(), endTime: currentTime.getHours() + 1, repeat: 'none' });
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

  return (
    <div className="app-layout">
      {/* SIDEBAR NAVIGATION */}
      <div className="sidebar" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div className="sidebar-logo">
            {playerName}
          </div>
          
          <div className="nav-menu">
            <div className={`nav-item ${activeView === 'overview' ? 'active' : ''}`} onClick={() => setActiveView('overview')}>
              <span>🏠</span>
              <span>Overview</span>
            </div>
            <div className={`nav-item ${activeView === 'priority' ? 'active' : ''}`} onClick={() => setActiveView('priority')}>
              <span>🎯</span>
              <span>Priority Actions</span>
            </div>
            <div className={`nav-item ${activeView === 'startups' ? 'active' : ''}`} onClick={() => setActiveView('startups')}>
              <span>🚀</span>
              <span>Startups & Projects</span>
            </div>
            
            {/* Level & Time Block (Moved from header) */}
            <div style={{ marginTop: '2rem', padding: '1.25rem', background: 'var(--bg-color)', borderRadius: '16px', border: '1px solid var(--border-medium)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 'bold', backgroundColor: 'var(--accent-gold)', color: 'var(--bg-color)', padding: '4px 8px', borderRadius: '8px' }}>LVL {level}</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                  {format(currentTime, timeFormat === '12h' ? 'hh:mm:ss' : 'HH:mm:ss')}
                  <span style={{ fontSize: '10px', marginLeft: '4px', color: 'var(--text-secondary)' }}>{timeFormat === '12h' ? format(currentTime, 'a') : ''}</span>
                </span>
              </div>
              
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', marginBottom: '6px', color: 'var(--text-secondary)', fontWeight: 'bold' }}>
                  <span>EXP</span>
                  <span>{currentLevelExp} / 100</span>
                </div>
                <div className="progress-bar" style={{ height: '6px' }}>
                  <div className="progress-fill" style={{ width: `${currentLevelExp}%` }} />
                </div>
              </div>
            </div>

            {/* TIMELINE */}
            <div style={{ marginTop: '1rem', padding: '0.5rem', background: 'var(--bg-color)', borderRadius: '16px', border: '1px solid var(--border-medium)', display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-secondary)', letterSpacing: '1px', marginBottom: '8px', textAlign: 'center' }}>TIMELINE</span>
              <div className="month-controls" style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button className="nav-btn" onClick={() => setCurrentDate(subWeeks(currentDate, 1))}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-start', paddingLeft: '8px' }}>
                  <MonthYearPicker currentDate={currentDate} onChange={setCurrentDate} />
                </div>
                <button className="nav-btn" onClick={() => setCurrentDate(addWeeks(currentDate, 1))}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Settings Button */}
        <div className="nav-menu" style={{ marginTop: 'auto', borderTop: '1px solid var(--border-medium)', paddingTop: '1rem' }}>
          <div className="nav-item" onClick={() => setIsSettingsOpen(true)}>
            <span>⚙️</span>
            <span>Settings</span>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="main-content">
        {/* MAIN DASHBOARD CONTENT */}
        <div className="dashboard-wrapper" style={{ padding: '2rem 1.5rem 0 1.5rem', display: 'flex', flexDirection: 'column', height: '100%' }}>
          
          {/* DYNAMIC VIEW RENDERING */}
          
          {activeView === 'overview' && (
            <div style={{ animation: 'fadeIn 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)', height: '100%', display: 'flex', flexDirection: 'column' }}>
              {/* Compact 24-Hour Schedule Grid */}
              <div className="notebook-grid" style={{ flex: 1, overflowY: 'auto' }}>
                 {/* Current Time Indicator (Red Line) */}
                 <div 
                   className="current-time-line" 
                   style={{ top: `${60 + (currentTime.getHours() * 30) + (currentTime.getMinutes() / 60 * 30)}px` }} 
                 />
                 
                 {/* Top Left Corner */}
                 <div className="notebook-header-cell" style={{ borderBottom: '2px solid var(--text-primary)', position: 'sticky', top: 0, zIndex: 30, background: 'var(--bg-color)' }}></div>
                 {/* Day Headers */}
                 {weekDays.map(day => (
                   <div key={day.toISOString()} className="notebook-header-cell" style={{ borderBottom: '2px solid var(--text-primary)', position: 'sticky', top: 0, zIndex: 30, background: 'var(--bg-color)' }}>
                      <div className="day-num" style={{ color: format(day,'yyyy-MM-dd')===format(new Date(),'yyyy-MM-dd') ? 'var(--accent-red)' : 'inherit' }}>{format(day, 'd/M')}</div>
                      <div>{format(day, 'EEEE').substring(0,3).toUpperCase()}</div>
                   </div>
                 ))}
                 {/* Grid Body */}
                 {HOURS.map(hour => (
                   <React.Fragment key={hour}>
                     {/* Time Label */}
                     <div className="time-label">
                       {timeFormat === '12h' 
                         ? (hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`)
                         : (`${hour.toString().padStart(2, '0')}:00`)
                       }
                     </div>
                     {/* Daily Cells for this hour */}
                     {weekDays.map(day => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const block = schedule[dateStr]?.find(s => s.time === hour);
                        return (
                          <div key={`${dateStr}-${hour}`} className="notebook-cell">
                            {block ? (
                              <div className="schedule-block animate-fade-in" style={{ height: `calc(${block.height * 30}px - 5px)` }} onClick={(e) => {e.stopPropagation(); setModalData({id: block.id, dateStr, title: block.label, startTime: block.time, endTime: block.time + block.height, repeat: 'none'}); setIsModalOpen(true);}}>
                                <span className="schedule-label">{block.label}</span>
                                <div className="resize-handle" onMouseDown={(e) => {e.stopPropagation(); setResizingEvent({id: block.id, dateStr, startY: e.clientY, startHeight: block.height})}} />
                              </div>
                            ) : (
                              <div className="add-block" onClick={() => {setModalData({id:'', dateStr, title:'', startTime:hour, endTime:hour+1, repeat:'none'}); setIsModalOpen(true);}}>+</div>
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
            <div style={{ animation: 'fadeIn 0.3s', height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.5rem' }}>🎯 Priority Actions</h2>
              </div>
              <div className="widgets-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem', flex: 1, overflowY: 'auto', paddingBottom: '2rem' }}>
                <QuadrantList id="work" title="Work & Career" icon="💼" items={quadrants.work} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} />
                <QuadrantList id="home" title="Home & Admin" icon="🏡" items={quadrants.home} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} />
                <QuadrantList id="friends" title="Friends & Networks" icon="🤝" items={quadrants.friends} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} />
                <QuadrantList id="passion" title="Projects & Passion" icon="🚀" items={quadrants.passion} onToggle={handleQToggle} onDelete={handleQDelete} onEdit={handleQEdit} onAdd={handleQAdd} onPriorityChange={handleQPriorityChange} onSendToSchedule={handleQSendToSchedule} onDropItem={handleQDropItem} />
              </div>
            </div>
          )}
          
          {activeView === 'startups' && (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', animation: 'fadeIn 0.3s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.5rem' }}>🚀 Startup & Dashboard Projects</h2>
                <button className="btn btn-primary" onClick={() => { setStartupModalData({ status: 'todo', color: 'var(--accent-blue)' }); setIsStartupModalOpen(true); }}>+ Add Task</button>
              </div>
              <div className="kanban-board" style={{ paddingBottom: '3rem' }}>
                {['todo', 'inprogress', 'done'].map((statusKey) => {
                  const title = statusKey === 'todo' ? 'To Do' : statusKey === 'inprogress' ? 'In Progress' : 'Done';
                  const filtered = startupTasks.filter(t => t.status === statusKey);
                  return (
                    <div key={statusKey} className="kanban-column" onDragOver={e => e.preventDefault()} onDrop={e => onDropKanban(e, statusKey as any)}>
                      <div className="kanban-header">
                        <span>{title}</span>
                        <span style={{ background: 'var(--border-medium)', padding: '2px 8px', borderRadius: '12px', color: 'var(--bg-color)' }}>{filtered.length}</span>
                      </div>
                      {filtered.map(task => (
                        <div key={task.id} className="kanban-card" draggable onDragStart={e => onDragStartKanban(e, task.id)} style={{ borderLeft: `4px solid ${task.color}`, opacity: statusKey === 'done' ? 0.6 : 1 }}>
                          <div style={{ display:'flex', justifyContent:'space-between' }}>
                            <div style={{ fontSize: '0.75rem', color: task.color, fontWeight: 600, marginBottom: '4px', textDecoration: statusKey==='done' ? 'line-through' : 'none' }}>{task.project}</div>
                            <button className="action-btn delete" onClick={() => setStartupTasks(prev => prev.filter(t => t.id !== task.id))}>×</button>
                          </div>
                          <p style={{ textDecoration: statusKey==='done' ? 'line-through' : 'none', fontSize: '0.95rem' }}>{task.title}</p>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>

      </div>

      {/* EVENT MODAL (Calendar) */}
      {isModalOpen && (
        <div className="modal-overlay" onMouseDown={() => setIsModalOpen(false)}>
          <div className="modal-content" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{modalData.id ? 'Edit Event' : 'Create Event'}</h2>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label>Event Name</label>
                <input type="text" className="form-input" placeholder="e.g. Weekly Meeting" value={modalData.title} onChange={e => setModalData({...modalData, title: e.target.value})} autoFocus />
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
              <div className="modal-actions">
                {modalData.id ? <button className="btn btn-danger" onClick={() => { setSchedule(prev => ({...prev, [modalData.dateStr]: (prev[modalData.dateStr] || []).filter(b => b.id !== modalData.id)})); setIsModalOpen(false); }}>Delete</button> : <div />}
                <button className="btn btn-primary" onClick={() => {
                  if (!modalData.title.trim()) return;
                  setSchedule(prev => {
                    const newState = { ...prev };
                    if (modalData.id && newState[modalData.dateStr]) newState[modalData.dateStr] = newState[modalData.dateStr].filter(b => b.id !== modalData.id);
                    const newId = modalData.id || Date.now().toString();
                    newState[modalData.dateStr] = [...(newState[modalData.dateStr] || []), { id: newId, time: modalData.startTime, label: modalData.title, height: Math.max(1, Math.round(modalData.endTime - modalData.startTime)) }];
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
        <div className="modal-overlay" onMouseDown={() => setIsStartupModalOpen(false)}>
          <div className="modal-content" onMouseDown={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add Startup Task</h2>
              <button className="modal-close" onClick={() => setIsStartupModalOpen(false)}>×</button>
            </div>
            <div className="modal-form">
              <div className="form-group">
                <label>Project Name</label>
                <input type="text" className="form-input" placeholder="e.g. Planner Dashboard" value={startupModalData.project || ''} onChange={e => setStartupModalData({...startupModalData, project: e.target.value})} autoFocus />
              </div>
              <div className="form-group">
                <label>Task Details</label>
                <input type="text" className="form-input" placeholder="e.g. Design landing page" value={startupModalData.title || ''} onChange={e => setStartupModalData({...startupModalData, title: e.target.value})} />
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
              <div className="modal-actions">
                <div />
                <button className="btn btn-primary" onClick={() => {
                  if (!startupModalData.title) return;
                  setStartupTasks(prev => [...prev, { id: Date.now().toString(), project: startupModalData.project || 'General', title: startupModalData.title || '', status: startupModalData.status || 'todo', color: startupModalData.color || 'var(--accent-blue)' }]);
                  setIsStartupModalOpen(false);
                }}>Save Task</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {isSettingsOpen && (
        <div className="modal-overlay" onMouseDown={() => setIsSettingsOpen(false)}>
          <div className="modal-content" onMouseDown={e => e.stopPropagation()}>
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

    </div>
  );
}
