import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import { useTheme } from './ThemeContext';

// Register ChartJS modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const ACCENT_COLORS = {
  purple: '#7C3AED',
  indigo: '#4F46E5',
  blue: '#2563EB',
  emerald: '#10B981',
  rose: '#F43F5E',
  orange: '#F97316'
};

// 1. Status Distribution Chart (Doughnut)
export const StatusDistributionChart = ({ statusData }) => {
  const { theme, accent } = useTheme();
  const accentColor = ACCENT_COLORS[accent] || '#7C3AED';
  const textColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const gridBorderColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';

  const labels = Object.keys(statusData);
  const values = Object.values(statusData);

  const data = {
    labels: labels,
    datasets: [
      {
        data: values,
        backgroundColor: [
          '#F59E0B', // Pending (Amber)
          '#00D4FF', // Completed (Cyan)
          accentColor // Approved (Accent)
        ],
        borderColor: [
          gridBorderColor,
          gridBorderColor,
          gridBorderColor
        ],
        borderWidth: 2,
        hoverOffset: 6
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 12,
          padding: 15,
          color: textColor,
          font: {
            family: 'Plus Jakarta Sans',
            weight: '500',
            size: 11
          }
        }
      },
      tooltip: {
        bodyFont: {
          family: 'Plus Jakarta Sans'
        },
        titleFont: {
          family: 'Plus Jakarta Sans',
          weight: 'bold'
        }
      }
    }
  };

  return (
    <div style={{ height: '240px', width: '100%', position: 'relative' }}>
      <Doughnut data={data} options={options} />
    </div>
  );
};

// 2. Monthly Trends Chart (Double Bar)
export const MonthlyTrendsChart = ({ trends }) => {
  const { theme, accent } = useTheme();
  const accentColor = ACCENT_COLORS[accent] || '#7C3AED';
  const textColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const gridColor = theme === 'dark' ? '#334155' : '#E2E8F0';

  const months = trends.map((item) => {
    if (!item.month) return '';
    const [year, month] = item.month.split('-');
    const date = new Date(year, parseInt(month) - 1, 1);
    return date.toLocaleString('default', { month: 'short', year: 'numeric' });
  });

  const completedValues = trends.map((item) => item.completed || 0);
  const approvedValues = trends.map((item) => item.approved || 0);

  const data = {
    labels: months,
    datasets: [
      {
        label: 'Completed Tasks',
        data: completedValues,
        backgroundColor: '#00D4FF', // Cyan
        borderRadius: 4
      },
      {
        label: 'Approved Sign-offs',
        data: approvedValues,
        backgroundColor: accentColor, // Accent
        borderRadius: 4
      }
    ]
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 12,
          padding: 15,
          color: textColor,
          font: {
            family: 'Plus Jakarta Sans',
            weight: '500',
            size: 11
          }
        }
      },
      tooltip: {
        bodyFont: {
          family: 'Plus Jakarta Sans'
        }
      }
    },
    scales: {
      x: {
        grid: {
          display: false
        },
        ticks: {
          color: textColor,
          font: {
            family: 'Plus Jakarta Sans',
            size: 10
          }
        }
      },
      y: {
        grid: {
          color: gridColor
        },
        border: {
          dash: [4, 4]
        },
        ticks: {
          precision: 0,
          color: textColor,
          font: {
            family: 'Plus Jakarta Sans',
            size: 10
          }
        }
      }
    }
  };

  return (
    <div style={{ height: '240px', width: '100%' }}>
      <Bar data={data} options={options} />
    </div>
  );
};
