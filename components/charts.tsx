'use client';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

const axis = { fontSize: 11, fill: '#9B9892' };
const grid = '#EFEDE7';

const tip = {
  contentStyle: {
    borderRadius: 12, border: '1px solid #E8E6E1', boxShadow: '0 18px 40px -24px rgba(36,36,36,0.28)',
    fontSize: 12, fontFamily: 'inherit', padding: '8px 10px',
  },
  labelStyle: { fontSize: 11, color: '#6F6D68', marginBottom: 2 },
};

export function RevenueArea({ data, currency = 'USD' }: { data: { label: string; revenue: number; bookings: number }[]; currency?: string }) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7657E8" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#7657E8" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => `${currency === 'USD' ? '$' : ''}${v}`} />
        <Tooltip {...tip} formatter={(v: any, n: any) => [n === 'revenue' ? `${currency === 'USD' ? '$' : ''}${v}` : v, n === 'revenue' ? 'Revenue' : 'Bookings']} />
        <Area type="monotone" dataKey="revenue" stroke="#7657E8" strokeWidth={2} fill="url(#rev)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BookingsBar({ data }: { data: { label: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} width={44} allowDecimals={false} />
        <Tooltip {...tip} />
        <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="#C4E7D4" />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function UtilisationBars({ data }: { data: { label: string; value: number; color?: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 46)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
        <CartesianGrid stroke={grid} horizontal={false} />
        <XAxis type="number" tick={axis} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
        <YAxis type="category" dataKey="label" tick={axis} axisLine={false} tickLine={false} width={92} />
        <Tooltip {...tip} formatter={(v: any) => [`${v}%`, 'Utilisation']} />
        <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={16}>
          {data.map((d, i) => <Cell key={i} fill={d.color || '#7657E8'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatusPie({ data }: { data: { label: string; value: number; color: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={210}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="label" innerRadius={52} outerRadius={80} paddingAngle={2} strokeWidth={0}>
          {data.map((d, i) => <Cell key={i} fill={d.color} />)}
        </Pie>
        <Tooltip {...tip} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TrendLine({ data }: { data: { label: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={190}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
        <YAxis tick={axis} axisLine={false} tickLine={false} width={44} />
        <Tooltip {...tip} />
        <Line type="monotone" dataKey="value" stroke="#3E9C6B" strokeWidth={2} dot={{ r: 2.5, fill: '#3E9C6B' }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
