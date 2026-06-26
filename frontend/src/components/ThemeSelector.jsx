import { useTheme } from './ThemeContext';
import { Sun, Moon } from 'lucide-react';

const ThemeSelector = () => {
  const { theme, accent, toggleTheme, changeAccent } = useTheme();

  const accents = [
    { name: 'purple', color: '#7C3AED', label: 'Purple' },
    { name: 'indigo', color: '#4F46E5', label: 'Indigo' },
    { name: 'blue', color: '#2563EB', label: 'Blue' },
    { name: 'emerald', color: '#10B981', label: 'Emerald' },
    { name: 'rose', color: '#F43F5E', label: 'Rose' },
    { name: 'orange', color: '#F97316', label: 'Orange' }
  ];

  return (
    <div className="theme-selector-container" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
      {/* Accent Colors Dot List */}
      <div className="accent-dots" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        {accents.map(acc => (
          <button
            key={acc.name}
            type="button"
            onClick={() => changeAccent(acc.name)}
            title={`Accent: ${acc.label}`}
            className={`accent-dot-btn ${accent === acc.name ? 'active' : ''}`}
            style={{
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              backgroundColor: acc.color,
              border: accent === acc.name ? '2px solid var(--text-primary)' : '1px solid var(--border-glass)',
              cursor: 'pointer',
              padding: 0,
              boxShadow: accent === acc.name ? `0 0 8px ${acc.color}` : 'none',
              transition: 'all var(--transition-fast)'
            }}
          />
        ))}
      </div>

      <div style={{ height: '14px', width: '1px', background: 'var(--border-color)' }}></div>

      {/* Light / Dark Mode Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className="btn-theme-toggle"
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        style={{
          background: 'none',
          color: 'var(--text-primary)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '6px',
          borderRadius: '50%',
          backgroundColor: 'var(--bg-glass)',
          border: '1px solid var(--border-color)',
          transition: 'all var(--transition-fast)'
        }}
      >
        {theme === 'dark' ? <Sun size={14} style={{ color: '#FBBF24' }} /> : <Moon size={14} style={{ color: '#6366F1' }} />}
      </button>
    </div>
  );
};

export default ThemeSelector;
