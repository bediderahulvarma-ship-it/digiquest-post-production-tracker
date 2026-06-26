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

// 1. Status Distribution Chart (Doughnut)
export const StatusDistributionChart = ({ statusData }) => {
  const labels = Object.keys(statusData);
  const values = Object.values(statusData);

  const data = {
    labels: labels,
    datasets: [
      {
        data: values,
        backgroundColor: [
          '#F59E0B', // Pending (Amber)
          '#6366F1', // Completed (Indigo)
          '#10B981'  // Approved (Emerald)
        ],
        borderColor: [
          '#1E293B',
          '#1E293B',
          '#1E293B'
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
          color: '#94A3B8',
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
  const months = trends.map((item) => {
    // Format YYYY-MM to readable month like 'May 2026'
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
        backgroundColor: '#6366F1', // Indigo
        borderRadius: 4
      },
      {
        label: 'Approved Sign-offs',
        data: approvedValues,
        backgroundColor: '#10B981', // Emerald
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
          color: '#94A3B8',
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
          color: '#94A3B8',
          font: {
            family: 'Plus Jakarta Sans',
            size: 10
          }
        }
      },
      y: {
        grid: {
          color: '#334155'
        },
        border: {
          dash: [4, 4]
        },
        ticks: {
          precision: 0,
          color: '#94A3B8',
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
