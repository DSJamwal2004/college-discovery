// src/hooks/useCompare.ts
"use client";

import { useState, useEffect, useCallback } from "react";
import type { CollegeListItem } from "@/types";

const STORAGE_KEY = "admitiq_compare";
const MAX_COMPARE = 3;

interface CompareItem {
  id: string;
  name: string;
}

interface UseCompareReturn {
  compareIds: string[];
  compareColleges: CompareItem[];
  toggle: (college: CollegeListItem) => void;
  remove: (id: string) => void;
  clear: () => void;
  isInCompare: (id: string) => boolean;
}

export function useCompare(): UseCompareReturn {
  const [compareColleges, setCompareColleges] = useState<CompareItem[]>([]);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as CompareItem[];
        if (Array.isArray(parsed)) {
          setCompareColleges(parsed.slice(0, MAX_COMPARE));
        }
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  // Persist to localStorage whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compareColleges));
    } catch {
      // ignore storage errors
    }
  }, [compareColleges]);

  const toggle = useCallback((college: CollegeListItem) => {
    setCompareColleges((prev) => {
      const exists = prev.some((c) => c.id === college.id);
      if (exists) {
        return prev.filter((c) => c.id !== college.id);
      }
      if (prev.length >= MAX_COMPARE) {
        return prev; // silently cap at max
      }
      return [...prev, { id: college.id, name: college.name }];
    });
  }, []);

  const remove = useCallback((id: string) => {
    setCompareColleges((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clear = useCallback(() => {
    setCompareColleges([]);
  }, []);

  const isInCompare = useCallback(
    (id: string) => compareColleges.some((c) => c.id === id),
    [compareColleges]
  );

  return {
    compareIds: compareColleges.map((c) => c.id),
    compareColleges,
    toggle,
    remove,
    clear,
    isInCompare,
  };
}
