// src/types/index.ts
import type {
  College,
  Course,
  PlacementStat,
  Review,
  CollegeHighlight,
  CollegeFacility,
  User,
} from "@prisma/client";

export type CollegeWithRelations = College & {
  courses: Course[];
  placementStats: PlacementStat[];
  reviews: (Review & { user: Pick<User, "id" | "name" | "image"> })[];
  highlights: CollegeHighlight[];
  facilities: CollegeFacility[];
  _count?: {
    savedBy: number;
    reviews: number;
  };
};

export type CollegeListItem = Pick<
  College,
  | "id"
  | "name"
  | "slug"
  | "shortName"
  | "logo"
  | "city"
  | "state"
  | "type"
  | "category"
  | "ranking"
  | "overallRating"
  | "totalFees"
  | "avgPackage"
  | "highestPackage"
  | "reviewCount"
  | "naacGrade"
  | "established"
  | "acceptanceRate"
>;

export type CompareCollegeData = Pick<
  College,
  | "id"
  | "name"
  | "slug"
  | "shortName"
  | "logo"
  | "city"
  | "state"
  | "type"
  | "category"
  | "ranking"
  | "overallRating"
  | "facultyRating"
  | "infrastructureRating"
  | "placementRating"
  | "reviewCount"
  | "totalFees"
  | "avgPackage"
  | "highestPackage"
  | "acceptanceRate"
  | "naacGrade"
  | "nbaAccredited"
  | "established"
  | "affiliation"
> & {
  courses: Course[];
  placementStats: PlacementStat[];
  facilities: CollegeFacility[];
};

export interface SearchParams {
  query?: string;
  category?: string;
  type?: string;
  state?: string;
  minRating?: string;
  maxFees?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiError {
  error: string;
  details?: unknown;
}

// Augment next-auth types
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}
