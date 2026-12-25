import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../hooks/useTheme';
import {
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
} from '../../utils/constants';
import { formatShortDate } from '../../utils/format';
import { EmptyState } from '../common/Feedback';

function useChartTheme() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  return {
    grid: isDark ? '#1f2633' : '#e5e7eb',
    tick: isDark ? '#94a3b8' : '#475569',
    tooltipBg: isDark ? '#151a24' : '#ffffff',
    tooltipBorder: isDark ? '#2d3748' : '#cbd5e1',
    tooltipText: isDark ? '#f1f5f9' : '#0f172a',
  };
}

export function SeverityDistributionChart({ items = [] }) {
  const c = useChartTheme();
  const hasData = items.some((item) => item.count > 0);
  if (!hasData) {
    return (
      <EmptyState
        title="No severity data"
        description="Severity breakdown will populate once incidents are logged."
      />
    );
  }

  const data = items.map((item) => ({
    name: SEVERITY_LABELS[item.severity] || item.severity,
    count: item.count,
    color: SEVERITY_COLORS[item.severity] || '#64748b',
  }));

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: c.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: c.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              color: c.tooltipText,
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="count" name="Incidents" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDistributionChart({ items = [] }) {
  const c = useChartTheme();
  const hasData = items.some((item) => item.count > 0);
  if (!hasData) {
    return (
      <EmptyState
        title="No status data"
        description="Status distribution appears once incidents enter the workflow."
      />
    );
  }

  const data = items.map((item) => ({
    name: STATUS_LABELS[item.status] || item.status,
    count: item.count,
    color: STATUS_COLORS[item.status] || '#64748b',
  }));

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fill: c.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={88}
            tick={{ fill: c.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              color: c.tooltipText,
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="count" name="Incidents" radius={[0, 4, 4, 0]} barSize={22}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function IncidentTrendsChart({ points = [], mode = 'both' }) {
  const c = useChartTheme();
  const hasData = points.some((p) => p.created > 0 || p.resolved > 0);
  if (!hasData) {
    return (
      <EmptyState
        title="No trend activity in this range"
        description="Adjust the date range or create incidents to visualize timeline trends."
      />
    );
  }

  const formatted = points.map((p) => ({
    ...p,
    label: formatShortDate(p.date),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: c.tick, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={22}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: c.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              color: c.tooltipText,
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          {(mode === 'both' || mode === 'created') && (
            <Area
              type="monotone"
              dataKey="created"
              name="Reported"
              stroke="#5b7cfa"
              fill="#5b7cfa"
              fillOpacity={0.14}
              strokeWidth={2}
            />
          )}
          {(mode === 'both' || mode === 'resolved') && (
            <Area
              type="monotone"
              dataKey="resolved"
              name="Resolved"
              stroke="#10b981"
              fill="#10b981"
              fillOpacity={0.14}
              strokeWidth={2}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ServiceBreakdownChart({ items = [] }) {
  const c = useChartTheme();
  if (!items.length) {
    return (
      <EmptyState
        title="No service data"
        description="Affected service rankings will appear when incidents are recorded."
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items} margin={{ top: 8, right: 12, left: -16, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="service"
            tick={{ fill: c.tick, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-20}
            textAnchor="end"
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: c.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              color: c.tooltipText,
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="active"
            name="Active"
            stackId="a"
            fill="#f59e0b"
            radius={[0, 0, 0, 0]}
            maxBarSize={42}
          />
          <Bar
            dataKey="resolved"
            name="Resolved"
            stackId="a"
            fill="#10b981"
            radius={[4, 4, 0, 0]}
            maxBarSize={42}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function EngineerWorkloadChart({ items = [] }) {
  const c = useChartTheme();
  const hasAssignments = items.some((u) => u.total > 0);
  if (!items.length || !hasAssignments) {
    return (
      <EmptyState
        title="No assigned workload"
        description="Assign incidents to engineers to compare active and resolved load."
      />
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: c.tick, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: c.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: c.tooltipBg,
              borderColor: c.tooltipBorder,
              color: c.tooltipText,
              borderRadius: '6px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="active"
            name="Active"
            fill="#5b7cfa"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
          />
          <Bar
            dataKey="resolved"
            name="Resolved"
            fill="#10b981"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
