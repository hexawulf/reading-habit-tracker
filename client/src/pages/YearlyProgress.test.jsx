import React from 'react';
import { render, screen } from '@testing-library/react';
import YearlyProgress from './YearlyProgress';
import { useReadingData } from '../context/ReadingDataContext';

vi.mock('../context/ReadingDataContext');
vi.mock('recharts', () => {
  const Pass = ({ children }) => <div>{children}</div>;
  const Leaf = () => null;
  return {
    ResponsiveContainer: Pass, BarChart: Pass, LineChart: Pass,
    Bar: Leaf, Line: Leaf, XAxis: Leaf, YAxis: Leaf, CartesianGrid: Leaf, Tooltip: Leaf, Cell: Leaf, Legend: Leaf,
  };
});

const year = new Date().getFullYear();

const setup = (count, target) => {
  const readingData = Array.from({ length: count }, (_, i) => ({
    title: `B${i}`, author: 'A', myRating: 4, pages: 200, dateRead: new Date(year, 0, 1, 12).toISOString(),
  }));
  useReadingData.mockReturnValue({
    loading: false, error: null, readingData,
    stats: { readingByYear: { [year]: count } },
    goals: { yearly: target, monthly: 4 },
    goalProgress: { yearly: { current: count, target, percentage: (count / target) * 100 } },
  });
  render(<YearlyProgress />);
  return screen.getByTestId('pace-to-goal');
};

describe('A7 pace-to-goal card', () => {
  test('shows the projection and the goal', () => {
    const card = setup(3, 5000);
    expect(card).toHaveTextContent(`Pace to Goal (${year})`);
    expect(card).toHaveTextContent('goal 5000');
    expect(card).toHaveTextContent(/Behind: 4997 to go, about [\d.]+ a week/);
  });

  test('goal already reached', () => {
    expect(setup(10, 5)).toHaveTextContent('Goal reached');
  });
});
