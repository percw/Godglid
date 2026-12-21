import React from 'react';
import { MapPin, Users } from 'lucide-react';
import { Athlete } from '../types';

interface FilterBarProps {
  locations: string[];
  selectedLocation: string;
  onLocationChange: (loc: string) => void;
  athletes: Athlete[];
  selectedAthleteId: string;
  onAthleteChange: (id: string) => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  locations,
  selectedLocation,
  onLocationChange,
  athletes,
  selectedAthleteId,
  onAthleteChange,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-white dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
        <Users size={14} className="text-[#94A3B8] shrink-0" />
        <select
          value={selectedAthleteId}
          onChange={(e) => onAthleteChange(e.target.value)}
          aria-label="Filter by athlete"
          className="bg-transparent text-xs font-semibold text-[#0E1726] dark:text-[#F1F5F9] focus:outline-none cursor-pointer"
        >
          <option value="ALL" className="bg-white dark:bg-[#111827]">
            All Athletes
          </option>
          {athletes.map((a) => (
            <option key={a.id} value={a.id} className="bg-white dark:bg-[#111827]">
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <div className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-white dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]">
        <MapPin size={14} className="text-[#94A3B8] shrink-0" />
        <select
          value={selectedLocation}
          onChange={(e) => onLocationChange(e.target.value)}
          aria-label="Filter by venue"
          className="bg-transparent text-xs font-semibold text-[#0E1726] dark:text-[#F1F5F9] focus:outline-none cursor-pointer"
        >
          <option value="All" className="bg-white dark:bg-[#111827]">
            All Venues
          </option>
          {locations.map((loc) => (
            <option key={loc} value={loc} className="bg-white dark:bg-[#111827]">
              {loc}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
