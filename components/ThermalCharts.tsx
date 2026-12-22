import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
} from 'recharts';
import { Card } from './Card';
import { useI18n } from '../src/lib/i18n';

interface ThermalChartsProps {
  sweetSpots: { id: string; name: string; grind: string; idealTemp: number; elo: number; tests: number }[];
  tempBuckets: { label: string; sessions: number; topGrind: string }[];
  onSelectSki: (id: string) => void;
  isDark: boolean;
}

const ThermalCharts: React.FC<ThermalChartsProps> = ({ sweetSpots, tempBuckets, onSelectSki, isDark }) => {
  const { tx } = useI18n();
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tickFill = isDark ? '#94A3B8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#111827' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '10px',
    color: isDark ? '#F1F5F9' : '#0E1726',
    fontSize: '12px',
  };

  return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title={tx('Beste temperatur for hvert par', 'Best temperature for each pair')}
          subtitle={tx('Større boble betyr flere tester. Høyere opp er bedre.', 'A larger bubble means more tests. Higher is better.')}
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 12, right: 16, bottom: 12, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  type="number"
                  dataKey="idealTemp"
                  name={tx('Beste temperatur', 'Best temperature')}
                  unit="°C"
                  tick={{ fill: tickFill, fontSize: 11 }}
                  stroke={gridStroke}
                />
                <YAxis
                  type="number"
                  dataKey="elo"
                  name="Elo"
                  domain={['dataMin - 20', 'dataMax + 20']}
                  tick={{ fill: tickFill, fontSize: 11 }}
                  stroke={gridStroke}
                />
                <ZAxis type="number" dataKey="tests" range={[60, 260]} name={tx('Tester', 'Tests')} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ strokeDasharray: '3 3' }}
                  formatter={(value: any, name: any) => [value, name]}
                  labelFormatter={(_, payload) => {
                    const pt = payload?.[0]?.payload;
                    return pt ? `${pt.name} (${pt.grind})` : '';
                  }}
                />
                <Scatter
                  data={sweetSpots}
                  fill={isDark ? '#00D2FF' : '#0066FF'}
                  onClick={(node: any) => {
                    if (node?.id) onSelectSki(node.id);
                  }}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title={tx('Tester og beste slip per temperatur', 'Tests and best grind by temperature')}
          subtitle={tx('Antall tester i hvert intervall på 5 grader', 'Number of tests in each 5 degree interval')}
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tempBuckets} margin={{ top: 12, right: 16, bottom: 12, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickFill, fontSize: 11 }}
                  stroke={gridStroke}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickFill, fontSize: 11 }}
                  stroke={gridStroke}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val: any, _name: any, item: any) => [
                    tx(`${val} tester (beste slip: ${item.payload.topGrind})`, `${val} tests (best grind: ${item.payload.topGrind})`),
                    tx('Antall', 'Count'),
                  ]}
                />
                <Bar dataKey="sessions" radius={[6, 6, 0, 0]}>
                  {tempBuckets.map((entry, idx) => (
                    <Cell
                      key={entry.label}
                      fill={
                        idx <= 1
                          ? isDark
                            ? '#38BDF8'
                            : '#0284C7'
                          : idx === 2
                          ? isDark
                            ? '#00D2FF'
                            : '#0066FF'
                          : isDark
                          ? '#10B981'
                          : '#059669'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
  );
};

export default ThermalCharts;
